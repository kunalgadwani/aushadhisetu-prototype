const catalogues = {
  medicines: { title: "Medicines", file: "medicines" },
  symptoms: { title: "Symptoms", file: "symptoms" },
  tests: { title: "Tests", file: "tests" }
};
const dataset = new URLSearchParams(location.search).get("dataset");
const catalogue = catalogues[dataset];
const catalogRows = document.getElementById("catalogRows");
let entries = [];
let columns = [];

if (requireLogin()) initCatalogue();

async function initCatalogue() {
  if (!catalogue) {
    showAlert("catalogAlert", "Choose a valid reference catalogue.");
    catalogRows.innerHTML = '<tr><td class="empty">Catalogue not found.</td></tr>';
    return;
  }

  document.title = `${catalogue.title} — AushadhiSetu`;
  document.getElementById("catalogTitle").textContent = catalogue.title;
  document.getElementById("catalogHeading").textContent = catalogue.title;
  try {
    const response = await fetch(`/data/${catalogue.file}.json`);
    if (!response.ok) throw new Error(`Could not load ${catalogue.title.toLowerCase()}.`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error(`The ${catalogue.title.toLowerCase()} data is not a list.`);
    if (catalogue.file === "symptoms") {
      entries = data.filter(entry => !["Degree", "Date", "Address"].includes(entry.name));
    } else if (catalogue.file === "medicines") {
      entries = data.map(({ name, category }) => ({ name, category }));
    } else {
      entries = data;
    }
    columns = catalogue.file === "medicines"
      ? ["name", "category"]
      : [...new Set(entries.flatMap(entry => Object.keys(entry)))];
    document.getElementById("catalogSearch").addEventListener("input", renderCatalogue);
    renderCatalogue();
  } catch (error) {
    showAlert("catalogAlert", error.message);
    catalogRows.innerHTML = '<tr><td class="empty">Unable to load catalogue.</td></tr>';
  }
}

function displayValue(value) {
  if (Array.isArray(value)) return value.join(", ") || "—";
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}

function renderCatalogue() {
  const query = document.getElementById("catalogSearch").value.trim().toLowerCase();
  const filtered = entries.filter(entry => columns
    .map(key => displayValue(entry[key]))
    .join(" ")
    .toLowerCase()
    .includes(query));

  document.getElementById("catalogSubtitle").textContent =
    `${filtered.length} of ${entries.length} ${catalogue.title.toLowerCase()}`;
  document.getElementById("catalogHeaders").innerHTML =
    `<tr>${columns.map(column => `<th>${escapeHTML(column.replace(/([A-Z])/g, " $1"))}</th>`).join("")}</tr>`;
  catalogRows.innerHTML = filtered.length
    ? filtered.map(entry => `<tr>${columns.map(column => `<td>${escapeHTML(displayValue(entry[column]))}</td>`).join("")}</tr>`).join("")
    : `<tr><td colspan="${columns.length || 1}" class="empty">No matching ${escapeHTML(catalogue.title.toLowerCase())} found.</td></tr>`;
}
