import { request } from "./api.js";
import { setStatus } from "./shell.js";

const exportButton = document.getElementById("export-button");
const importInput = document.getElementById("import-input");
const EXPORT_FILENAME = "webtools-settings.json";

exportButton.addEventListener("click", async () => {
  exportButton.disabled = true;
  try {
    const data = await request("GET", "/api/settings/export");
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
    setStatus(error.message, "error");
  } finally {
    exportButton.disabled = false;
  }
});

importInput.addEventListener("change", async () => {
  const file = importInput.files[0];
  if (!file) {
    return;
  }
  try {
    const document = JSON.parse(await file.text());
    await request("POST", "/api/settings/import", { settings: document });
    setStatus("Settings imported. Reload to see the restored state.");
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    importInput.value = "";
  }
});
