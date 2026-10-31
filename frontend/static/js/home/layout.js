// Mirrors backend/config.py; keep in sync.
export const MAX_GROUPS = 12;
export const MAX_GROUP_NAME_LEN = 40;

const GROUP_ID_PREFIX = "g-";
const GROUP_ID_BYTES = 6;
const GROUP_NAME_PREFIX = "Group";
const GROUP_NAME_START = 1;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const RESERVED_GROUP_NAMES = new Set(["ungrouped"]);

export function clone(layout) {
  return {
    groups: layout.groups.map((group) => ({
      id: group.id,
      name: group.name,
      apps: [...group.apps],
    })),
    ungrouped: [...layout.ungrouped],
  };
}

export function flatten(layout) {
  const slugs = [];
  for (const group of layout.groups) {
    slugs.push(...group.apps);
  }
  slugs.push(...layout.ungrouped);
  return slugs;
}

export const slugOrder = flatten;

export function equals(a, b) {
  if (a.groups.length !== b.groups.length) {
    return false;
  }
  for (let i = 0; i < a.groups.length; i += 1) {
    const left = a.groups[i];
    const right = b.groups[i];
    if (left.id !== right.id || left.name !== right.name) {
      return false;
    }
    if (left.apps.length !== right.apps.length) {
      return false;
    }
    for (let j = 0; j < left.apps.length; j += 1) {
      if (left.apps[j] !== right.apps[j]) {
        return false;
      }
    }
  }
  if (a.ungrouped.length !== b.ungrouped.length) {
    return false;
  }
  for (let i = 0; i < a.ungrouped.length; i += 1) {
    if (a.ungrouped[i] !== b.ungrouped[i]) {
      return false;
    }
  }
  return true;
}

export function addGroup(layout, id, name) {
  const next = clone(layout);
  next.groups.push({ id, name, apps: [] });
  return next;
}

export function renameGroup(layout, id, name) {
  const next = clone(layout);
  const group = next.groups.find((item) => item.id === id);
  if (group) {
    group.name = name;
  }
  return next;
}

export function deleteGroup(layout, id) {
  const next = clone(layout);
  const index = next.groups.findIndex((group) => group.id === id);
  if (index === -1) {
    return next;
  }
  const [removed] = next.groups.splice(index, 1);
  next.ungrouped.push(...removed.apps);
  return next;
}

export function moveGroup(layout, id, delta) {
  const next = clone(layout);
  const index = next.groups.findIndex((group) => group.id === id);
  if (index === -1 || delta === 0) {
    return next;
  }
  const target = index + delta;
  if (target < 0 || target >= next.groups.length) {
    return next;
  }
  const [group] = next.groups.splice(index, 1);
  next.groups.splice(target, 0, group);
  return next;
}

function arrayFor(layout, groupId) {
  if (groupId === null) {
    return layout.ungrouped;
  }
  const group = layout.groups.find((item) => item.id === groupId);
  return group ? group.apps : null;
}

export function moveSelection(layout, slugs, targetGroupId, targetIndex) {
  const next = clone(layout);
  const selected = new Set(slugs);
  const known = new Set(flatten(layout));
  const moving = slugs.filter(
    (slug, index) => known.has(slug) && slugs.indexOf(slug) === index
  );

  if (moving.length === 0) {
    return next;
  }

  const target = arrayFor(next, targetGroupId);
  if (!target) {
    return next;
  }

  const targetPosition = Math.max(0, Math.min(targetIndex, target.length));
  const before = target
    .slice(0, targetPosition)
    .filter((slug) => !selected.has(slug)).length;

  for (const group of next.groups) {
    group.apps = group.apps.filter((slug) => !selected.has(slug));
  }
  next.ungrouped = next.ungrouped.filter((slug) => !selected.has(slug));

  const destination = arrayFor(next, targetGroupId);
  if (!destination) {
    return next;
  }
  destination.splice(before, 0, ...moving);
  return next;
}

function shiftRuns(apps, selected, delta) {
  const next = [...apps];
  if (delta === 0) {
    return next;
  }

  if (delta < 0) {
    let index = 0;
    while (index < next.length) {
      if (!selected.has(next[index])) {
        index += 1;
        continue;
      }
      const start = index;
      while (index < next.length && selected.has(next[index])) {
        index += 1;
      }
      if (start > 0 && !selected.has(next[start - 1])) {
        const previous = next[start - 1];
        for (let slot = start - 1; slot < index - 1; slot += 1) {
          next[slot] = next[slot + 1];
        }
        next[index - 1] = previous;
      }
    }
    return next;
  }

  let index = next.length - 1;
  while (index >= 0) {
    if (!selected.has(next[index])) {
      index -= 1;
      continue;
    }
    const end = index;
    while (index >= 0 && selected.has(next[index])) {
      index -= 1;
    }
    const start = index + 1;
    if (end + 1 < next.length && !selected.has(next[end + 1])) {
      const following = next[end + 1];
      for (let slot = end + 1; slot > start; slot -= 1) {
        next[slot] = next[slot - 1];
      }
      next[start] = following;
    }
  }
  return next;
}

export function moveWithin(layout, slugs, delta) {
  const selected = new Set(slugs);
  const next = clone(layout);
  for (const group of next.groups) {
    group.apps = shiftRuns(group.apps, selected, delta);
  }
  next.ungrouped = shiftRuns(next.ungrouped, selected, delta);
  return next;
}

export function moveToAdjacent(layout, slugs, direction) {
  const selected = new Set(slugs);
  const next = clone(layout);
  const sections = [...next.groups.map((group) => group.apps), next.ungrouped];
  if (sections.length < 2) {
    return next;
  }

  const order = [];
  if (direction > 0) {
    for (let i = sections.length - 1; i >= 0; i -= 1) {
      order.push(i);
    }
  } else {
    for (let i = 0; i < sections.length; i += 1) {
      order.push(i);
    }
  }

  for (const index of order) {
    const destination = sections[index + direction];
    if (!destination) {
      continue;
    }
    const source = sections[index];
    const moving = source.filter((slug) => selected.has(slug));
    if (moving.length === 0) {
      continue;
    }
    const remaining = source.filter((slug) => !selected.has(slug));
    source.splice(0, source.length, ...remaining);
    destination.push(...moving);
  }

  return next;
}

export function mintGroupId() {
  const bytes = new Uint8Array(GROUP_ID_BYTES);
  window.crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
  return `${GROUP_ID_PREFIX}${hex}`;
}

export function lowestFreeGroupName(groups) {
  const used = new Set(groups.map((group) => group.name.trim().toLowerCase()));
  let number = GROUP_NAME_START;
  while (used.has(`${GROUP_NAME_PREFIX} ${number}`.toLowerCase())) {
    number += 1;
  }
  return `${GROUP_NAME_PREFIX} ${number}`;
}

export function groupNameError(groups, name, exceptGroupId = null) {
  if (typeof name !== "string") {
    return "Give the group a name.";
  }
  const trimmed = name.trim();
  if (!trimmed) {
    return "Give the group a name.";
  }
  if (trimmed.length > MAX_GROUP_NAME_LEN) {
    return `Use ${MAX_GROUP_NAME_LEN} characters or fewer.`;
  }
  if (CONTROL_CHARS.test(trimmed)) {
    return "Use plain text only.";
  }
  const key = trimmed.toLowerCase();
  if (RESERVED_GROUP_NAMES.has(key)) {
    return "'Ungrouped' is reserved for the default section.";
  }
  if (
    groups.some(
      (group) =>
        group.id !== exceptGroupId && group.name.trim().toLowerCase() === key
    )
  ) {
    return `Another group is already named '${trimmed}'.`;
  }
  return null;
}
