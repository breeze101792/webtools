import { request } from "../api.js";

const ENDPOINT = "/api/settings/portal";
const BRAND_SELECTOR = "[data-brand]";
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const TITLE_PREFIX = "Settings — ";
const STATE_COPY = {
  dirty: "Unsaved changes",
  saving: "Saving…",
  saved: "Title saved.",
  error: "Not saved.",
};
const VALIDATION = {
  empty: "Enter a title.",
  tooLong: (limit) => `Use ${limit} characters or fewer.`,
  control: "Use plain text only.",
};

export function initTitle({ onBusyChange = () => {} } = {}) {
  const form = document.getElementById("portal-form");
  const input = document.getElementById("portal-title");
  const save = document.getElementById("portal-save");
  const stateLine = document.getElementById("portal-state");
  const errorLine = document.getElementById("portal-error");

  if (!form || !input || !save || !stateLine || !errorLine) {
    return { isBusy: () => false, setLocked: () => {} };
  }

  const maxLength = Number(input.maxLength);
  let savedTitle = input.value;
  let saving = false;
  let locked = false;

  function setState(name, text) {
    if (name) {
      stateLine.dataset.state = name;
    } else {
      delete stateLine.dataset.state;
    }
    stateLine.textContent = text;
  }

  function refreshButton() {
    save.disabled = saving || locked || input.value === savedTitle;
  }

  function clearError() {
    errorLine.hidden = true;
    errorLine.textContent = "";
    input.removeAttribute("aria-invalid");
  }

  function showError(message) {
    errorLine.textContent = message;
    errorLine.hidden = false;
    input.setAttribute("aria-invalid", "true");
    setState("error", STATE_COPY.error);
  }

  function notify() {
    onBusyChange();
  }

  function refreshDirty() {
    if (input.value === savedTitle) {
      setState(null, "");
    } else {
      setState("dirty", STATE_COPY.dirty);
    }
    refreshButton();
  }

  function applyCanonicalTitle(title, submitted) {
    savedTitle = title;
    document.querySelectorAll(BRAND_SELECTOR).forEach((node) => {
      node.textContent = title;
    });
    document.title = `${TITLE_PREFIX}${title}`;
    if (input.value.trim() === submitted) {
      input.value = title;
      setState("saved", STATE_COPY.saved);
    } else {
      setState("dirty", STATE_COPY.dirty);
    }
  }

  function validate(value) {
    if (!value) {
      return VALIDATION.empty;
    }
    if (value.length > maxLength) {
      return VALIDATION.tooLong(maxLength);
    }
    if (CONTROL_CHARS.test(value)) {
      return VALIDATION.control;
    }
    return null;
  }

  input.addEventListener("input", () => {
    clearError();
    refreshDirty();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (saving || locked) {
      return;
    }

    const value = input.value.trim();
    const message = validate(value);
    if (message) {
      showError(message);
      refreshButton();
      input.focus();
      return;
    }

    clearError();
    saving = true;
    save.setAttribute("aria-busy", "true");
    setState("saving", STATE_COPY.saving);
    refreshButton();
    notify();

    try {
      const data = await request("PUT", ENDPOINT, { title: value });
      applyCanonicalTitle(data.portal.title, value);
    } catch (error) {
      if (error.status === 401) {
        setState(null, "");
      } else {
        showError(error.message);
      }
    } finally {
      saving = false;
      save.removeAttribute("aria-busy");
      refreshButton();
      notify();
    }
  });

  function setLocked(value) {
    locked = value;
    refreshButton();
  }

  refreshButton();

  return {
    isBusy: () => saving,
    setLocked,
  };
}
