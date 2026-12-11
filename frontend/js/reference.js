const catalogues = {
  medicines: { title: "Medicines", file: "medicines" },
  diseases: { title: "Diseases", file: "diseases" },
  symptoms: { title: "Symptoms", file: "symptoms" },
  tests: { title: "Tests", file: "tests" }
};
const catalogueLanguages = ["english", "hindi", "marathi", "sanskrit"];
const languageCatalogues = ["diseases", "symptoms"];
const dataset = new URLSearchParams(location.search).get("dataset");
const catalogue = catalogues[dataset];
const catalogRows = document.getElementById("catalogRows");
const catalogCategories = document.getElementById("catalogCategories");
let entries = [];
let columns = [];
let activeSubcategory = "english";
let englishDiseaseNames = new Map();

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
    if (catalogue.file === "medicines") {
      const clinicMedicines = await api("/medicines");
      if (!Array.isArray(clinicMedicines)) throw new Error("Clinic medicines are not in a valid list format.");
      data.push(...clinicMedicines.map(({ name, category }) => ({ name, category })));
    }
    if (catalogue.file === "symptoms") {
      entries = data.map(entry => ({
        ...entry,
        sub_category: entry.sub_category || "sanskrit"
      }));
    } else if (catalogue.file === "medicines") {
      entries = data.map(({ name, category }) => ({ name, category }));
    } else {
      entries = data;
    }
    if (catalogue.file === "diseases") {
      englishDiseaseNames = new Map(
        entries
          .filter(entry => entry.sub_category === "english")
          .map(entry => [entry.index, entry.name])
      );
    }
    const usesLanguageTabs = languageCatalogues.includes(catalogue.file);
    const usesMedicineCategoryTabs = catalogue.file === "medicines";
    if (usesLanguageTabs || usesMedicineCategoryTabs) {
      const tabCategories = usesLanguageTabs
        ? catalogueLanguages
        : [...new Set(entries.map(entry => entry.category).filter(Boolean))]
          .sort((left, right) => left.localeCompare(right));
      if (usesLanguageTabs) {
        entries = entries.filter(entry =>
          entry && typeof entry.name === "string" && catalogueLanguages.includes(entry.sub_category)
        );
        const catalogNote = document.getElementById("catalogNote");
        if (catalogue.file === "symptoms") {
          catalogNote.textContent = "Independently curated common symptom terms; this list is not exhaustive. Translations, especially Sanskrit equivalents, should be reviewed locally. Twenty pre-existing non-symptom records are retained in the Sanskrit category as requested.";
        }
        catalogNote.classList.remove("hidden");
      }
      columns = catalogue.file === "diseases" ? ["index", "name"] : catalogue.file === "medicines" ? ["name", "category"] : ["name"];
      document.getElementById("catalogSearch").placeholder = `Search ${catalogue.file}…`;
      activeSubcategory = tabCategories.includes(activeSubcategory)
        ? activeSubcategory
        : tabCategories[0] || "";
      catalogCategories.classList.remove("hidden");
      catalogCategories.setAttribute(
        "aria-label",
        usesMedicineCategoryTabs ? "Medicine category" : `${catalogue.title} language`
      );
      catalogCategories.innerHTML = tabCategories.map(category => {
        const label = usesLanguageTabs
          ? `${category[0].toUpperCase()}${category.slice(1)}`
          : category;
        const escapedCategory = escapeHTML(category);
        return `
          <button type="button" class="catalog-category${category === activeSubcategory ? " active" : ""}"
            role="tab" aria-selected="${category === activeSubcategory}" data-subcategory="${escapedCategory}">
            ${escapeHTML(label)}
          </button>
        `;
      }).join("");
      catalogCategories.addEventListener("click", event => {
        const tab = event.target.closest("[data-subcategory]");
        if (!tab) return;
        activeSubcategory = tab.dataset.subcategory;
        catalogCategories.querySelectorAll(".catalog-category").forEach(button => {
          const isActive = button === tab;
          button.classList.toggle("active", isActive);
          button.setAttribute("aria-selected", String(isActive));
        });
        renderCatalogue();
      });
    } else {
      columns = catalogue.file === "medicines"
        ? ["name", "category"]
        : [...new Set(entries.flatMap(entry => Object.keys(entry)))];
    }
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
  const categoryEntries = languageCatalogues.includes(catalogue.file)
    ? entries.filter(entry => entry.sub_category === activeSubcategory)
    : catalogue.file === "medicines"
      ? entries.filter(entry => entry.category === activeSubcategory)
      : entries;
  const filtered = categoryEntries.filter(entry => columns
    .map(key => displayValue(entry[key]))
    .join(" ")
    .concat(catalogue.file === "diseases"
      ? ` ${englishDiseaseNames.get(entry.index) || ""}`
      : "")
    .toLowerCase()
    .includes(query));

  document.getElementById("catalogSubtitle").textContent =
    `${filtered.length} of ${categoryEntries.length} ${catalogue.title.toLowerCase()}${languageCatalogues.includes(catalogue.file) || catalogue.file === "medicines" ? ` · ${activeSubcategory}` : ""}`;
  document.getElementById("catalogHeaders").innerHTML =
    `<tr>${columns.map(column => `<th>${escapeHTML(column === "index" ? "Index" : column === "name" && (languageCatalogues.includes(catalogue.file) || catalogue.file === "medicines") ? (catalogue.file === "diseases" ? "Disease" : catalogue.file === "symptoms" ? "Symptom" : "Medicine") : column.replace(/([A-Z])/g, " $1"))}</th>`).join("")}</tr>`;
  catalogRows.innerHTML = filtered.length
    ? filtered.map(entry => `<tr>${columns.map(column => `<td>${escapeHTML(displayValue(entry[column]))}</td>`).join("")}</tr>`).join("")
    : `<tr><td colspan="${columns.length || 1}" class="empty">No matching ${escapeHTML(catalogue.title.toLowerCase())} found.</td></tr>`;
}
