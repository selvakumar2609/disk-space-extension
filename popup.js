const chooseButton = document.querySelector("#choose-folder");
const statusText = document.querySelector("#status");
const results = document.querySelector("#results");
const rootName = document.querySelector("#root-name");
const rootSize = document.querySelector("#root-size");
const folderList = document.querySelector("#folder-list");

chooseButton.addEventListener("click", async () => {
  if (!window.showDirectoryPicker) {
    setStatus("Folder selection is not supported by this browser. Try a current version of Chrome.", true);
    return;
  }

  try {
    setStatus("Choose a folder to scan…");
    const directory = await window.showDirectoryPicker({ mode: "read" });
    setStatus("Scanning folder contents… This may take a little while for large folders.");
    chooseButton.disabled = true;
    results.hidden = true;

    const tree = await scanDirectory(directory);
    rootName.textContent = directory.name;
    rootName.title = directory.name;
    rootSize.textContent = formatBytes(tree.size);
    folderList.replaceChildren();
    addFolderRows(tree, 0);
    results.hidden = false;
    setStatus(`Scan complete. ${tree.fileCount.toLocaleString()} file${tree.fileCount === 1 ? "" : "s"} counted.`);
  } catch (error) {
    if (error?.name === "AbortError") {
      setStatus("Folder selection cancelled.");
    } else {
      console.error("Folder scan failed:", error);
      setStatus("Could not read this folder. Select it again and allow access to its contents.", true);
    }
  } finally {
    chooseButton.disabled = false;
  }
});

async function scanDirectory(directory) {
  const node = { name: directory.name, size: 0, fileCount: 0, children: [] };

  for await (const entry of directory.values()) {
    if (entry.kind === "file") {
      const file = await entry.getFile();
      node.size += file.size;
      node.fileCount += 1;
    } else if (entry.kind === "directory") {
      const child = await scanDirectory(entry);
      node.size += child.size;
      node.fileCount += child.fileCount;
      node.children.push(child);
    }
  }

  node.children.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  return node;
}

function addFolderRows(node, depth) {
  const row = document.createElement("li");
  row.className = "folder-row";
  row.title = node.name;

  const name = document.createElement("span");
  name.className = "folder-name";
  name.textContent = node.name;
  name.style.paddingLeft = `${Math.min(depth, 12) * 14}px`;

  const occupied = document.createElement("span");
  occupied.className = "folder-size";
  occupied.textContent = formatBytes(node.size);

  const free = document.createElement("span");
  free.className = "folder-free";
  free.textContent = "—";
  free.title = "Free space is a property of the drive, not an individual folder, and is not exposed to this extension.";

  row.append(name, occupied, free);
  folderList.append(row);
  for (const child of node.children) addFolderRows(child, depth + 1);
}

function formatBytes(bytes) {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / (1024 ** index);
  return `${value.toLocaleString(undefined, { maximumFractionDigits: index === 0 ? 0 : 2 })} ${units[index]}`;
}

function setStatus(message, isError = false) {
  statusText.textContent = message;
  statusText.classList.toggle("error", isError);
}
