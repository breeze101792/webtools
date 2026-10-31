import { request } from "../../api.js";

const info = document.getElementById("info");
const status = document.getElementById("status");
const refresh = document.getElementById("refresh-button");

const BYTE_UNITS = ["B", "KB", "MB", "GB", "TB", "PB"];
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 60 * SECONDS_PER_MINUTE;
const SECONDS_PER_DAY = 24 * SECONDS_PER_HOUR;

function formatBytes(bytes) {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(unit === 0 ? 0 : 1)} ${BYTE_UNITS[unit]}`;
}

function formatUptime(seconds) {
  if (seconds === null) {
    return "unavailable";
  }
  const days = Math.floor(seconds / SECONDS_PER_DAY);
  const hours = Math.floor((seconds % SECONDS_PER_DAY) / SECONDS_PER_HOUR);
  const minutes = Math.floor((seconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
  return `${days}d ${hours}h ${minutes}m`;
}

function addRow(label, value) {
  const term = document.createElement("dt");
  term.textContent = label;
  const detail = document.createElement("dd");
  detail.textContent = value === null || value === undefined ? "unavailable" : String(value);
  info.appendChild(term);
  info.appendChild(detail);
}

function render(data) {
  info.replaceChildren();
  addRow("Hostname", data.hostname);
  addRow("Platform", data.platform);
  addRow("Kernel", data.kernel);
  addRow("Python", data.python);
  addRow("CPU cores", data.cpu_count);
  addRow("Uptime", formatUptime(data.uptime_seconds));
  addRow("Load (1m)", data.load_1m);
  addRow("Disk total", formatBytes(data.disk.total));
  addRow("Disk used", formatBytes(data.disk.used));
  addRow("Disk free", formatBytes(data.disk.free));
}

async function load() {
  refresh.disabled = true;
  status.textContent = "";
  try {
    const data = await request("GET", "/apps/host-info/api/info");
    render(data);
  } catch (error) {
    status.textContent = error.message;
    status.dataset.tone = "error";
  } finally {
    refresh.disabled = false;
  }
}

refresh.addEventListener("click", load);

document.getElementById("logout-button").addEventListener("click", async () => {
  await request("POST", "/api/auth/logout").catch(() => {});
  window.location.assign("/login");
});

load();
