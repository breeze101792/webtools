import { request } from "./api.js";
import { setStatus } from "./shell.js";

const exportButton = document.getElementById("export-button");
const importInput = document.getElementById("import-input");
const portalForm = document.getElementById("portal-form");
const portalTitle = document.getElementById("portal-title");
const portalError = document.getElementById("portal-error");
const portalSubmit = portalForm
  ? portalForm.querySelector('button[type="submit"]')
  : null;
const EXPORT_FILENAME = "webtools-settings.json";

if (portalForm) {
  portalForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    portalError.textContent = "";
    if (portalSubmit) {
      portalSubmit.disabled = true;
    }
    try {
      const data = await request("PUT", "/api/settings/portal", {
        title: portalTitle.value,
      });
      portalTitle.value = data.portal.title;
      document.querySelectorAll("[data-brand]").forEach((node) => {
        node.textContent = data.portal.title;
      });
      document.title = `Settings — ${data.portal.title}`;
      setStatus("Title saved.");
    } catch (error) {
      portalError.textContent = error.message;
    } finally {
      if (portalSubmit) {
        portalSubmit.disabled = false;
      }
    }
  });
}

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
