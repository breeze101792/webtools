const listeners = new Set();

export const state = {
  root: null,
  token: null,
  tools: [],
  folders: [],
  tabs: [],
  editing: null,
  truncated: false,
  filter: "",
  sort: "name",
  selected: null,
  toolUrl: null,
  active: 0,
  scanning: false,
  restoring: false,
  notice: null,
  error: null,
};

export function set(patch) {
  Object.assign(state, patch);
  for (const listener of listeners) {
    listener(state);
  }
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
