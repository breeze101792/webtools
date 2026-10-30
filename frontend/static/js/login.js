import { request } from "./api.js";

const form = document.getElementById("login-form");
const errorEl = document.getElementById("form-error");
const password = document.getElementById("password");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorEl.textContent = "";
  const data = new FormData(form);
  try {
    await request("POST", "/api/auth/login", {
      username: String(data.get("username") || ""),
      password: String(data.get("password") || ""),
    });
    window.location.assign("/");
  } catch (error) {
    errorEl.textContent = error.message;
    password.focus();
    password.select();
  }
});
