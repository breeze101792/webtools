import { request } from "../../api.js";

const BASE = "/apps/html-render";

export function toolUrl(token, rel) {
  const path = rel.split("/").map(encodeURIComponent).join("/");
  return `${BASE}/tool/${encodeURIComponent(token)}/${path}`;
}

export const client = {
  roots: () => request("GET", `${BASE}/api/roots`),
  folder: (path) => request("GET", `${BASE}/api/folder?path=${encodeURIComponent(path)}`),
  settings: () => request("GET", `${BASE}/api/settings`),
  saveSettings: (patch) => request("PUT", `${BASE}/api/settings`, patch),
};
