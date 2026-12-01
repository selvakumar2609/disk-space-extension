using System.Text.Json;
using System.Text.Json.Serialization;

namespace FolderSpaceHost;

internal static class Program
{
    private const int MaxMessageBytes = 1024 * 1024;
    private const int MaxDirectories = 8000;

    private sealed class Request
    {
        [JsonPropertyName("action")]
        public string? Action { get; set; }
    }

    private sealed class DirectoryResult
    {
        [JsonPropertyName("path")]
        public required string Path { get; init; }

        [JsonPropertyName("sizeBytes")]
        public long SizeBytes { get; set; }
    }

    private sealed class ScanResponse
    {
        [JsonPropertyName("ok")]
        public bool Ok { get; init; }

        [JsonPropertyName("drive")]
        public string Drive { get; init; } = "";

        [JsonPropertyName("usedBytes")]
        public long UsedBytes { get; init; }

        [JsonPropertyName("freeBytes")]
        public long FreeBytes { get; init; }

        [JsonPropertyName("totalBytes")]
        public long TotalBytes { get; init; }

        [JsonPropertyName("skippedDirectories")]
        public int SkippedDirectories { get; init; }

        [JsonPropertyName("truncated")]
        public bool Truncated { get; init; }

        [JsonPropertyName("directories")]
        public IReadOnlyList<DirectoryResult> Directories { get; init; } = Array.Empty<DirectoryResult>();

        [JsonPropertyName("error")]
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public string? Error { get; init; }
    }

    private static int Main()
    {
        try
        {
            using var input = Console.OpenStandardInput();
            using var output = Console.OpenStandardOutput();
            var requestBytes = ReadMessage(input);
            var request = JsonSerializer.Deserialize<Request>(requestBytes);
            var response = request?.Action == "scan"
                ? ScanDrive()
                : new ScanResponse { Ok = false, Error = "Unsupported request." };
            WriteMessage(output, response);
            return 0;
        }
        catch (Exception ex)
        {
            try
            {
                using var output = Console.OpenStandardOutput();
                WriteMessage(output, new ScanResponse { Ok = false, Error = $"Companion app error: {ex.Message}" });
            }
            catch
            {
                // Chrome will report a disconnected native host if even the error response fails.
            }
            return 1;
        }
    }

    private static byte[] ReadMessage(Stream input)
    {
        Span<byte> header = stackalloc byte[4];
        ReadExactly(input, header);
        var length = BitConverter.ToInt32(header);
        if (length <= 0 || length > MaxMessageBytes) throw new InvalidDataException("Invalid native message length.");
        var payload = new byte[length];
        ReadExactly(input, payload);
        return payload;
    }

    private static void ReadExactly(Stream stream, Span<byte> buffer)
    {
        var offset = 0;
        while (offset < buffer.Length)
        {
            var read = stream.Read(buffer[offset..]);
            if (read == 0) throw new EndOfStreamException("Native messaging input ended unexpectedly.");
            offset += read;
        }
    }

    private static void WriteMessage(Stream output, ScanResponse response)
    {
        var json = JsonSerializer.SerializeToUtf8Bytes(response);
        if (json.Length > MaxMessageBytes)
        {
            json = JsonSerializer.SerializeToUtf8Bytes(new ScanResponse
            {
                Ok = false,
                Error = "The results exceed Chrome's native messaging size limit. Try a drive with fewer directories."
            });
        }

        Span<byte> header = stackalloc byte[4];
        BitConverter.TryWriteBytes(header, json.Length);
        output.Write(header);
        output.Write(json);
        output.Flush();
    }

    private static ScanResponse ScanDrive()
    {
        if (!OperatingSystem.IsWindows())
            return new ScanResponse { Ok = false, Error = "The companion app only supports Windows." };

        var drive = Environment.GetEnvironmentVariable("SystemDrive");
        if (string.IsNullOrWhiteSpace(drive)) drive = "C:";
        var root = drive.TrimEnd('\\', '/') + "\\";
        if (!Directory.Exists(root))
            return new ScanResponse { Ok = false, Error = $"Drive {root} was not found." };

        var disk = new DriveInfo(root);
        if (!disk.IsReady)
            return new ScanResponse { Ok = false, Error = $"Drive {root} is not ready." };

        var rows = new List<DirectoryResult> { new() { Path = root } };
        var parents = new List<int> { -1 };
        var pending = new Stack<(string FullPath, int RowIndex)>();
        pending.Push((root, 0));
        var skipped = 0;
        var truncated = false;

        while (pending.Count > 0)
        {
            var (currentPath, parentIndex) = pending.Pop();
            try
            {
                foreach (var entryPath in Directory.EnumerateFileSystemEntries(currentPath))
                {
                    try
                    {
                        var attributes = File.GetAttributes(entryPath);
                        if ((attributes & FileAttributes.ReparsePoint) != 0) continue;

                        if ((attributes & FileAttributes.Directory) != 0)
                        {
                            if (rows.Count >= MaxDirectories)
                            {
                                truncated = true;
                                break;
                            }

                            var relative = Path.GetRelativePath(root, entryPath);
                            var rowIndex = rows.Count;
                            rows.Add(new DirectoryResult { Path = relative });
                            parents.Add(parentIndex);
                            pending.Push((entryPath, rowIndex));
                        }
                        else
                        {
                            var fileLength = new FileInfo(entryPath).Length;
                            rows[parentIndex].SizeBytes = SaturatingAdd(rows[parentIndex].SizeBytes, fileLength);
                        }
                    }
                    catch (UnauthorizedAccessException) { }
                    catch (IOException) { }
                    catch (System.Security.SecurityException) { }
                }
            }
            catch (UnauthorizedAccessException) { skipped++; }
            catch (IOException) { skipped++; }
            catch (System.Security.SecurityException) { skipped++; }
        }

        // Rows are created before their children, so reverse order aggregates child sizes into parents.
        for (var index = rows.Count - 1; index > 0; index--)
        {
            var parent = parents[index];
            rows[parent].SizeBytes = SaturatingAdd(rows[parent].SizeBytes, rows[index].SizeBytes);
        }

        return new ScanResponse
        {
            Ok = true,
            Drive = root.TrimEnd('\\'),
            UsedBytes = Math.Max(0, disk.TotalSize - disk.AvailableFreeSpace),
            FreeBytes = disk.AvailableFreeSpace,
            TotalBytes = disk.TotalSize,
            SkippedDirectories = skipped,
            Truncated = truncated,
            Directories = rows
        };
    }

    private static long SaturatingAdd(long left, long right) =>
        right > 0 && left > long.MaxValue - right ? long.MaxValue : left + right;
}
