const el = (id) => document.getElementById(id);

const SVG_NS = "http://www.w3.org/2000/svg";
const folderForm = el("folder-form");
export const MAX_SAVED_FOLDERS = Number(folderForm.dataset.maxFolders);
export const MAX_NICKNAME_LENGTH = Number(folderForm.dataset.maxNameLen);
export const LIMIT_ERROR_OWNER = "limit";
export const ADD_ERROR_OWNER = "field";
export const RELOAD_FILES_ID = "reload-files";
const FOLDER_LIMIT_MESSAGE = `You can save up to ${MAX_SAVED_FOLDERS} folders.`;
const PENCIL_PATHS = [
  "M3 13l.5-2.8 7.2-7.2 2.3 2.3-7.2 7.2z",
  "M9.7 3.9l2.3 2.3",
];
const TRASH_PATHS = [
  "M2.5 4h11",
  "M6.5 4V2.5h3V4",
  "M4 4l.7 9.5h6.6L12 4",
];

export const SORT_MODES = Object.freeze({
  NAME: "name",
  TIME: "time",
  PATH: "path",
});
export const DEFAULT_SORT = SORT_MODES.NAME;

export function isSortMode(value) {
  return Object.values(SORT_MODES).includes(value);
}

function compareText(a, b) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

function sortTools(tools, mode) {
  const sorted = [...tools];
  if (mode === SORT_MODES.TIME) {
    sorted.sort((a, b) => b.mtime - a.mtime || compareText(a.rel, b.rel));
  } else if (mode === SORT_MODES.PATH) {
    sorted.sort((a, b) => compareText(a.rel, b.rel));
  } else {
    sorted.sort((a, b) => compareText(a.name, b.name) || compareText(a.rel, b.rel));
  }
  return sorted;
}

export function visibleTools(current) {
  const needle = current.filter.trim().toLowerCase();
  const tools = needle
    ? current.tools.filter((tool) => tool.rel.toLowerCase().includes(needle))
    : current.tools;
  return sortTools(tools, current.sort);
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

export function baseName(path) {
  return path.split("/").filter(Boolean).pop() || path;
}

function icon(paths) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "folder-icon");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  for (const data of paths) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", data);
    svg.appendChild(path);
  }
  return svg;
}

function renderBar(current) {
  const restoring = current.restoring;
  const atLimit = current.folders.length >= MAX_SAVED_FOLDERS;

  el("folder-input").disabled = restoring;
  el("folder-name-input").disabled = restoring;
  el("scan-button").disabled = restoring || current.scanning || atLimit;
  const reload = el(RELOAD_FILES_ID);
  reload.disabled = !current.root || restoring;
  if (current.scanning) {
    reload.setAttribute("aria-disabled", "true");
  } else {
    reload.removeAttribute("aria-disabled");
  }
  el("sort-select").value = current.sort;

  const error = el("folder-add-error");
  if (atLimit) {
    error.dataset.owner = LIMIT_ERROR_OWNER;
    error.textContent = FOLDER_LIMIT_MESSAGE;
    error.hidden = false;
  } else if (error.dataset.owner === LIMIT_ERROR_OWNER) {
    delete error.dataset.owner;
    error.textContent = "";
    error.hidden = true;
  }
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

function folderRow(folder, isCurrent) {
  const item = document.createElement("li");
  item.className = "folder-item";
  item.dataset.path = folder.path;
  if (isCurrent) {
    item.classList.add("is-current");
  }

  const info = document.createElement("div");
  info.className = "folder-info";
  info.title = folder.path;

  const name = document.createElement("span");
  name.className = "folder-name";
  name.textContent = folder.name;

  const path = document.createElement("span");
  path.className = "folder-path";
  path.textContent = folder.path;

  info.append(name, path);

  const actions = document.createElement("div");
  actions.className = "folder-actions";

  const edit = document.createElement("button");
  edit.type = "button";
  edit.className = "folder-edit";
  edit.dataset.path = folder.path;
  edit.setAttribute("aria-label", `Edit ${folder.name}`);
  edit.appendChild(icon(PENCIL_PATHS));

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "folder-remove";
  remove.dataset.path = folder.path;
  remove.setAttribute("aria-label", `Remove ${folder.name}`);
  remove.appendChild(icon(TRASH_PATHS));

  actions.append(edit, remove);
  item.append(info, actions);
  return item;
}

function folderEdit(folder, isCurrent) {
  const item = document.createElement("li");
  item.className = "folder-item is-editing";
  item.dataset.path = folder.path;
  if (isCurrent) {
    item.classList.add("is-current");
  }

  const form = document.createElement("form");
  form.className = "folder-edit-form";
  form.noValidate = true;
  form.dataset.lastField = "path";

  const pathLabel = document.createElement("label");
  pathLabel.className = "field-label";
  pathLabel.htmlFor = "folder-edit-path";
  pathLabel.textContent = "Folder path";

  const pathInput = document.createElement("input");
  pathInput.className = "folder-edit-input folder-edit-path";
  pathInput.id = "folder-edit-path";
  pathInput.name = "path";
  pathInput.type = "text";
  pathInput.setAttribute("list", "root-list");
  pathInput.spellcheck = false;
  pathInput.value = folder.path;

  const nameLabel = document.createElement("label");
  nameLabel.className = "field-label";
  nameLabel.htmlFor = "folder-edit-name";
  nameLabel.textContent = "Nickname";
  const optional = document.createElement("span");
  optional.className = "field-optional";
  optional.textContent = "(optional)";
  nameLabel.append(" ", optional);

  const nameInput = document.createElement("input");
  nameInput.className = "folder-edit-input";
  nameInput.id = "folder-edit-name";
  nameInput.name = "nickname";
  nameInput.type = "text";
  nameInput.placeholder = baseName(folder.path);
  nameInput.value = folder.name;

  const error = document.createElement("p");
  error.className = "folder-edit-error";
  error.id = "folder-edit-error";
  error.setAttribute("role", "alert");
  error.hidden = true;

  const actions = document.createElement("div");
  actions.className = "folder-edit-actions";

  const save = document.createElement("button");
  save.type = "submit";
  save.className = "primary";
  save.textContent = "Save";

  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "ghost folder-edit-cancel";
  cancel.textContent = "Cancel";

  actions.append(save, cancel);
  form.append(pathLabel, pathInput, nameLabel, nameInput, error, actions);
  item.appendChild(form);
  return item;
}

// The rows depend on three things: the saved list, the open editor, and the
// open folder (the `is-current` bar). The key names all three, so a filter
// keystroke or a status change never touches this slice.
let lastFoldersKey = null;

function foldersKey(current) {
  return JSON.stringify([
    current.root,
    current.editing,
    current.folders.map((folder) => [folder.path, folder.name]),
  ]);
}

function renderFolders(current) {
  const key = foldersKey(current);
  if (key === lastFoldersKey) {
    return;
  }

  const list = el("folder-list");
  const saved = list.closest(".saved");
  const scrollTop = saved ? saved.scrollTop : 0;
  const focused = document.activeElement;
  const liveEdit = list.querySelector(".folder-item.is-editing");

  list.replaceChildren();
  for (const folder of current.folders) {
    const isCurrent = current.root === folder.path;
    if (current.editing === folder.path) {
      // Re-attach the live form instead of rebuilding it: moving a node keeps
      // its input values, and a fresh form would drop the draft mid-typing.
      const item = liveEdit && liveEdit.dataset.path === folder.path
        ? liveEdit
        : folderEdit(folder, isCurrent);
      item.dataset.path = folder.path;
      item.classList.toggle("is-current", isCurrent);
      list.appendChild(item);
    } else {
      list.appendChild(folderRow(folder, isCurrent));
    }
  }

  if (saved) {
    saved.scrollTop = scrollTop;
  }
  if (focused && list.contains(focused)) {
    focused.focus();
  }
  el("folder-empty").hidden = current.folders.length > 0;
  lastFoldersKey = key;
}

function renderFolderSelect(current) {
  const select = el("folder-select");
  const pathLine = el("folder-picker-path");
  const folders = current.folders;
  const openPath = folders.some((folder) => folder.path === current.root) ? current.root : "";

  select.replaceChildren();
  select.disabled = current.restoring || folders.length === 0;

  if (current.restoring || folders.length === 0) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = current.restoring ? "Loading folders…" : "No saved folders";
    select.appendChild(option);
    select.title = "";
    pathLine.textContent = "";
    pathLine.title = "";
    pathLine.hidden = true;
    return;
  }

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Choose a folder…";
  select.appendChild(placeholder);

  for (const folder of folders) {
    const option = document.createElement("option");
    option.value = folder.path;
    option.textContent = folder.name;
    option.title = folder.path;
    select.appendChild(option);
  }

  select.value = openPath;
  select.title = openPath;
  pathLine.textContent = openPath;
  pathLine.title = openPath;
  pathLine.hidden = openPath === "";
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
    } else if (current.folders.length === 0) {
      message = "No folders saved yet. Add one in the folder manager.";
    } else {
      message = "Choose a folder to list its HTML files.";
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
  renderFolderSelect(current);
  renderRail(current);
  renderFolders(current);
  renderPane(current);
  renderStatus(current);
}

export { renderBar, renderRoots, el };
