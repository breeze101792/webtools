const el = (id) => document.getElementById(id);

export function visibleTools(current) {
  const needle = current.filter.trim().toLowerCase();
  if (!needle) {
    return current.tools;
  }
  return current.tools.filter((tool) => tool.rel.toLowerCase().includes(needle));
}

function renderRowLabel(item, rel) {
  const parts = rel.split("/");
  const base = parts.pop() || rel;
  const dir = parts.join("/");

  const name = document.createElement("span");
  name.className = "file-name";
  name.textContent = base;
  item.appendChild(name);

  if (dir) {
    const path = document.createElement("span");
    path.className = "file-path";
    path.textContent = ` (${dir})`;
    item.appendChild(path);
  }
}

function renderBar(current) {
  el("folder-input").disabled = current.restoring;
  el("scan-button").disabled = current.scanning;
}

function renderRoots(roots) {
  const list = el("root-list");
  list.replaceChildren();
  for (const root of roots) {
    const option = document.createElement("option");
    option.value = root.path;
    option.label = root.name;
    list.appendChild(option);
  }
}

function shortFolder(path) {
  const parts = path.split("/").filter(Boolean);
  if (parts.length <= 2) {
    return path;
  }
  return `…/${parts.slice(-2).join("/")}`;
}

function renderFolders(current) {
  const list = el("folder-list");
  list.replaceChildren();

  for (const folder of current.folders) {
    const item = document.createElement("li");
    item.className = "folder-item";

    const row = document.createElement("button");
    row.type = "button";
    row.className = "folder-row";
    row.dataset.path = folder;
    row.textContent = shortFolder(folder);
    row.title = folder;
    if (current.root === folder) {
      row.setAttribute("aria-current", "true");
    }
    item.appendChild(row);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "folder-remove";
    remove.dataset.path = folder;
    remove.setAttribute("aria-label", `Remove ${folder}`);
    remove.textContent = "×";
    item.appendChild(remove);

    list.appendChild(item);
  }

  el("folder-empty").hidden = current.folders.length > 0;
}

function renderRail(current) {
  const list = el("tool-list");
  const items = visibleTools(current);
  const skeletonRows = Number(list.dataset.skeletonRows || 0);
  const showSkeleton = current.scanning && current.tools.length === 0;

  list.replaceChildren();

  if (showSkeleton) {
    for (let index = 0; index < skeletonRows; index += 1) {
      const item = document.createElement("li");
      item.className = "tool-row skeleton";
      list.appendChild(item);
    }
  } else {
    items.forEach((tool, index) => {
      const item = document.createElement("li");
      item.className = "tool-row";
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(current.selected === tool.rel));
      item.tabIndex = index === current.active ? 0 : -1;
      item.dataset.rel = tool.rel;
      renderRowLabel(item, tool.rel);
      item.title = tool.rel;
      list.appendChild(item);
    });
  }

  const heading = el("rail-heading");
  if (current.truncated) {
    heading.textContent = `Files (${current.tools.length}+)`;
  } else if (current.tools.length > 0) {
    heading.textContent = `Files (${items.length})`;
  } else {
    heading.textContent = "Files";
  }

  const empty = el("rail-empty");
  let message = "";
  if (!showSkeleton && items.length === 0) {
    if (current.filter.trim() && current.tools.length > 0) {
      message = `No files match "${current.filter.trim()}".`;
    } else if (current.root) {
      message = "No .html files in this folder.";
    } else {
      message = "Enter a folder above to list its HTML files.";
    }
  }
  empty.textContent = message;
  empty.hidden = message === "";

  const footer = el("rail-footer");
  footer.textContent = current.truncated
    ? `Showing the first ${current.tools.length} files.`
    : "";
  footer.hidden = !current.truncated;
}

function renderPane(current) {
  const header = el("pane-header");
  const frame = el("tool-frame");
  if (!current.selected || !current.toolUrl) {
    header.hidden = true;
    frame.hidden = true;
    return;
  }

  header.hidden = false;
  el("pane-path").textContent = current.selected;
  el("open-link").href = current.toolUrl;
  frame.hidden = false;

  if (frame.dataset.url !== current.toolUrl) {
    frame.dataset.url = current.toolUrl;
    frame.src = current.toolUrl;
  }
}

function renderStatus(current) {
  const status = el("status");
  const message = current.error || current.notice || "";
  status.textContent = message;
  status.dataset.tone = current.error ? "error" : "";
}

export function renderAll(current) {
  renderBar(current);
  renderRail(current);
  renderFolders(current);
  renderPane(current);
  renderStatus(current);
}

export { renderRoots, el };
