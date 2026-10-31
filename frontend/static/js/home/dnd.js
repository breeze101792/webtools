const SECTIONS_ID = "app-sections";
const CUSTOM_MIME = "application/x-webtools-apps";
const TEXT_MIME = "text/plain";
const CARD_SELECTOR = ".app-card";
const GROUP_SELECTOR = ".app-group";
const GRID_SELECTOR = ".app-grid";
const DRAGGING_CLASS = "dragging";
const DRAG_SOURCE_CLASS = "drag-source";
const DROP_BEFORE_CLASS = "drop-before";
const DROP_AFTER_CLASS = "drop-after";
const DROP_HOVER_CLASS = "drop-hover";
const CARD_MARKERS = [DROP_BEFORE_CLASS, DROP_AFTER_CLASS];

let draggedSlugs = [];

function hasPayload(event) {
  const transfer = event.dataTransfer;
  return Boolean(
    transfer && Array.from(transfer.types).includes(CUSTOM_MIME)
  );
}

function cardsFor(root, slugs) {
  const wanted = new Set(slugs);
  return Array.from(root.querySelectorAll(CARD_SELECTOR)).filter((card) =>
    wanted.has(card.dataset.slug)
  );
}

function clearMarkers(root) {
  for (const card of root.querySelectorAll(CARD_SELECTOR)) {
    card.classList.remove(...CARD_MARKERS);
  }
  for (const grid of root.querySelectorAll(GRID_SELECTOR)) {
    grid.classList.remove(DROP_HOVER_CLASS);
  }
}

function markDrop(root, grid, index) {
  clearMarkers(root);
  grid.classList.add(DROP_HOVER_CLASS);

  const cards = Array.from(grid.querySelectorAll(CARD_SELECTOR));
  if (cards.length === 0) {
    return;
  }
  if (index < cards.length) {
    cards[index].classList.add(DROP_BEFORE_CLASS);
  } else {
    cards[cards.length - 1].classList.add(DROP_AFTER_CLASS);
  }
}

function dropIndex(grid, clientX, clientY) {
  const cards = Array.from(grid.querySelectorAll(CARD_SELECTOR));
  if (cards.length === 0) {
    return 0;
  }

  for (let index = 0; index < cards.length; index += 1) {
    const rect = cards[index].getBoundingClientRect();
    const inside =
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom;
    if (inside) {
      return clientX < rect.left + rect.width / 2 ? index : index + 1;
    }
  }

  const first = cards[0].getBoundingClientRect();
  if (clientY < first.top) {
    return 0;
  }
  const last = cards[cards.length - 1].getBoundingClientRect();
  if (clientY > last.bottom) {
    return cards.length;
  }

  let nearest = 0;
  let distance = Infinity;
  cards.forEach((card, index) => {
    const rect = card.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const squared = dx * dx + dy * dy;
    if (squared < distance) {
      distance = squared;
      nearest = index;
    }
  });

  const rect = cards[nearest].getBoundingClientRect();
  return clientX < rect.left + rect.width / 2 ? nearest : nearest + 1;
}

function cleanup(root) {
  document.body.classList.remove(DRAGGING_CLASS);
  for (const card of root.querySelectorAll(`.${DRAG_SOURCE_CLASS}`)) {
    card.classList.remove(DRAG_SOURCE_CLASS);
  }
  clearMarkers(root);
  draggedSlugs = [];
}

export function init({ getDragSlugs, onDrop }) {
  const root = document.getElementById(SECTIONS_ID);
  if (!root) {
    return;
  }

  root.addEventListener("dragstart", (event) => {
    const card = event.target.closest(CARD_SELECTOR);
    if (!card) {
      return;
    }
    const slugs = getDragSlugs(card.dataset.slug);
    if (!slugs || slugs.length === 0) {
      return;
    }

    draggedSlugs = [...slugs];
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData(CUSTOM_MIME, JSON.stringify(draggedSlugs));
    event.dataTransfer.setData(TEXT_MIME, draggedSlugs.join("\n"));

    document.body.classList.add(DRAGGING_CLASS);
    for (const source of cardsFor(root, draggedSlugs)) {
      source.classList.add(DRAG_SOURCE_CLASS);
    }
  });

  root.addEventListener("dragover", (event) => {
    if (!hasPayload(event)) {
      return;
    }
    const section = event.target.closest(GROUP_SELECTOR);
    if (!section) {
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";

    const grid =
      event.target.closest(GRID_SELECTOR) || section.querySelector(GRID_SELECTOR);
    if (!grid) {
      return;
    }
    markDrop(root, grid, dropIndex(grid, event.clientX, event.clientY));
  });

  root.addEventListener("drop", (event) => {
    if (!hasPayload(event)) {
      return;
    }
    const section = event.target.closest(GROUP_SELECTOR);
    if (!section) {
      return;
    }
    event.preventDefault();

    const grid =
      event.target.closest(GRID_SELECTOR) || section.querySelector(GRID_SELECTOR);
    if (!grid || draggedSlugs.length === 0) {
      cleanup(root);
      return;
    }

    const index = dropIndex(grid, event.clientX, event.clientY);
    const groupId = section.hasAttribute("data-group-id")
      ? section.dataset.groupId
      : null;
    const slugs = [...draggedSlugs];

    cleanup(root);
    onDrop(slugs, groupId, index);
  });

  root.addEventListener("dragend", () => {
    cleanup(root);
  });

  window.addEventListener("dragend", () => {
    cleanup(root);
  });
}
