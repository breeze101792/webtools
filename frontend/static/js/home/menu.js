import { MAX_GROUPS, flatten } from "./layout.js";

const MARGIN = 8;
const ANCHOR_GAP = 6;
const SUBMENU_OFFSET = 4;
const SVG_NS = "http://www.w3.org/2000/svg";
const CARD_SELECTOR = ".app-card";
const GROUP_SELECTOR = ".app-group";
const ITEM_SELECTOR = "[role='menuitem']";
const DISABLED = "true";

let target = null;
let open = false;
let submenuTarget = null;
let submenuTrigger = null;
let currentTrigger = null;

function isTextInput(node) {
  return (
    node instanceof HTMLElement &&
    (node.tagName === "INPUT" ||
      node.tagName === "TEXTAREA" ||
      node.isContentEditable)
  );
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

function svgChevron() {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 12 12");
  svg.setAttribute("width", "12");
  svg.setAttribute("height", "12");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.classList.add("menu-chevron");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", "M4 2l4 4-4 4");
  svg.append(path);
  return svg;
}

function makeItem(label, options = {}) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "menu-item";
  button.setAttribute("role", "menuitem");
  button.tabIndex = -1;
  if (options.action) {
    button.dataset.action = options.action;
  }
  if (options.destination !== undefined) {
    button.dataset.destination = options.destination === null ? "" : options.destination;
  }
  if (options.danger) {
    button.classList.add("menu-item-danger");
  }
  if (options.disabled) {
    button.setAttribute("aria-disabled", DISABLED);
  }
  if (options.haspopup) {
    button.setAttribute("aria-haspopup", "menu");
    button.setAttribute("aria-expanded", "false");
  }

  const text = document.createElement("span");
  text.className = "menu-item-label";
  text.textContent = label;
  button.append(text);

  if (options.meta !== undefined || options.chevron) {
    const meta = document.createElement("span");
    meta.className = "menu-item-meta";
    meta.setAttribute("aria-hidden", "true");
    if (options.chevron) {
      meta.append(svgChevron());
    } else {
      meta.textContent = options.meta;
    }
    button.append(meta);
  }

  return button;
}

function separator() {
  const node = document.createElement("div");
  node.className = "menu-sep";
  node.setAttribute("role", "separator");
  return node;
}

function hint(text) {
  const node = document.createElement("p");
  node.className = "context-hint";
  node.textContent = text;
  return node;
}

function enabledItems(menu) {
  return Array.from(menu.querySelectorAll(ITEM_SELECTOR)).filter(
    (item) => item.getAttribute("aria-disabled") !== DISABLED
  );
}

function focusFirst(menu) {
  const items = enabledItems(menu);
  if (items.length > 0) {
    items[0].focus();
  }
}

function focusLast(menu) {
  const items = enabledItems(menu);
  if (items.length > 0) {
    items[items.length - 1].focus();
  }
}

function moveFocus(menu, delta) {
  const items = enabledItems(menu);
  if (items.length === 0) {
    return;
  }
  const current = items.indexOf(document.activeElement);
  let index;
  if (current === -1) {
    index = delta > 0 ? 0 : items.length - 1;
  } else {
    index = Math.min(Math.max(current + delta, 0), items.length - 1);
  }
  items[index].focus();
}

function position(menu, placement) {
  const rect = menu.getBoundingClientRect();
  const width = rect.width;
  const height = rect.height;
  const right = window.innerWidth;
  const bottom = window.innerHeight;
  let x;
  let y;

  if (placement && placement.point) {
    x = placement.point.x;
    y = placement.point.y;
    if (x + width + MARGIN > right) {
      x = placement.point.x - width;
    }
    if (y + height + MARGIN > bottom) {
      y = placement.point.y - height;
    }
  } else if (placement && placement.rect) {
    const anchor = placement.rect;
    x = placement.alignRight ? anchor.right - width : anchor.left;
    y = anchor.bottom + ANCHOR_GAP;
    if (y + height + MARGIN > bottom) {
      y = anchor.top - height - ANCHOR_GAP;
    }
    if (x + width + MARGIN > right) {
      x = right - width - MARGIN;
    }
  } else {
    x = MARGIN;
    y = MARGIN;
  }

  x = clamp(x, MARGIN, right - width - MARGIN);
  y = clamp(y, MARGIN, bottom - height - MARGIN);
  menu.style.left = `${x}px`;
  menu.style.top = `${y}px`;
}

function positionSubmenu(trigger, menu) {
  const rootRect = menuRoot.getBoundingClientRect();
  const triggerRect = trigger.getBoundingClientRect();
  const rect = menu.getBoundingClientRect();
  const width = rect.width;
  const height = rect.height;
  let x = rootRect.right - SUBMENU_OFFSET;
  let y = triggerRect.top - SUBMENU_OFFSET;

  if (x + width + MARGIN > window.innerWidth) {
    x = rootRect.left - width + SUBMENU_OFFSET;
  }
  x = clamp(x, MARGIN, window.innerWidth - width - MARGIN);
  y = clamp(y, MARGIN, window.innerHeight - height - MARGIN);
  menu.style.left = `${x}px`;
  menu.style.top = `${y}px`;
}

let menuRoot = null;
let menuSubmenu = null;
let home = null;
let handlers = {};


function closeSubmenu(options = {}) {
  if (!submenuTarget) {
    return;
  }
  const trigger = submenuTrigger;
  submenuTarget = null;
  submenuTrigger = null;
  if (menuSubmenu) {
    menuSubmenu.hidden = true;
  }
  if (trigger) {
    trigger.setAttribute("aria-expanded", "false");
    if (options.focus && trigger.isConnected) {
      trigger.focus();
    }
  }
}

function close(options = {}) {
  if (!open && menuRoot && menuRoot.hidden) {
    return;
  }
  closeSubmenu();
  if (menuRoot) {
    menuRoot.hidden = true;
  }
  if (menuSubmenu) {
    menuSubmenu.hidden = true;
  }
  const trigger = target ? target.focusTrigger : null;
  open = false;
  target = null;
  currentTrigger = null;
  if (options.focus !== false && trigger && trigger.isConnected) {
    trigger.focus();
  }
}

function displaySlugs(layout) {
  return flatten(layout);
}

function cardTarget(card) {
  const layout = handlers.getLayout();
  const selection = handlers.getSelection();
  const slug = card.dataset.slug;
  const inSelection = selection.has(slug);
  const slugs =
    inSelection && selection.size > 0
      ? displaySlugs(layout).filter((item) => selection.has(item))
      : [slug];
  const name = handlers.nameForSlug(slug);
  return {
    kind: "card",
    card,
    slug,
    slugs,
    inSelection,
    focusTrigger: card,
    ariaLabel:
      slugs.length === 1 ? `Actions for ${name}` : `Actions for ${slugs.length} apps`,
  };
}

function groupTarget(section) {
  const layout = handlers.getLayout();
  const id = section.dataset.groupId;
  const index = layout.groups.findIndex((group) => group.id === id);
  if (index === -1) {
    return null;
  }
  const group = layout.groups[index];
  const firstCard = section.querySelector(CARD_SELECTOR);
  const head = section.querySelector(".app-group-head");
  if (!firstCard && head) {
    head.tabIndex = -1;
  }
  return {
    kind: "group",
    groupId: id,
    name: group.name,
    index,
    focusTrigger: firstCard || head,
    ariaLabel: `Actions for group ${group.name}`,
  };
}

function pageTarget() {
  const anchor = document.getElementById("app-sections");
  if (anchor) {
    anchor.tabIndex = -1;
  }
  return { kind: "page", focusTrigger: anchor, ariaLabel: "Home actions" };
}

function buildCardMenu(current) {
  const layout = handlers.getLayout();
  const nodes = [];
  const count = current.slugs.length;
  nodes.push(
    makeItem(count === 1 ? "Move to group" : `Move ${count} apps to group`, {
      action: "move-submenu",
      haspopup: true,
      chevron: true,
    })
  );
  nodes.push(
    makeItem("New group…", {
      action: "new-group",
      disabled: layout.groups.length >= MAX_GROUPS,
    })
  );
  nodes.push(separator());
  nodes.push(
    makeItem(
      current.inSelection
        ? count === 1
          ? "Deselect"
          : `Deselect ${count} apps`
        : "Select",
      { action: current.inSelection ? "deselect" : "select" }
    )
  );
  return nodes;
}

function buildGroupMenu(current) {
  const layout = handlers.getLayout();
  const nodes = [];
  nodes.push(makeItem("Rename group", { action: "rename" }));
  nodes.push(
    makeItem("Move up", {
      action: "move-up",
      disabled: current.index <= 0,
    })
  );
  nodes.push(
    makeItem("Move down", {
      action: "move-down",
      disabled: current.index >= layout.groups.length - 1,
    })
  );
  nodes.push(separator());
  nodes.push(
    makeItem("New group…", {
      action: "new-group",
      disabled: layout.groups.length >= MAX_GROUPS,
    })
  );
  nodes.push(makeItem("Manage groups", { action: "manage" }));
  nodes.push(separator());
  nodes.push(
    makeItem("Delete group", { action: "delete", danger: true })
  );
  if (layout.groups.length >= MAX_GROUPS) {
    nodes.push(hint(`Group limit reached (${MAX_GROUPS}).`));
  }
  return nodes;
}

function buildPageMenu() {
  const layout = handlers.getLayout();
  const nodes = [];
  nodes.push(
    makeItem("New group…", {
      action: "new-group",
      disabled: layout.groups.length >= MAX_GROUPS,
    })
  );
  nodes.push(makeItem("Manage groups", { action: "manage" }));
  if (layout.groups.length >= MAX_GROUPS) {
    nodes.push(hint(`Group limit reached (${MAX_GROUPS}).`));
  }
  return nodes;
}

function buildRoot(current) {
  if (!menuRoot) {
    return;
  }
  let nodes;
  if (current.kind === "card") {
    nodes = buildCardMenu(current);
  } else if (current.kind === "group") {
    nodes = buildGroupMenu(current);
  } else {
    nodes = buildPageMenu();
  }
  menuRoot.replaceChildren(...nodes);
  menuRoot.setAttribute("aria-label", current.ariaLabel);
}

function buildSubmenu(current) {
  if (!menuSubmenu) {
    return;
  }
  const layout = handlers.getLayout();
  const nodes = [];
  for (const group of layout.groups) {
    nodes.push(
      makeItem(group.name, {
        action: "move",
        destination: group.id,
        meta: String(group.apps.length),
      })
    );
  }
  nodes.push(
    makeItem("Ungrouped", {
      action: "move",
      destination: null,
      meta: String(layout.ungrouped.length),
    })
  );
  const count = current.slugs.length;
  menuSubmenu.setAttribute(
    "aria-label",
    count === 1 ? "Move to group" : `Move ${count} apps to group`
  );
  menuSubmenu.replaceChildren(...nodes);
}

function openSubmenu(trigger, options = {}) {
  if (!target || target.kind !== "card") {
    return;
  }
  if (submenuTarget && submenuTrigger !== trigger) {
    closeSubmenu();
  }
  submenuTarget = target;
  submenuTrigger = trigger;
  trigger.setAttribute("aria-expanded", "true");
  buildSubmenu(target);
  menuSubmenu.hidden = false;
  menuSubmenu.style.visibility = "hidden";
  menuSubmenu.scrollTop = 0;
  positionSubmenu(trigger, menuSubmenu);
  menuSubmenu.style.visibility = "";
  if (options.focus) {
    focusFirst(menuSubmenu);
  }
}

function openMenu(current, placement) {
  if (open) {
    close({ focus: false });
  }
  if (handlers.beforeOpen) {
    handlers.beforeOpen();
  }
  target = current;

  if (current.kind === "group" || current.kind === "page") {
    currentTrigger = current.focusTrigger || null;
  } else {
    currentTrigger = current.card || null;
  }

  buildRoot(current);
  menuRoot.hidden = false;
  menuRoot.style.visibility = "hidden";
  menuRoot.scrollTop = 0;
  position(menuRoot, placement);
  menuRoot.style.visibility = "";
  open = true;
  focusFirst(menuRoot);
}

function activate(item) {
  const action = item.dataset.action;
  if (!action) {
    return;
  }
  if (action === "move-submenu") {
    openSubmenu(item, { focus: true });
    return;
  }
  const current = target;
  const destination = item.dataset.destination;
  close({ focus: false });
  if (!current || !handlers.onCommand) {
    return;
  }
  if (action === "move") {
    handlers.onCommand("move", current, destination === "" ? null : destination);
  } else {
    handlers.onCommand(action, current);
  }
}

function handleMenuClick(event) {
  const item = event.target.closest(ITEM_SELECTOR);
  if (!item) {
    return;
  }
  if (item.getAttribute("aria-disabled") === DISABLED) {
    event.preventDefault();
    return;
  }
  event.preventDefault();
  activate(item);
}

function handleKeydown(event) {
  if (!open) {
    if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
      handleContextKey(event);
    }
    return;
  }

  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    close({ focus: false });
    return;
  }

  const inSubmenu =
    menuSubmenu && document.activeElement && menuSubmenu.contains(document.activeElement);
  const menu = inSubmenu ? menuSubmenu : menuRoot;

  if (event.key === "Escape") {
    event.preventDefault();
    if (inSubmenu) {
      closeSubmenu({ focus: true });
    } else {
      close({ focus: true });
    }
    return;
  }

  if (event.key === "Tab") {
    close({ focus: true });
    return;
  }

  if (event.key === "ArrowDown") {
    event.preventDefault();
    moveFocus(menu, 1);
    return;
  }
  if (event.key === "ArrowUp") {
    event.preventDefault();
    moveFocus(menu, -1);
    return;
  }
  if (event.key === "Home") {
    event.preventDefault();
    focusFirst(menu);
    return;
  }
  if (event.key === "End") {
    event.preventDefault();
    focusLast(menu);
    return;
  }
  if (event.key === "ArrowRight") {
    if (!inSubmenu) {
      const item = document.activeElement;
      if (item && item.dataset && item.dataset.action === "move-submenu") {
        event.preventDefault();
        openSubmenu(item, { focus: true });
      }
    }
    return;
  }
  if (event.key === "ArrowLeft") {
    if (inSubmenu) {
      event.preventDefault();
      closeSubmenu({ focus: true });
    }
    return;
  }
  if (event.key === "Enter" || event.key === " ") {
    const item = document.activeElement;
    if (item && item.getAttribute("role") === "menuitem") {
      event.preventDefault();
      if (item.getAttribute("aria-disabled") !== DISABLED) {
        activate(item);
      }
    }
  }
}

function handleContextKey(event) {
  if (!home || isTextInput(event.target)) {
    return;
  }
  const active = document.activeElement;
  if (active && active !== document.body && !home.contains(active)) {
    return;
  }
  event.preventDefault();

  if (active && active !== document.body) {
    const card = active.closest(CARD_SELECTOR);
    if (card) {
      const current = cardTarget(card);
      if (current) {
        openMenu(current, { rect: card.getBoundingClientRect() });
      }
      return;
    }
    const groupHead = active.closest(".app-group-head");
    if (groupHead) {
      const section = groupHead.closest(GROUP_SELECTOR);
      const current = section ? groupTarget(section) : null;
      if (current) {
        openMenu(current, { rect: groupHead.getBoundingClientRect() });
      }
      return;
    }
    openMenu(pageTarget(), { rect: active.getBoundingClientRect() });
    return;
  }

  const rect = home.getBoundingClientRect();
  openMenu(pageTarget(), {
    point: { x: rect.left + MARGIN, y: rect.top + MARGIN },
  });
}

function handleContextMenu(event) {
  if (!home || isTextInput(event.target)) {
    return;
  }
  event.preventDefault();
  if (document.body.classList.contains("dragging")) {
    return;
  }

  const card = event.target.closest(CARD_SELECTOR);
  if (card) {
    const current = cardTarget(card);
    if (current) {
      openMenu(current, { point: { x: event.clientX, y: event.clientY } });
    }
    return;
  }

  const head = event.target.closest(".app-group-head");
  if (head) {
    const section = head.closest(GROUP_SELECTOR);
    if (section && section.dataset.groupId) {
      const current = groupTarget(section);
      if (current) {
        openMenu(current, { point: { x: event.clientX, y: event.clientY } });
      }
      return;
    }
  }

  openMenu(pageTarget(), { point: { x: event.clientX, y: event.clientY } });
}


function handlePointerDown(event) {
  if (!open) {
    return;
  }
  if (menuRoot.contains(event.target) || menuSubmenu.contains(event.target)) {
    return;
  }
  if (currentTrigger && currentTrigger.contains(event.target)) {
    return;
  }
  close({ focus: true });
}

function handleScroll(event) {
  if (!open) {
    return;
  }
  if (menuRoot.contains(event.target) || menuSubmenu.contains(event.target)) {
    return;
  }
  close({ focus: false });
}

function handleHover(event) {
  const item = event.target.closest(ITEM_SELECTOR);
  if (!item) {
    return;
  }
  if (item.getAttribute("aria-disabled") !== DISABLED) {
    item.focus({ preventScroll: true });
  }
  if (menuRoot.contains(item)) {
    if (item.dataset.action === "move-submenu") {
      if (!submenuTarget || submenuTrigger !== item) {
        openSubmenu(item);
      }
    } else if (submenuTarget) {
      closeSubmenu();
    }
  }
}

export function initMenu(options) {
  home = options.homeRoot;
  menuRoot = options.rootMenu;
  menuSubmenu = options.submenu;
  handlers = options;

  if (!home || !menuRoot || !menuSubmenu) {
    return { isOpen: () => false, close: () => {} };
  }

  home.addEventListener("contextmenu", handleContextMenu);
  menuRoot.addEventListener("click", handleMenuClick);
  menuSubmenu.addEventListener("click", handleMenuClick);
  menuRoot.addEventListener("mouseover", handleHover);
  menuSubmenu.addEventListener("mouseover", handleHover);
  document.addEventListener("keydown", handleKeydown);
  document.addEventListener("pointerdown", handlePointerDown, true);
  window.addEventListener("scroll", handleScroll, true);
  window.addEventListener("resize", () => {
    if (open) {
      close({ focus: false });
    }
  });

  return {
    isOpen: () => open,
    close: (options = {}) => close(options),
  };
}
