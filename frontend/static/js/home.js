import { request } from "./api.js";
import { setStatus } from "./shell.js";
import {
  MAX_GROUP_NAME_LEN,
  MAX_GROUPS,
  addGroup,
  clone,
  deleteGroup,
  equals,
  flatten,
  groupNameError,
  lowestFreeGroupName,
  mintGroupId,
  moveGroup,
  moveSelection,
  moveToAdjacent,
  moveWithin,
  renameGroup,
  slugOrder,
} from "./home/layout.js";
import { hydrate, render } from "./home/render.js";
import { init as initDnd } from "./home/dnd.js";
import { initMenu } from "./home/menu.js";

const FIRST_SHORTCUT = 1;
const LAST_SHORTCUT = 9;
const SAVE_FLASH_MS = 1500;
const SAVED_MESSAGE = "Layout saved.";
const SAVE_ERROR_MESSAGE = "Could not save the layout. Your change was undone.";
const LAYOUT_ENDPOINT = "/api/settings/portal";
const SELECT_CONTROL_SELECTOR = "button, input, textarea, select, label";
const CARD_CLASS = "app-card";
const GROUP_CLASS = "app-group";
const ARROW_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
]);

const sectionsRoot = document.getElementById("app-sections");
const homeRoot = document.querySelector("main.home");
const statusNode = document.getElementById("status");

const state = {
  layout: { groups: [], ungrouped: [] },
  selection: new Set(),
  anchor: null,
  catalog: new Map(),
  lastConfirmed: null,
};

let renaming = null;
let inFlight = false;
let pending = null;
let saveFlashTimer = null;
let menu = null;

const hydrated = hydrate();
state.layout = hydrated.layout;
state.catalog = hydrated.catalog;
state.lastConfirmed = clone(state.layout);

function isTextInput(target) {
  return (
    target instanceof HTMLElement &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.isContentEditable)
  );
}

function appName(slug) {
  const entry = state.catalog.get(slug);
  return entry ? entry.name : slug;
}

function appCountText(count) {
  return count === 1 ? "1 app" : `${count} apps`;
}

function paintSelection() {
  if (!sectionsRoot) {
    return;
  }
  for (const card of sectionsRoot.querySelectorAll(`.${CARD_CLASS}`)) {
    card.classList.toggle("selected", state.selection.has(card.dataset.slug));
  }
}

function clearSelection() {
  if (state.selection.size === 0 && state.anchor === null) {
    return;
  }
  state.selection = new Set();
  state.anchor = null;
  paintSelection();
  if (statusNode && /\b\d+ selected$/.test(statusNode.textContent)) {
    setStatus("");
  }
}

function toggleSelection(slug) {
  const selected = !state.selection.has(slug);
  if (selected) {
    state.selection.add(slug);
  } else {
    state.selection.delete(slug);
  }
  paintSelection();
  announceSelection(slug, selected);
}

function announceSelection(slug, selected) {
  if (state.selection.size === 0) {
    setStatus("");
    return;
  }
  const verb = selected ? "selected" : "deselected";
  setStatus(`${appName(slug)} ${verb}, ${state.selection.size} selected`);
}

function selectRange(card) {
  const section = card.closest(`.${GROUP_CLASS}`);
  if (!section) {
    return;
  }
  const cards = Array.from(section.querySelectorAll(`.${CARD_CLASS}`));
  const clicked = cards.indexOf(card);
  if (clicked === -1) {
    return;
  }
  const anchorIndex = cards.findIndex(
    (item) => item.dataset.slug === state.anchor
  );
  if (anchorIndex === -1) {
    state.selection = new Set([card.dataset.slug]);
    state.anchor = card.dataset.slug;
  } else {
    const start = Math.min(anchorIndex, clicked);
    const end = Math.max(anchorIndex, clicked);
    state.selection = new Set(
      cards.slice(start, end + 1).map((item) => item.dataset.slug)
    );
  }
  paintSelection();
  announceSelection(card.dataset.slug, true);
}

function handleHomeClick(event) {
  if (event.target.closest(SELECT_CONTROL_SELECTOR)) {
    return;
  }
  const card = event.target.closest(`.${CARD_CLASS}`);
  if (!card) {
    clearSelection();
    return;
  }
  if (event.ctrlKey || event.metaKey) {
    event.preventDefault();
    state.anchor = card.dataset.slug;
    toggleSelection(card.dataset.slug);
    return;
  }
  if (event.shiftKey) {
    event.preventDefault();
    selectRange(card);
  }
}

function focusedSlug() {
  const active = document.activeElement;
  if (
    active &&
    active.classList &&
    active.classList.contains(CARD_CLASS)
  ) {
    return active.dataset.slug;
  }
  return null;
}

function currentFocus() {
  const active = document.activeElement;
  if (!active || !active.closest) {
    return {};
  }
  const card = active.closest(`.${CARD_CLASS}`);
  if (card) {
    return { slug: card.dataset.slug };
  }
  const section = active.closest(`.${GROUP_CLASS}`);
  if (section && section.dataset.groupId) {
    return { groupId: section.dataset.groupId };
  }
  return {};
}

function selectedSlugs() {
  return flatten(state.layout).filter((slug) => state.selection.has(slug));
}

function handleMove(event) {
  const activeSlug = focusedSlug();
  const targets = state.selection.size > 0 ? selectedSlugs() : [];
  if (targets.length === 0 && activeSlug) {
    targets.push(activeSlug);
  }
  if (targets.length === 0) {
    return;
  }

  event.preventDefault();

  let next;
  if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    next = moveWithin(state.layout, targets, event.key === "ArrowUp" ? -1 : 1);
  } else {
    next = moveToAdjacent(
      state.layout,
      targets,
      event.key === "ArrowLeft" ? -1 : 1
    );
  }

  if (equals(next, state.layout)) {
    return;
  }

  const focusSlug =
    activeSlug && targets.includes(activeSlug) ? activeSlug : targets[0];
  state.layout = next;
  render(state, { focusSlug });
  persist();
}

function handleSpace(event) {
  const card = document.activeElement;
  if (!card || !card.classList || !card.classList.contains(CARD_CLASS)) {
    return;
  }
  event.preventDefault();
  state.anchor = card.dataset.slug;
  toggleSelection(card.dataset.slug);
}

document.addEventListener("keydown", (event) => {
  if (menu && menu.isOpen()) {
    return;
  }
  if (isTextInput(event.target)) {
    return;
  }
  if (event.altKey && ARROW_KEYS.has(event.key)) {
    handleMove(event);
    return;
  }
  if (event.key === " " || event.code === "Space") {
    handleSpace(event);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") {
    return;
  }
  if (menu && menu.isOpen()) {
    return;
  }
  if (renaming) {
    renaming.cancel();
    return;
  }
  clearSelection();
});

if (homeRoot) {
  homeRoot.addEventListener("click", handleHomeClick);
}

function findGroupSection(groupId) {
  if (!sectionsRoot) {
    return null;
  }
  for (const section of sectionsRoot.querySelectorAll(`.${GROUP_CLASS}`)) {
    if (section.dataset.groupId === groupId) {
      return section;
    }
  }
  return null;
}

function focusGroupFirstCard(groupId) {
  const section = findGroupSection(groupId);
  if (!section) {
    return null;
  }
  const card = section.querySelector(`.${CARD_CLASS}`);
  if (card) {
    card.focus();
    return card;
  }
  const head = section.querySelector(".app-group-head");
  if (head) {
    head.tabIndex = -1;
    head.focus();
    return head;
  }
  return null;
}

function restoreGroupTitle(section, name, focusGroup) {
  const input = section.querySelector(".app-group-name-input");
  if (!input || !input.isConnected) {
    return;
  }
  const title = document.createElement("h3");
  title.className = "app-group-title";
  title.textContent = name;
  input.replaceWith(title);
  if (focusGroup) {
    const id = section.dataset.groupId;
    if (id) {
      focusGroupFirstCard(id);
    }
  }
}

function rerender(options = {}) {
  const activeRename = renaming;
  const groupId = activeRename ? activeRename.groupId : null;
  const value = activeRename ? activeRename.value() : null;
  if (activeRename) {
    activeRename.detach();
  }
  render(state, options);
  if (groupId && state.layout.groups.some((group) => group.id === groupId)) {
    enterRename(groupId, value);
  }
}

function enterRename(groupId, initialValue = null) {
  const group = state.layout.groups.find((item) => item.id === groupId);
  const section = findGroupSection(groupId);
  if (!group || !section) {
    return;
  }
  const title = section.querySelector(".app-group-title");
  if (!title) {
    return;
  }

  const input = document.createElement("input");
  input.className = "app-group-name-input";
  input.type = "text";
  input.maxLength = MAX_GROUP_NAME_LEN;
  input.value = initialValue === null ? group.name : initialValue;
  input.setAttribute("aria-label", "Group name");

  let done = false;
  let cancelled = false;

  const finish = (commit, focusRename = false) => {
    if (done) {
      return;
    }
    done = true;
    renaming = null;

    if (!commit) {
      cancelled = true;
      restoreGroupTitle(section, group.name, focusRename);
      return;
    }

    const value = input.value.trim();
    const message = groupNameError(state.layout.groups, value, groupId);
    if (message) {
      cancelled = true;
      restoreGroupTitle(section, group.name, focusRename);
      setStatus(message, "error");
      return;
    }

    if (value === group.name) {
      restoreGroupTitle(section, group.name, focusRename);
      return;
    }

    state.layout = renameGroup(state.layout, groupId, value);
    restoreGroupTitle(section, value, focusRename);
    persist();
    setStatus(`Group renamed to '${value}'.`);
  };

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      finish(true, true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      finish(false, true);
    }
  });
  input.addEventListener("blur", () => {
    if (!cancelled) {
      finish(true);
    }
  });

  title.replaceWith(input);
  renaming = {
    groupId,
    value: () => input.value,
    cancel: () => finish(false, true),
    detach: () => {
      done = true;
      cancelled = true;
      renaming = null;
    },
  };
  input.focus();
  if (initialValue === null) {
    input.select();
  } else {
    input.setSelectionRange(input.value.length, input.value.length);
  }
}

function removeGroup(groupId) {
  const index = state.layout.groups.findIndex((group) => group.id === groupId);
  if (index === -1) {
    return;
  }
  const group = state.layout.groups[index];
  const count = group.apps.length;
  state.layout = deleteGroup(state.layout, groupId);
  render(state);

  const next = state.layout.groups[index];
  const previous = state.layout.groups[index - 1];
  if (next) {
    focusGroupFirstCard(next.id);
  } else if (previous) {
    focusGroupFirstCard(previous.id);
  } else {
    const card = sectionsRoot ? sectionsRoot.querySelector(`.${CARD_CLASS}`) : null;
    if (card) {
      card.focus();
    }
  }

  persist();
  setStatus(
    count > 0
      ? `Group '${group.name}' deleted — ${appCountText(count)} moved to Ungrouped.`
      : `Group '${group.name}' deleted.`
  );
}

function createGroup(options = {}) {
  if (state.layout.groups.length >= MAX_GROUPS) {
    setStatus(`You can have up to ${MAX_GROUPS} groups.`, "error");
    return null;
  }
  const id = mintGroupId();
  const name = lowestFreeGroupName(state.layout.groups);
  const moving = options.moveSlugs || [];
  let next = addGroup(state.layout, id, name);
  if (moving.length > 0) {
    next = moveSelection(next, moving, id, 0);
  }
  state.layout = next;
  render(state, { focusGroupId: id });
  persist();
  if (moving.length > 0) {
    setStatus(`Group '${name}' created — ${appCountText(moving.length)} moved.`);
  } else {
    setStatus(`Group '${name}' created.`);
  }
  enterRename(id);
  return id;
}

function moveGroupBy(groupId, delta) {
  const group = state.layout.groups.find((item) => item.id === groupId);
  if (!group) {
    return;
  }
  const next = moveGroup(state.layout, groupId, delta);
  if (equals(next, state.layout)) {
    return;
  }
  state.layout = next;
  render(state);
  focusGroupFirstCard(groupId);
  persist();
  setStatus(`Group '${group.name}' moved ${delta < 0 ? "up" : "down"}.`);
}

function moveTargetsTo(slugs, destinationId) {
  const destinationGroup =
    destinationId === null
      ? null
      : state.layout.groups.find((group) => group.id === destinationId);
  if (destinationId !== null && !destinationGroup) {
    return false;
  }
  const destination = destinationGroup
    ? destinationGroup.apps
    : state.layout.ungrouped;
  const destinationName = destinationGroup ? destinationGroup.name : "Ungrouped";
  const next = moveSelection(
    state.layout,
    slugs,
    destinationId,
    destination.length
  );
  if (equals(next, state.layout)) {
    return false;
  }
  state.layout = next;
  render(state, { focusSlug: slugs[0] });
  persist();
  if (destinationId === null) {
    setStatus(
      slugs.length === 1
        ? "Moved to Ungrouped."
        : `Moved ${slugs.length} apps to Ungrouped.`
    );
  } else if (slugs.length === 1) {
    setStatus(`Moved to '${destinationName}'.`);
  } else {
    setStatus(`Moved ${slugs.length} apps to '${destinationName}'.`);
  }
  return true;
}

function selectTarget(target) {
  for (const slug of target.slugs) {
    state.selection.add(slug);
  }
  state.anchor = target.slug;
  paintSelection();
  if (target.card) {
    target.card.focus();
  }
  setStatus(
    `${appName(target.slug)} selected, ${state.selection.size} selected`
  );
}

function deselectTarget(target) {
  for (const slug of target.slugs) {
    state.selection.delete(slug);
  }
  if (state.selection.size === 0) {
    state.anchor = null;
  }
  paintSelection();
  if (target.card) {
    target.card.focus();
  }
  setStatus(
    `${appName(target.slug)} deselected, ${state.selection.size} selected`
  );
}

function handleMenuCommand(command, target, destination) {
  switch (command) {
    case "move": {
      const changed = moveTargetsTo(target.slugs, destination);
      if (!changed && target.card) {
        target.card.focus();
      }
      break;
    }
    case "select":
      selectTarget(target);
      break;
    case "deselect":
      deselectTarget(target);
      break;
    case "new-group":
      createGroup(
        target.kind === "card" ? { moveSlugs: target.slugs } : undefined
      );
      break;
    case "rename":
      enterRename(target.groupId);
      break;
    case "move-up":
      moveGroupBy(target.groupId, -1);
      break;
    case "move-down":
      moveGroupBy(target.groupId, 1);
      break;
    case "manage":
      window.location.assign("/settings/groups");
      break;
    case "delete":
      removeGroup(target.groupId);
      break;
    default:
      break;
  }
}

function dragSlugs(slug) {
  if (state.selection.has(slug) && state.selection.size > 1) {
    return flatten(state.layout).filter((item) => state.selection.has(item));
  }
  return [slug];
}

function handleDrop(slugs, groupId, index) {
  const next = moveSelection(state.layout, slugs, groupId, index);
  if (equals(next, state.layout)) {
    return;
  }
  state.layout = next;
  render(state, { focusSlug: slugs[0] });
  persist();
}

initDnd({ getDragSlugs: dragSlugs, onDrop: handleDrop });

menu = initMenu({
  homeRoot,
  rootMenu: document.getElementById("context-menu"),
  submenu: document.getElementById("context-submenu"),
  getLayout: () => state.layout,
  getSelection: () => state.selection,
  nameForSlug: appName,
  beforeOpen: () => {
    if (renaming) {
      renaming.cancel();
    }
  },
  onCommand: handleMenuCommand,
});

function flashSaved() {
  setStatus(SAVED_MESSAGE);
  clearTimeout(saveFlashTimer);
  saveFlashTimer = setTimeout(() => {
    if (statusNode && statusNode.textContent === SAVED_MESSAGE) {
      setStatus("");
    }
  }, SAVE_FLASH_MS);
}

async function flush() {
  if (inFlight || !pending) {
    return;
  }
  const sent = pending;
  pending = null;
  inFlight = true;

  try {
    const data = await request(
      "PUT",
      LAYOUT_ENDPOINT,
      { layout: sent },
      { keepalive: true }
    );
    const canonical = clone(data.portal.layout);
    state.lastConfirmed = canonical;

    if (!pending && !equals(canonical, state.layout)) {
      if (menu && menu.isOpen()) {
        menu.close({ focus: true });
      }
      const focus = currentFocus();
      state.layout = clone(canonical);
      rerender(focus);
    }

    window.dispatchEvent(
      new CustomEvent("webtools:apps-reordered", {
        detail: { slugs: slugOrder(state.lastConfirmed) },
      })
    );
    flashSaved();
  } catch (error) {
    pending = null;
    if (menu && menu.isOpen()) {
      menu.close({ focus: true });
    }
    const focus = currentFocus();
    state.layout = clone(state.lastConfirmed);
    rerender(focus);
    setStatus(SAVE_ERROR_MESSAGE, "error");
  } finally {
    inFlight = false;
    if (pending) {
      flush();
    }
  }
}

function persist(layoutDoc = state.layout) {
  pending = clone(layoutDoc);
  if (!inFlight) {
    flush();
  }
}

window.addEventListener("pagehide", () => {
  if (!pending) {
    return;
  }
  request(
    "PUT",
    LAYOUT_ENDPOINT,
    { layout: pending },
    { keepalive: true }
  ).catch(() => {});
  pending = null;
});

document.addEventListener("keydown", (event) => {
  if (menu && menu.isOpen()) {
    return;
  }
  if (isTextInput(event.target) || event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  const digit = Number(event.key);
  if (!Number.isInteger(digit) || digit < FIRST_SHORTCUT || digit > LAST_SHORTCUT) {
    return;
  }
  const card = document.querySelector(`.app-card[data-index="${digit}"]`);
  if (card) {
    event.preventDefault();
    window.location.assign(card.getAttribute("href"));
  }
});

async function loadHealth() {
  const node = document.getElementById("health");
  if (!node) {
    return;
  }
  try {
    const response = await fetch("/healthz", { credentials: "same-origin" });
    const payload = await response.json();
    if (!payload.ok) {
      throw new Error("health check failed");
    }
    const data = payload.data;
    node.textContent = `${data.status} · v${data.version} · ${data.apps} apps`;
    node.dataset.state = data.status;
  } catch (error) {
    node.textContent = "unreachable";
    node.dataset.state = "error";
  }
}

loadHealth();
