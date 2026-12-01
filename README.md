# Folder Space Viewer

A Chrome extension plus a small Windows companion app. Clicking the extension scans the Windows system drive (normally `C:`), displays total drive capacity/used/free space, and lists the occupied file size of each directory. The free-space figure is for the whole drive, not an individual folder. Directory sizes are the sum of logical file sizes, not allocated disk blocks.

## Install on Windows

1. Download this repository ZIP from **Code → Download ZIP** and extract it to a permanent folder. Do not move or delete the extracted folder until setup is complete.
2. Install the **.NET 8 SDK** from [dotnet.microsoft.com/download/dotnet/8.0](https://dotnet.microsoft.com/download/dotnet/8.0). The setup script uses it to build the local companion executable.
3. In Chrome, open `chrome://extensions`, turn on **Developer mode**, and click **Load unpacked**. Select the extracted repository folder (the one containing `manifest.json`).
4. Copy the extension ID shown on its card.
5. In Windows File Explorer, open the extracted repository folder. Right-click `install-host.ps1` and choose **Run with PowerShell**. If script execution is blocked, open PowerShell in that folder and run `powershell -ExecutionPolicy Bypass -File .\install-host.ps1`.
6. Paste the extension ID when prompted. The script builds and installs the companion app for your Windows user; it does not require administrator access.
7. Return to `chrome://extensions`, click the extension's **Reload** icon, then click the extension toolbar icon and choose **Scan C: drive**.

The initial scan can take several minutes. Keep the extension popup open while it scans. Windows-protected directories may be skipped, junctions/symlinks are intentionally not followed, and the extension caps the listing at 8,000 directories to stay within Chrome's native messaging limits. If you update/reload the extension and its ID changes, rerun `install-host.ps1` with the new ID.

## Remove the companion app

Run `uninstall-host.ps1` from the extracted repository folder in PowerShell. This removes the per-user Chrome registration and installed companion executable.

## Privacy

The scan runs locally. The companion app enumerates file and directory metadata to calculate sizes; it does not read file contents or send scan results over the network. The Chrome extension does not request access to web pages.
