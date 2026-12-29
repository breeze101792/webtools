import { request } from "./api.js";

const status = document.getElementById("status");
const palette = document.getElementById("palette");
const paletteInput = document.getElementById("palette-input");
const paletteList = document.getElementById("palette-list");
const signedIn = document.body.dataset.auth === "true";

let apps = null;
let matches = [];
let active = 0;

export function setStatus(message, tone = "") {
  if (!status) {
    return;
  }
  status.textContent = message;
  status.dataset.tone = tone;
}

export function clearStatus() {
  setStatus("");
}

window.addEventListener("error", (event) => {
  if (event.error) {
    setStatus("This page hit an error. Reload to continue.", "error");
  }
});

window.addEventListener("unhandledrejection", () => {
  setStatus("A background request failed.", "error");
});

const THEME_KEY = "webtools:theme";
const THEME_ORDER = ["auto", "light", "dark"];
const THEME_LABELS = { auto: "Auto", light: "Light", dark: "Dark" };
const themeToggle = document.getElementById("theme-toggle");
const themeLabel = themeToggle ? themeToggle.querySelector(".theme-label") : null;

function paintTheme(theme) {
  document.documentElement.dataset.theme = theme;
  if (!themeToggle) {
    return;
  }
  const next = THEME_ORDER[(THEME_ORDER.indexOf(theme) + 1) % THEME_ORDER.length];
  themeLabel.textContent = THEME_LABELS[theme];
  themeToggle.setAttribute(
    "aria-label",
    `Theme: ${THEME_LABELS[theme]}. Switch to ${THEME_LABELS[next]}.`
  );
  themeToggle.dataset.theme = theme;
}

function setTheme(theme) {
  paintTheme(theme);
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch (error) {
    // Storage is optional; the choice still applies for this page.
  }
}

if (themeToggle) {
  paintTheme(document.documentElement.dataset.theme || "auto");
  themeToggle.addEventListener("click", () => {
    const current = document.documentElement.dataset.theme || "auto";
    const next = THEME_ORDER[(THEME_ORDER.indexOf(current) + 1) % THEME_ORDER.length];
    setTheme(next);
  });
}

const userMenu = document.querySelector("[data-user-menu]");
if (userMenu) {
  const button = userMenu.querySelector(".user-menu-button");
  const menu = userMenu.querySelector(".menu");
  const setOpen = (open) => {
    menu.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
  };

  button.addEventListener("click", (event) => {
    event.stopPropagation();
    setOpen(menu.hidden);
  });

  document.addEventListener("click", (event) => {
    if (!userMenu.contains(event.target)) {
      setOpen(false);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !menu.hidden) {
      event.preventDefault();
      setOpen(false);
    }
  });
}

const logout = document.getElementById("logout-button");
if (logout) {
  logout.addEventListener("click", async () => {
    await request("POST", "/api/auth/logout").catch(() => {});
    window.location.assign("/login");
  });
}

function renderPalette() {
  if (!paletteList) {
    return;
  }
  const needle = paletteInput.value.trim().toLowerCase();
  matches = apps.filter(
    (app) =>
      !needle ||
      app.name.toLowerCase().includes(needle) ||
      app.description.toLowerCase().includes(needle)
  );
  active = Math.min(active, Math.max(matches.length - 1, 0));

  paletteList.replaceChildren();

  if (matches.length === 0) {
    const empty = document.createElement("li");
    empty.className = "palette-empty muted";
    empty.textContent = "No apps match.";
    paletteList.appendChild(empty);
    return;
  }

  matches.forEach((app, index) => {
    const item = document.createElement("li");
    item.className = "palette-item";
    item.setAttribute("role", "option");
    item.setAttribute("aria-selected", String(index === active));
    item.dataset.url = app.url;

    const icon = document.createElement("img");
    icon.src = app.icon_url;
    icon.alt = "";
    icon.width = 16;
    icon.height = 16;

    const name = document.createElement("span");
    name.className = "palette-name";
    name.textContent = app.name;

    const description = document.createElement("span");
    description.className = "palette-desc";
    description.textContent = app.description;

    item.append(icon, name, description);
    paletteList.appendChild(item);
  });
}

async function openPalette() {
  if (!palette || !signedIn) {
    return;
  }
  if (!apps) {
    try {
      const data = await request("GET", "/api/apps");
      apps = data.apps;
    } catch (error) {
      setStatus(error.message, "error");
      return;
    }
  }
  active = 0;
  paletteInput.value = "";
  renderPalette();
  if (!palette.open) {
    palette.showModal();
  }
  paletteInput.focus();
}

function goToActive() {
  const target = matches[active];
  if (target) {
    window.location.assign(target.url);
  }
}

document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    openPalette();
  }
});

document.querySelectorAll("[data-palette-open]").forEach((button) => {
  button.addEventListener("click", openPalette);
});

if (paletteInput) {
  paletteInput.addEventListener("input", () => {
    active = 0;
    renderPalette();
  });

  paletteInput.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      active = Math.min(active + 1, matches.length - 1);
      renderPalette();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      active = Math.max(active - 1, 0);
      renderPalette();
    } else if (event.key === "Enter") {
      event.preventDefault();
      goToActive();
    }
  });
}

if (paletteList) {
  paletteList.addEventListener("click", (event) => {
    const item = event.target.closest(".palette-item");
    if (item) {
      window.location.assign(item.dataset.url);
    }
  });
}

window.addEventListener("webtools:apps-reordered", (event) => {
  const slugs = event.detail && event.detail.slugs;
  if (!apps || !Array.isArray(slugs)) {
    return;
  }
  const bySlug = new Map(apps.map((app) => [app.slug, app]));
  const ordered = [];
  for (const slug of slugs) {
    const app = bySlug.get(slug);
    if (app) {
      ordered.push(app);
      bySlug.delete(slug);
    }
  }
  for (const app of apps) {
    if (bySlug.has(app.slug)) {
      ordered.push(app);
    }
  }
  apps = ordered;
  if (palette && palette.open) {
    renderPalette();
  }
});
