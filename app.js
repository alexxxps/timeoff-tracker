const STORAGE_KEY = "timeoff-tracker-entries";
const TYPES = ["PTO", "Sick", "Holiday", "Other"];

let entries = [];

const form = document.getElementById("entry-form");
const entriesBody = document.getElementById("entries-body");
const overallTotalEl = document.getElementById("overall-total");
const typeTotalsEl = document.getElementById("type-totals");
const monthTotalsEl = document.getElementById("month-totals");
const exportBtn = document.getElementById("export-btn");
const importBtn = document.getElementById("import-btn");
const importFileInput = document.getElementById("import-file");

init();

function init() {
  entries = loadEntries();
  render();

  form.addEventListener("submit", handleAddEntry);
  entriesBody.addEventListener("click", handleDeleteEntry);
  exportBtn.addEventListener("click", exportEntries);
  importBtn.addEventListener("click", () => importFileInput.click());
  importFileInput.addEventListener("change", importEntries);
}

function loadEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map(normalizeImportedEntry)
      .filter((entry) => entry !== null)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  } catch {
    return [];
  }
}

function saveEntries() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function handleAddEntry(event) {
  event.preventDefault();

  const formData = new FormData(form);
  const startDate = String(formData.get("startDate") || "").trim();
  const endDateRaw = String(formData.get("endDate") || "").trim();
  const hours = Number(formData.get("hours"));
  const type = String(formData.get("type") || "").trim();
  const notes = String(formData.get("notes") || "").trim();

  if (!startDate) {
    alert("Start date is required.");
    return;
  }

  if (!Number.isFinite(hours) || hours <= 0) {
    alert("Hours must be a number greater than 0.");
    return;
  }

  if (!TYPES.includes(type)) {
    alert("Please select a valid time off type.");
    return;
  }

  if (endDateRaw && endDateRaw < startDate) {
    alert("End date cannot be before start date.");
    return;
  }

  const newEntry = {
    id: makeId(),
    startDate,
    endDate: endDateRaw || null,
    hours,
    type,
    notes,
  };

  entries.push(newEntry);
  entries.sort((a, b) => a.startDate.localeCompare(b.startDate));
  saveEntries();
  render();
  form.reset();
}

function handleDeleteEntry(event) {
  const deleteBtn = event.target.closest(".delete-btn");
  if (!deleteBtn) return;

  const { id } = deleteBtn.dataset;
  entries = entries.filter((entry) => entry.id !== id);
  saveEntries();
  render();
}

function render() {
  renderTable();
  renderSummary();
}

function renderTable() {
  if (entries.length === 0) {
    entriesBody.innerHTML = `
      <tr>
        <td colspan="5" class="empty">No entries yet.</td>
      </tr>
    `;
    return;
  }

  entriesBody.innerHTML = entries
    .map((entry) => {
      const dateText = formatDateRange(entry.startDate, entry.endDate);
      return `
        <tr>
          <td>${escapeHtml(dateText)}</td>
          <td>${formatHours(entry.hours)}</td>
          <td>${escapeHtml(entry.type)}</td>
          <td>${escapeHtml(entry.notes || "—")}</td>
          <td>
            <button class="delete-btn" data-id="${entry.id}" aria-label="Delete entry">Delete</button>
          </td>
        </tr>
      `;
    })
    .join("");
}

function renderSummary() {
  const overall = entries.reduce((sum, entry) => sum + entry.hours, 0);
  overallTotalEl.textContent = formatHours(overall);

  const byType = TYPES.reduce((acc, type) => {
    acc[type] = 0;
    return acc;
  }, {});

  entries.forEach((entry) => {
    byType[entry.type] = (byType[entry.type] || 0) + entry.hours;
  });

  typeTotalsEl.innerHTML = TYPES.map(
    (type) => `<li>${type}: ${formatHours(byType[type] || 0)}</li>`
  ).join("");

  const monthTotals = {};
  entries.forEach((entry) => {
    const monthKey = entry.startDate.slice(0, 7); // YYYY-MM
    monthTotals[monthKey] = (monthTotals[monthKey] || 0) + entry.hours;
  });

  const monthKeys = Object.keys(monthTotals).sort();
  if (monthKeys.length === 0) {
    monthTotalsEl.innerHTML = `<li class="empty">No data yet.</li>`;
    return;
  }

  monthTotalsEl.innerHTML = monthKeys
    .map((monthKey) => {
      const label = formatMonth(monthKey);
      return `<li>${label}: ${formatHours(monthTotals[monthKey])}</li>`;
    })
    .join("");
}

function exportEntries() {
  const json = JSON.stringify(entries, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = `timeoff-entries-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();

  URL.revokeObjectURL(url);
}

function importEntries(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || "[]"));
      if (!Array.isArray(parsed)) {
        alert("Invalid JSON format. Expected an array of entries.");
        return;
      }

      const normalized = parsed
        .map(normalizeImportedEntry)
        .filter((entry) => entry !== null)
        .sort((a, b) => a.startDate.localeCompare(b.startDate));

      if (normalized.length === 0 && parsed.length > 0) {
        alert("No valid entries found in JSON file.");
        return;
      }

      entries = normalized;
      saveEntries();
      render();
      alert("Import complete.");
    } catch {
      alert("Could not parse JSON file.");
    } finally {
      importFileInput.value = "";
    }
  };

  reader.readAsText(file);
}

function normalizeImportedEntry(raw) {
  if (!raw || typeof raw !== "object") return null;

  const startDate = String(raw.startDate || "").trim();
  const endDateRaw = String(raw.endDate || "").trim();
  const type = String(raw.type || "").trim();
  const notes = String(raw.notes || "").trim();
  const hours = Number(raw.hours);

  if (!startDate || !isIsoDate(startDate)) return null;
  if (!Number.isFinite(hours) || hours < 0) return null;
  if (!TYPES.includes(type)) return null;
  if (endDateRaw && (!isIsoDate(endDateRaw) || endDateRaw < startDate)) return null;

  return {
    id: String(raw.id || makeId()),
    startDate,
    endDate: endDateRaw || null,
    hours,
    type,
    notes,
  };
}

function isIsoDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function formatDateRange(startDate, endDate) {
  const start = formatDate(startDate);
  if (!endDate || endDate === startDate) return start;
  return `${start} – ${formatDate(endDate)}`;
}

function formatDate(isoDate) {
  const date = new Date(`${isoDate}T00:00:00`);
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

function formatMonth(yyyyMm) {
  const date = new Date(`${yyyyMm}-01T00:00:00`);
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "long",
  }).format(date);
}

function formatHours(value) {
  return Number(value).toFixed(2).replace(/\.00$/, "");
}

function makeId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}