import { request } from "../../api.js";

const note = document.getElementById("note");
const count = document.getElementById("count");
const saveState = document.getElementById("save-state");
const status = document.getElementById("status");
const SAVE_DELAY_MS = 700;

let timer = null;

function updateCount() {
  const text = note.value;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  count.textContent = `${words} words · ${text.length} chars`;
}

function showError(message) {
  status.textContent = message;
  status.dataset.tone = "error";
}

async function save() {
  clearTimeout(timer);
  saveState.textContent = "Saving…";
  status.textContent = "";
  try {
    await request("PUT", "/apps/scratchpad/api/note", { text: note.value });
    saveState.textContent = "Saved";
  } catch (error) {
    saveState.textContent = "";
    showError(error.message);
  }
}

note.addEventListener("input", () => {
  updateCount();
  saveState.textContent = "Unsaved";
  clearTimeout(timer);
  timer = setTimeout(save, SAVE_DELAY_MS);
});

document.getElementById("save-button").addEventListener("click", save);

document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "s") {
    event.preventDefault();
    save();
  }
});

document.getElementById("logout-button").addEventListener("click", async () => {
  await request("POST", "/api/auth/logout").catch(() => {});
  window.location.assign("/login");
});

updateCount();
