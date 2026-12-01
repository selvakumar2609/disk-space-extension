$ErrorActionPreference = 'Stop'
$hostName = 'com.selvakumar2609.folder_space'
$key = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$hostName"
if (Test-Path $key) { Remove-Item -Path $key -Force }
$installDir = Join-Path $env:LOCALAPPDATA 'FolderSpaceViewer'
if (Test-Path $installDir) { Remove-Item -Path $installDir -Recurse -Force }
Write-Host 'Folder Space Viewer companion app has been removed.'
