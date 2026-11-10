import { request } from "../../api.js";

const BASE = "/apps/html-render";

// Same-field settings writes race: an older full-array PUT can resolve after a
// newer one and resurrect a deleted folder. Chaining orders them by mutation.
// Linking with reject as well as fulfil keeps a failed write from poisoning the
// queue; each caller still sees its own failure through the returned promise.
let settingsQueue = Promise.resolve();

function saveSettings(patch) {
  const write = () => request("PUT", `${BASE}/api/settings`, patch);
  const result = settingsQueue.then(write, write);
  settingsQueue = result.then(() => {}, () => {});
  return result;
}

export function toolUrl(token, rel) {
  const path = rel.split("/").map(encodeURIComponent).join("/");
  return `${BASE}/tool/${encodeURIComponent(token)}/${path}`;
}

export const client = {
  roots: () => request("GET", `${BASE}/api/roots`),
  folder: (path) => request("GET", `${BASE}/api/folder?path=${encodeURIComponent(path)}`),
  settings: () => request("GET", `${BASE}/api/settings`),
  saveSettings,
};
