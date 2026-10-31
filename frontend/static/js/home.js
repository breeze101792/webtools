const FIRST_SHORTCUT = 1;
const LAST_SHORTCUT = 9;

function isTextInput(target) {
  return (
    target instanceof HTMLElement &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.isContentEditable)
  );
}

document.addEventListener("keydown", (event) => {
  if (isTextInput(event.target) || event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  const digit = Number(event.key);
  if (!Number.isInteger(digit) || digit < FIRST_SHORTCUT || digit > LAST_SHORTCUT) {
    return;
  }
  const card = document.querySelector(`.app-card[data-index="${digit}"]`);
  if (card) {
    event.preventDefault();
    window.location.assign(card.getAttribute("href"));
  }
});

async function loadHealth() {
  const node = document.getElementById("health");
  if (!node) {
    return;
  }
  try {
    const response = await fetch("/healthz", { credentials: "same-origin" });
    const payload = await response.json();
    if (!payload.ok) {
      throw new Error("health check failed");
    }
    const data = payload.data;
    node.textContent = `${data.status} · v${data.version} · ${data.apps} apps`;
    node.dataset.state = data.status;
  } catch (error) {
    node.textContent = "unreachable";
    node.dataset.state = "error";
  }
}

loadHealth();
