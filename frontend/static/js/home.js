import { request } from "./api.js";

const status = document.getElementById("status");

document.getElementById("logout-button").addEventListener("click", async () => {
  try {
    await request("POST", "/api/auth/logout");
  } catch (error) {
    status.textContent = error.message;
    status.dataset.tone = "error";
    return;
  }
  window.location.assign("/login");
});
