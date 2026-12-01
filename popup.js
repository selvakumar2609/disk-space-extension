const scanButton = document.querySelector("#scan");
const statusText = document.querySelector("#status");
const results = document.querySelector("#results");
const directoryList = document.querySelector("#directory-list");

scanButton.addEventListener("click", () => {
  results.hidden = true;
  scanButton.disabled = true;
  setStatus("Connecting to the Windows companion app…");

  let port;
  try {
    port = chrome.runtime.connectNative("com.selvakumar2609.folder_space");
  } catch (error) {
    scanButton.disabled = false;
    setStatus("Could not start the companion app. Follow the Windows setup instructions in the README.", true);
    return;
  }

  let finished = false;
  port.onMessage.addListener((message) => {
    if (finished) return;
    finished = true;
    scanButton.disabled = false;

    if (!message?.ok) {
      setStatus(message?.error || "The companion app could not scan the drive.", true);
      return;
    }

    showResults(message);
  });

  port.onDisconnect.addListener(() => {
    if (finished) return;
    finished = true;
    scanButton.disabled = false;
    const reason = chrome.runtime.lastError?.message;
    setStatus(reason
      ? "Companion app unavailable. Reinstall it using install-host.ps1 and reload the extension."
      : "The companion app disconnected before the scan finished.", true);
  });

  port.postMessage({ action: "scan" });
  setStatus("Scanning the drive… This can take several minutes. Keep this popup open.");
});

function showResults(data) {
  document.querySelector("#drive-label").textContent = data.drive;
  document.querySelector("#drive-used").textContent = formatBytes(data.usedBytes);
  document.querySelector("#drive-free").textContent = formatBytes(data.freeBytes);
  document.querySelector("#drive-total").textContent = formatBytes(data.totalBytes);

  const warnings = [];
  if (data.skippedDirectories > 0) warnings.push(`${data.skippedDirectories.toLocaleString()} inaccessible director${data.skippedDirectories === 1 ? "y was" : "ies were"} skipped`);
  if (data.truncated) warnings.push("directory listing reached its safety limit");
  document.querySelector("#scan-note").textContent = warnings.length
    ? `Folder sizes are logical file sizes. ${warnings.join("; ")}.`
    : "Folder sizes are the sum of file sizes (logical size, not allocated disk blocks). Free space is for the whole drive, not each folder.";

  directoryList.replaceChildren();
  for (const directory of data.directories) {
    const row = document.createElement("li");
    row.className = "directory-row";
    row.title = directory.path;

    const path = document.createElement("span");
    path.className = "directory-path";
    path.textContent = directory.path;

    const size = document.createElement("span");
    size.className = "directory-size";
    size.textContent = formatBytes(directory.sizeBytes);

    row.append(path, size);
    directoryList.append(row);
  }

  results.hidden = false;
  setStatus(`Scan complete. ${data.directories.length.toLocaleString()} directories listed.`);
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return "Unavailable";
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / (1024 ** index)).toLocaleString(undefined, { maximumFractionDigits: index === 0 ? 0 : 2 })} ${units[index]}`;
}

function setStatus(message, isError = false) {
  statusText.textContent = message;
  statusText.classList.toggle("error", isError);
}
