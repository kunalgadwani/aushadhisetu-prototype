if (requireLogin()) initPrescriptions();
const newPanel = document.getElementById("newPanel");
document.getElementById("showNew").addEventListener("click", () => newPanel.classList.remove("hidden"));
document.getElementById("closeNew").addEventListener("click", () => newPanel.classList.add("hidden"));
document.getElementById("addMedicine").addEventListener("click", () => addMedicineRow());
let allMedicines = [];

function addMedicineRow() {
  const row = document.createElement("div");
  row.className = "medicine-row";
  row.innerHTML = `
    <div class="medicine-picker">
      <input name="medicineName" required placeholder="Medicine name" autocomplete="off" aria-label="Medicine name">
      <div class="medicine-dropdown hidden">
        <input class="medicine-search" type="search" placeholder="Search medicines…" aria-label="Search medicines">
        <div class="medicine-options"></div>
      </div>
    </div>
    <input name="dosage" placeholder="Dosage"><input name="duration" placeholder="Duration"><input name="instructions" placeholder="Instructions"><button type="button" class="remove-med" aria-label="Remove medicine">×</button>`;
  row.querySelector(".remove-med").addEventListener("click", () => row.remove());

  const nameInput = row.querySelector('[name="medicineName"]');
  const dropdown = row.querySelector(".medicine-dropdown");
  const searchInput = row.querySelector(".medicine-search");

  nameInput.addEventListener("click", () => openMedicineDropdown(dropdown, searchInput));
  nameInput.addEventListener("focus", () => openMedicineDropdown(dropdown, searchInput));
  nameInput.addEventListener("input", () => openMedicineDropdown(dropdown, searchInput, nameInput.value));
  searchInput.addEventListener("input", () => renderMedicineOptions(dropdown, searchInput.value, nameInput));

  document.getElementById("medicineRows").appendChild(row);
}

function openMedicineDropdown(dropdown, searchInput, query = "") {
  document.querySelectorAll(".medicine-dropdown").forEach(item => {
    if (item !== dropdown) item.classList.add("hidden");
  });
  dropdown.classList.remove("hidden");
  searchInput.value = query;
  const nameInput = dropdown.parentElement.querySelector('[name="medicineName"]');
  renderMedicineOptions(dropdown, query, nameInput);
  searchInput.focus();
}

function renderMedicineOptions(dropdown, query, nameInput) {
  const normalizedQuery = query.trim().toLowerCase();
  const matches = allMedicines
    .filter(medicine => `${medicine.name || ""} ${medicine.category || ""}`.toLowerCase().includes(normalizedQuery))
    .slice(0, 50);

  const options = dropdown.querySelector(".medicine-options");
  options.innerHTML = matches.length
    ? matches.map(medicine => `
      <button type="button" class="medicine-option" data-medicine-name="${escapeHTML(medicine.name || "")}">
        <strong>${escapeHTML(medicine.name || "Unnamed medicine")}</strong>
        <small>${escapeHTML(medicine.category || "General")}</small>
      </button>
    `).join("")
    : '<p class="medicine-empty">No matching medicines found.</p>';

  options.querySelectorAll(".medicine-option").forEach(option => {
    option.addEventListener("mousedown", event => event.preventDefault());
    option.addEventListener("click", () => {
      nameInput.value = option.dataset.medicineName;
      dropdown.classList.add("hidden");
      nameInput.focus();
    });
  });
}

async function initPrescriptions() {
  try {
    const [patients, prescriptions] = await Promise.all([api("/patients"), api("/prescriptions")]);
    const select = document.getElementById("patientSelect");
    select.innerHTML = '<option value="">Choose a patient</option>' + patients.map(p => `<option value="${p._id}">${escapeHTML(p.name)} — ${escapeHTML(p.patientNumber)}</option>`).join("");
    renderPrescriptions(prescriptions);
    if (location.hash === "#new") newPanel.classList.remove("hidden");
  } catch (error) { showAlert("alert", error.message); }
  try {
    const medicinesResponse = await fetch("/data/medicines.json");
    if (!medicinesResponse.ok) throw new Error("Could not load medicines.");
    allMedicines = await medicinesResponse.json();
  } catch (error) { showAlert("alert", error.message); }
  if (!document.querySelector(".medicine-row")) addMedicineRow();
}
function renderPrescriptions(items) {
  const host = document.getElementById("prescriptionList");
  host.innerHTML = items.length ? items.map(p => `
    <div class="prescription-row"><div><strong>${escapeHTML(p.patient?.name || "Patient")}</strong><small>${formatDate(p.visitDate)} · ${escapeHTML(p.diagnosis || "Visit recorded")}</small><div class="prescription-tags">${(p.medicines || []).map(m => `<span class="tag">${escapeHTML(m.name)}</span>`).join("")}</div></div><span class="person-meta">${(p.medicines || []).length} medicine(s)</span></div>
  `).join("") : '<p class="muted">No prescriptions yet. Create the first visit record.</p>';
}
document.getElementById("prescriptionForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget, button = form.querySelector("button[type=submit]");
  const rows = [...document.querySelectorAll(".medicine-row")];
  const medicines = rows.map(row => {
    return {
      name: row.querySelector('[name="medicineName"]').value,
      dosage: row.querySelector('[name="dosage"]').value,
      duration: row.querySelector('[name="duration"]').value,
      instructions: row.querySelector('[name="instructions"]').value
    };
  }).filter(m => m.name.trim());
  const data = Object.fromEntries(new FormData(form));
  data.medicines = medicines;
  button.disabled = true; button.textContent = "Saving…";
  try {
    await api("/prescriptions", { method: "POST", body: JSON.stringify(data) });
    form.reset(); document.getElementById("medicineRows").innerHTML = ""; addMedicineRow();
    newPanel.classList.add("hidden");
    showAlert("alert", "Prescription saved successfully.", "success");
    renderPrescriptions(await api("/prescriptions"));
  } catch (error) { showAlert("alert", error.message); }
  finally { button.disabled = false; button.textContent = "Save prescription"; }
});

document.addEventListener("mousedown", event => {
  if (!event.target.closest(".medicine-picker")) {
    document.querySelectorAll(".medicine-dropdown").forEach(dropdown => dropdown.classList.add("hidden"));
  }
});
