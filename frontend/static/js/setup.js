import { request } from "./api.js";

const form = document.getElementById("setup-form");
const errorEl = document.getElementById("form-error");
const password = document.getElementById("password");
const confirm = document.getElementById("confirm");
const minLength = Number(form.dataset.minPasswordLength || 8);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorEl.textContent = "";

  const data = new FormData(form);
  const username = String(data.get("username") || "").trim();
  const secret = String(data.get("password") || "");

  if (secret.length < minLength) {
    errorEl.textContent = `Password must be at least ${minLength} characters.`;
    password.focus();
    return;
  }
  if (secret !== String(data.get("confirm") || "")) {
    errorEl.textContent = "Passwords do not match.";
    confirm.focus();
    return;
  }

  try {
    await request("POST", "/api/auth/setup", { username, password: secret });
    window.location.assign("/");
  } catch (error) {
    errorEl.textContent = error.message;
  }
});
