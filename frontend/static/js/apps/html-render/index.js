import { probe, request } from "../../api.js";
import { client, toolUrl } from "./client.js";
import { state, set, subscribe } from "./state.js";
import { renderAll, renderRoots, visibleTools, el } from "./ui.js";

const NO_TOOL_MESSAGE = "Last file is gone. Pick another.";
const RAIL_STORAGE_KEY = "webtools:rail-hidden";
const RAIL_WIDTH_KEY = "webtools:rail-width";
const MIN_RAIL_WIDTH = 180;
const MAX_RAIL_WIDTH = 520;
const RAIL_WIDTH_STEP = 16;
const RAIL_DEFAULT_WIDTH = 280;

function railHidden() {
  try {
    return window.localStorage.getItem(RAIL_STORAGE_KEY) === "1";
  } catch (error) {
    return false;
  }
}

function storedRailWidth() {
  try {
    const value = Number(window.localStorage.getItem(RAIL_WIDTH_KEY));
    return Number.isFinite(value) && value >= MIN_RAIL_WIDTH ? value : null;
  } catch (error) {
    return null;
  }
}

function applyRailWidth(width) {
  const clamped = Math.min(MAX_RAIL_WIDTH, Math.max(MIN_RAIL_WIDTH, Math.round(width)));
  document.documentElement.style.setProperty("--rail-w", `${clamped}px`);
  el("rail-resizer").setAttribute("aria-valuenow", String(clamped));
  try {
    window.localStorage.setItem(RAIL_WIDTH_KEY, String(clamped));
  } catch (error) {
    // Storage is optional; the size still applies for this page.
  }
}

function railWidth() {
  return document.querySelector(".rail").getBoundingClientRect().width;
}

function applyRail(hidden) {
  document.body.classList.toggle("rail-hidden", hidden);
  const toggle = el("rail-toggle");
  toggle.setAttribute("aria-expanded", String(!hidden));
  toggle.title = hidden ? "Show the file list" : "Hide the file list";
  try {
    window.localStorage.setItem(RAIL_STORAGE_KEY, hidden ? "1" : "0");
  } catch (error) {
    // Storage is optional; the toggle still works for this page.
  }
}

function withFolder(folders, path) {
  return [path, ...folders.filter((entry) => entry !== path)];
}

function isTextInput(target) {
  return target instanceof HTMLElement && (
    target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable
  );
}

async function loadRoots() {
  try {
    const data = await client.roots();
    renderRoots(data.roots);
  } catch (error) {
    // Roots are a convenience; the scan error path reports real failures.
  }
}

async function scan(path) {
  const trimmed = path.trim();
  if (!trimmed) {
    set({ error: "Enter a folder path." });
    return;
  }

  set({ scanning: true, error: null, notice: null });
  try {
    const listing = await client.folder(trimmed);
    const stillListed = listing.tools.some((tool) => tool.rel === state.selected);
    const folders = withFolder(state.folders, listing.root);
    set({
      scanning: false,
      root: listing.root,
      token: listing.token,
      tools: listing.tools,
      truncated: listing.truncated,
      folders,
      filter: "",
      active: 0,
      selected: stillListed ? state.selected : null,
      toolUrl: stillListed ? state.toolUrl : null,
    });
    el("folder-input").value = listing.root;
    el("filter-input").value = "";
    await client.saveSettings({ root: listing.root, folders }).catch(() => {});
  } catch (error) {
    set({ scanning: false, error: error.message });
  }
}

async function selectTool(rel, options = {}) {
  const persist = options.persist !== false;
  const index = visibleTools(state).findIndex((tool) => tool.rel === rel);
  if (index >= 0) {
    set({ active: index });
  }
  if (state.selected === rel && state.toolUrl) {
    return;
  }

  const url = toolUrl(state.token, rel);
  set({ selected: rel, toolUrl: null, error: null, notice: null });
  try {
    await probe(url);
  } catch (error) {
    set({ error: `Could not load ${rel}: ${error.message}` });
    return;
  }

  set({ toolUrl: url });
  if (persist) {
    await client.saveSettings({ last_tool: rel }).catch(() => {});
  }
}

async function restore() {
  let settings;
  try {
    settings = await client.settings();
  } catch (error) {
    set({ error: error.message });
    return;
  }
  if (!settings.root) {
    return;
  }

  el("folder-input").value = settings.root;
  set({
    root: settings.root,
    token: settings.token,
    folders: settings.folders || [],
    restoring: true,
    scanning: true,
  });

  let listing;
  try {
    listing = await client.folder(settings.root);
  } catch (error) {
    set({
      restoring: false,
      scanning: false,
      root: null,
      token: null,
      tools: [],
      notice: `Saved folder is unavailable. ${error.message}`,
    });
    await client.saveSettings({ root: null }).catch(() => {});
    return;
  }

  const knownRoot = state.folders.includes(listing.root);
  const folders = knownRoot ? state.folders : withFolder(state.folders, listing.root);
  set({
    restoring: false,
    scanning: false,
    root: listing.root,
    token: listing.token,
    tools: listing.tools,
    truncated: listing.truncated,
    folders,
    active: 0,
  });
  if (!knownRoot) {
    await client.saveSettings({ folders }).catch(() => {});
  }

  const last = settings.last_tool;
  if (!last) {
    return;
  }
  if (listing.tools.some((tool) => tool.rel === last)) {
    await selectTool(last, { persist: false });
  } else {
    set({ notice: NO_TOOL_MESSAGE });
    await client.saveSettings({ last_tool: null }).catch(() => {});
  }
}

async function removeFolder(path) {
  const folders = state.folders.filter((entry) => entry !== path);
  set({ folders });
  await client.saveSettings({ folders }).catch(() => {});
}

function focusActive() {
  const item = el("tool-list").querySelectorAll(".tool-row")[state.active];
  if (item) {
    item.focus();
  }
}

function wireEvents() {
  el("folder-form").addEventListener("submit", (event) => {
    event.preventDefault();
    scan(el("folder-input").value);
  });

  el("logout-button").addEventListener("click", async () => {
    await request("POST", "/api/auth/logout").catch(() => {});
    window.location.assign("/login");
  });

  el("folder-list").addEventListener("click", (event) => {
    const remove = event.target.closest(".folder-remove");
    if (remove) {
      removeFolder(remove.dataset.path);
      return;
    }
    const row = event.target.closest(".folder-row");
    if (row) {
      scan(row.dataset.path);
    }
  });

  el("filter-input").addEventListener("input", (event) => {
    set({ filter: event.target.value, active: 0 });
  });

  el("filter-input").addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.target.value = "";
      set({ filter: "", active: 0 });
    }
    if (event.key === "Enter") {
      const first = visibleTools(state)[0];
      if (first) {
        selectTool(first.rel);
      }
    }
  });

  el("tool-list").addEventListener("click", (event) => {
    const row = event.target.closest(".tool-row");
    if (row && row.dataset.rel) {
      selectTool(row.dataset.rel);
    }
  });

  el("tool-list").addEventListener("keydown", (event) => {
    const items = visibleTools(state);
    if (items.length === 0) {
      return;
    }
    let index = state.active;
    switch (event.key) {
      case "ArrowDown":
        index = Math.min(index + 1, items.length - 1);
        break;
      case "ArrowUp":
        index = Math.max(index - 1, 0);
        break;
      case "Home":
        index = 0;
        break;
      case "End":
        index = items.length - 1;
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        selectTool(items[Math.min(index, items.length - 1)].rel);
        return;
      default:
        return;
    }
    event.preventDefault();
    set({ active: index });
    focusActive();
  });

  el("copy-button").addEventListener("click", async () => {
    if (!state.selected) {
      return;
    }
    const full = `${state.root}/${state.selected}`;
    try {
      await navigator.clipboard.writeText(full);
      set({ notice: "Path copied.", error: null });
    } catch (error) {
      set({ error: "Could not copy the path." });
    }
  });

  el("rail-toggle").addEventListener("click", () => {
    applyRail(!railHidden());
  });

  const resizer = el("rail-resizer");
  let dragging = false;

  const stopDrag = (event) => {
    if (!dragging) {
      return;
    }
    dragging = false;
    document.body.classList.remove("resizing");
    if (resizer.hasPointerCapture(event.pointerId)) {
      resizer.releasePointerCapture(event.pointerId);
    }
  };

  resizer.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) {
      return;
    }
    dragging = true;
    resizer.setPointerCapture(event.pointerId);
    document.body.classList.add("resizing");
  });

  resizer.addEventListener("pointermove", (event) => {
    if (!dragging) {
      return;
    }
    const left = document.querySelector(".rail").getBoundingClientRect().left;
    applyRailWidth(event.clientX - left);
  });

  resizer.addEventListener("pointerup", stopDrag);
  resizer.addEventListener("pointercancel", stopDrag);

  resizer.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
      return;
    }
    event.preventDefault();
    const delta = event.key === "ArrowLeft" ? -RAIL_WIDTH_STEP : RAIL_WIDTH_STEP;
    applyRailWidth(railWidth() + delta);
  });

  el("fullscreen-button").addEventListener("click", async () => {
    const pane = document.querySelector(".pane");
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    try {
      await pane.requestFullscreen();
    } catch (error) {
      set({ error: "This browser refused full screen." });
    }
  });

  document.addEventListener("fullscreenchange", () => {
    el("fullscreen-button").textContent = document.fullscreenElement
      ? "Exit full screen"
      : "Full screen";
  });

  el("reload-button").addEventListener("click", () => {
    const frame = el("tool-frame");
    if (state.toolUrl) {
      frame.src = `${state.toolUrl}?reload=${Date.now()}`;
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "/" || isTextInput(event.target)) {
      return;
    }
    event.preventDefault();
    el("filter-input").focus();
  });
}

async function boot() {
  subscribe(renderAll);
  wireEvents();
  applyRail(railHidden());
  applyRailWidth(storedRailWidth() ?? RAIL_DEFAULT_WIDTH);
  renderAll(state);
  await loadRoots();
  await restore();
}

boot();
