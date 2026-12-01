$ErrorActionPreference = 'Stop'
$hostName = 'com.selvakumar2609.folder_space'
$extensionId = Read-Host 'Enter the extension ID shown at chrome://extensions'
if ($extensionId -notmatch '^[a-p]{32}$') {
    throw 'That does not look like a Chrome extension ID (expected 32 letters from a to p).'
}

$project = Join-Path $PSScriptRoot 'native-host/FolderSpaceHost.csproj'
if (-not (Test-Path $project)) { throw "Could not find companion app source: $project" }
if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) {
    throw 'The .NET 8 SDK is required to build the companion app. Install it from https://dotnet.microsoft.com/download/dotnet/8.0, then run this script again.'
}

$installDir = Join-Path $env:LOCALAPPDATA 'FolderSpaceViewer'
New-Item -ItemType Directory -Force -Path $installDir | Out-Null
Write-Host 'Building the Windows companion app…'
& dotnet publish $project -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o $installDir
if ($LASTEXITCODE -ne 0) { throw 'Companion app build failed.' }

$hostExe = Join-Path $installDir 'FolderSpaceHost.exe'
$manifestPath = Join-Path $installDir "$hostName.json"
$manifest = @{
    name = $hostName
    description = 'Folder Space Viewer local Windows companion'
    path = $hostExe
    type = 'stdio'
    allowed_origins = @("chrome-extension://$extensionId/")
} | ConvertTo-Json -Depth 4
[System.IO.File]::WriteAllText($manifestPath, $manifest, [System.Text.UTF8Encoding]::new($false))

$key = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$hostName"
New-Item -Path $key -Force | Out-Null
Set-Item -Path $key -Value $manifestPath
Write-Host "Installed for extension $extensionId. Reload the extension at chrome://extensions, then click it and choose Scan C: drive."
