# Folder Space Viewer

A small Manifest V3 Chrome extension that opens when clicked, lets you choose a folder, and displays the total size of files in that folder and each nested folder. Scanning is performed locally in the browser.

## About free space

Folders do not have separate free-space capacity; free space belongs to the underlying drive or storage volume. Chrome's browser extension APIs do not expose the free capacity of the drive containing a folder selected through the browser's directory picker. The extension therefore shows occupied space for every folder and clearly marks free space as unavailable rather than displaying a misleading value.

## Install in Chrome

1. Download this repository as a ZIP and extract it, or clone the repository.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode**.
4. Select **Load unpacked** and choose the extracted `disk-space-extension` directory.
5. Click the extension icon, then **Choose a folder** and select a directory to scan.

The extension asks for access only when you choose a folder. The browser may keep that permission for the current session; select the folder again if access is no longer available. Very large folders can take time to scan.
