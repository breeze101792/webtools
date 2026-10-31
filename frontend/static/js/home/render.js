const SECTIONS_ID = "app-sections";
const ICON_SIZE = 20;
const LAST_SHORTCUT = 9;
const UNGROUPED_NAME = "Ungrouped";

function readCard(card) {
  const nameNode = card.querySelector(".app-name");
  const descriptionNode = card.querySelector(".app-desc");
  const iconNode = card.querySelector(".app-icon");
  return {
    slug: card.dataset.slug,
    href: card.getAttribute("href") || "",
    name: nameNode ? nameNode.textContent : card.dataset.slug,
    description: descriptionNode ? descriptionNode.textContent : "",
    iconSrc: iconNode ? iconNode.getAttribute("src") || "" : "",
  };
}

export function hydrate() {
  const root = document.getElementById(SECTIONS_ID);
  const layout = { groups: [], ungrouped: [] };
  const catalog = new Map();
  if (!root) {
    return { layout, catalog };
  }

  for (const section of root.querySelectorAll(".app-group")) {
    const slugs = [];
    for (const card of section.querySelectorAll(".app-card")) {
      const slug = card.dataset.slug;
      if (!slug) {
        continue;
      }
      slugs.push(slug);
      if (!catalog.has(slug)) {
        catalog.set(slug, readCard(card));
      }
    }
    if (section.hasAttribute("data-group-id")) {
      const title = section.querySelector(".app-group-title");
      layout.groups.push({
        id: section.dataset.groupId,
        name: title ? title.textContent : section.dataset.groupId,
        apps: slugs,
      });
    } else {
      layout.ungrouped.push(...slugs);
    }
  }

  return { layout, catalog };
}

function buildCard(entry, index, selected) {
  const item = document.createElement("li");
  const card = document.createElement("a");
  card.className = "app-card";
  card.href = entry.href;
  card.dataset.slug = entry.slug;
  card.dataset.index = String(index);
  card.draggable = true;
  if (selected) {
    card.classList.add("selected");
  }

  const head = document.createElement("span");
  head.className = "app-card-head";

  const icon = document.createElement("img");
  icon.className = "app-icon";
  icon.src = entry.iconSrc;
  icon.alt = "";
  icon.width = ICON_SIZE;
  icon.height = ICON_SIZE;

  const name = document.createElement("span");
  name.className = "app-name";
  name.textContent = entry.name;

  head.append(icon, name);

  if (index <= LAST_SHORTCUT) {
    const key = document.createElement("kbd");
    key.className = "app-kbd";
    key.textContent = String(index);
    head.append(key);
  }

  const description = document.createElement("span");
  description.className = "app-desc";
  description.textContent = entry.description;

  card.append(head, description);
  item.append(card);
  return item;
}

function buildHead(name, count) {
  const head = document.createElement("div");
  head.className = "app-group-head";

  const title = document.createElement("h3");
  title.className = "app-group-title";
  title.textContent = name;

  const counter = document.createElement("span");
  counter.className = "app-group-count muted";
  counter.textContent = String(count);

  head.append(title, counter);
  return head;
}

function buildGrid(slugs, catalog, startIndex, selection) {
  const grid = document.createElement("ul");
  grid.className = "app-grid";
  let index = startIndex;
  for (const slug of slugs) {
    const entry = catalog.get(slug);
    if (!entry) {
      continue;
    }
    index += 1;
    grid.append(buildCard(entry, index, selection.has(slug)));
  }
  return { grid, index };
}

function buildGroup(group, catalog, startIndex, selection) {
  const section = document.createElement("section");
  section.className = "app-group";
  section.dataset.groupId = group.id;

  const head = buildHead(group.name, group.apps.length);
  const built = buildGrid(group.apps, catalog, startIndex, selection);
  section.append(head, built.grid);

  return { section, index: built.index };
}

function buildUngrouped(slugs, catalog, startIndex, selection, hasGroups) {
  const section = document.createElement("section");
  section.className = hasGroups
    ? "app-group app-group-ungrouped"
    : "app-group app-group-ungrouped app-group-flat";
  section.setAttribute("data-ungrouped", "");

  if (hasGroups) {
    section.append(buildHead(UNGROUPED_NAME, slugs.length));
  }

  const built = buildGrid(slugs, catalog, startIndex, selection);
  section.append(built.grid);
  return { section, index: built.index };
}

function findCard(root, slug) {
  for (const card of root.querySelectorAll(".app-card")) {
    if (card.dataset.slug === slug) {
      return card;
    }
  }
  return null;
}

export function render(state, options = {}) {
  const root = document.getElementById(SECTIONS_ID);
  if (!root) {
    return;
  }

  const active = document.activeElement;
  let focusSlug = options.focusSlug || null;
  let focusGroupId = options.focusGroupId || null;

  if (!focusSlug && !focusGroupId && active && active.closest) {
    const card = active.closest(".app-card");
    if (card) {
      focusSlug = card.dataset.slug;
    }
  }

  const nodes = [];
  let index = 0;
  for (const group of state.layout.groups) {
    const built = buildGroup(group, state.catalog, index, state.selection);
    index = built.index;
    nodes.push(built.section);
  }

  const hasGroups = state.layout.groups.length > 0;
  const ungrouped = buildUngrouped(
    state.layout.ungrouped,
    state.catalog,
    index,
    state.selection,
    hasGroups
  );
  nodes.push(ungrouped.section);

  root.replaceChildren(...nodes);

  if (focusSlug) {
    const card = findCard(root, focusSlug);
    if (card) {
      card.focus();
      return;
    }
  }

  if (focusGroupId) {
    const section = findSection(root, focusGroupId);
    if (section) {
      const card = section.querySelector(".app-card");
      if (card) {
        card.focus();
        return;
      }
      const head = section.querySelector(".app-group-head");
      if (head) {
        head.tabIndex = -1;
        head.focus();
      }
    }
  }
}
