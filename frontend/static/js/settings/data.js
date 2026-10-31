import { request } from "../api.js";
import { setStatus } from "../shell.js";

const EXPORT_ENDPOINT = "/api/settings/export";
const IMPORT_ENDPOINT = "/api/settings/import";
const EXPORT_FILENAME = "webtools-settings.json";
const IMPORTED_QUERY = "imported";
const IMPORTED_VALUE = "1";
const SETTINGS_PATH = "/settings/general";
const IMPORTED_MESSAGE = "Settings imported.";
const IDLE_POLL_MS = 50;
const IDLE_TIMEOUT_MS = 5000;
const DISABLED_LABEL_CLASS = "is-disabled";

export function initData({ isBusy, setLocked, notifyBusy }) {
  const exportButton = document.getElementById("export-button");
  const importInput = document.getElementById("import-input");
  const importLabel = document.getElementById("import-label");

  if (!exportButton || !importInput || !importLabel) {
    return {
      syncBusy: () => {},
    };
  }

  let exporting = false;
  let importing = false;

  function isDisabled() {
    return exporting || importing || isBusy();
  }

  function syncBusy() {
    const disabled = isDisabled();
    exportButton.disabled = disabled;
    importInput.disabled = disabled;
    importLabel.classList.toggle(DISABLED_LABEL_CLASS, disabled);
  }

  function setImporting(value) {
    importing = value;
    setLocked(value);
    notifyBusy();
    syncBusy();
  }

  function resetInput() {
    importInput.value = "";
  }

  function consumeImportedFlag() {
    const params = new URLSearchParams(window.location.search);
    if (params.get(IMPORTED_QUERY) !== IMPORTED_VALUE) {
      return;
    }
    const cleaned = `${SETTINGS_PATH}${window.location.hash}`;
    setStatus(IMPORTED_MESSAGE);
    window.history.replaceState(null, "", cleaned);
  }

  async function waitForIdle() {
    const deadline = Date.now() + IDLE_TIMEOUT_MS;
    while (isBusy()) {
      if (Date.now() >= deadline) {
        return false;
      }
      await new Promise((resolve) => window.setTimeout(resolve, IDLE_POLL_MS));
    }
    return true;
  }

  exportButton.addEventListener("click", async () => {
    if (isDisabled()) {
      return;
    }
    exporting = true;
    syncBusy();
    setStatus("Exporting…");
    try {
      const data = await request("GET", EXPORT_ENDPOINT);
      const blob = new Blob([JSON.stringify(data.settings, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = EXPORT_FILENAME;
      link.click();
      URL.revokeObjectURL(url);
      setStatus("Settings exported.");
    } catch (error) {
      if (error.status !== 401) {
        setStatus(error.message, "error");
      }
    } finally {
      exporting = false;
      syncBusy();
    }
  });

  importInput.addEventListener("change", async () => {
    const file = importInput.files[0];
    if (!file) {
      return;
    }

    let text;
    try {
      text = await file.text();
    } catch (error) {
      setStatus("Could not read that file.", "error");
      resetInput();
      return;
    }

    let settingsDocument;
    try {
      settingsDocument = JSON.parse(text);
    } catch (error) {
      setStatus("That file is not valid JSON.", "error");
      resetInput();
      return;
    }

    setImporting(true);
    try {
      if (!(await waitForIdle())) {
        setStatus("Wait for the current change to finish.", "error");
        resetInput();
        setImporting(false);
        return;
      }
      setStatus("Importing…");
      await request("POST", IMPORT_ENDPOINT, { settings: settingsDocument });
      window.location.assign(
        `${SETTINGS_PATH}?${IMPORTED_QUERY}=${IMPORTED_VALUE}`
      );
    } catch (error) {
      if (error.status !== 401) {
        setStatus(error.message, "error");
      }
      resetInput();
      setImporting(false);
    }
  });

  consumeImportedFlag();
  syncBusy();

  return {
    syncBusy,
  };
}
