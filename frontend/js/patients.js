let allPatients = [];
let editingPatientId = null;
const diseasePickerLanguages = ["english", "hindi", "marathi", "sanskrit"];
let diseaseCatalogue = [];
let englishDiseaseNames = new Map();
const diseasePickers = [];
const addPanel = document.getElementById("addPanel");
const patientForm = document.getElementById("patientForm");
const patientRows = document.getElementById("patientRows");
const showAddButton = document.getElementById("showAdd");
if (showAddButton) showAddButton.addEventListener("click", openAddPatient);
document.getElementById("closeAdd").addEventListener("click", closePatientForm);
document.getElementById("searchPatients").addEventListener("input", renderPatients);
patientRows.addEventListener("click", handlePatientAction);
if (requireLogin()) initPatients();

async function initPatients() {
  if (localStorage.getItem("as_role") === "receptionist") {
    if (showAddButton) showAddButton.hidden = false;
    // Keep visibility controlled by the .hidden class so openAddPatient() can reveal the form.
    document.getElementById("patientSubtitle").textContent = "Basic patient details in your clinic";
    const hiddenFields = ["patientNumber", "address", "pastHistoryDisease", "pastHistory", "familyHistoryDisease", "familyHistory", "menstrualObstetricalHistory", "notes"];
    hiddenFields.forEach(name => {
      const field = patientForm.elements[name];
      const wrapper = field?.closest(".history-entry-field") || field?.closest("#menstrualHistoryField") || field?.closest("label");
      if (wrapper) wrapper.hidden = true;
    });
    patientForm.elements.age.closest("label").hidden = false;
    const headers = document.querySelectorAll(".table-wrap thead th");
    if (headers[1]) headers[1].textContent = "Date of birth";
    if (headers[4]) headers[4].hidden = true;
    patientForm.elements.patientNumber.required = false;
  }
  patientForm.elements.dateOfBirth.addEventListener("input", formatDateOfBirthInput);
  patientForm.elements.gender.addEventListener("change", updateMenstrualHistoryField);
  try {
    if (localStorage.getItem("as_role") !== "receptionist") await loadDiseaseCatalogue();
  } catch (error) {
    showAlert("alert", error.message);
    document.querySelectorAll(".disease-picker-toggle").forEach(button => {
      button.disabled = true;
    });
  }
  if (location.hash === "#add") openAddPatient();
  await loadPatients();
}

async function loadDiseaseCatalogue() {
  const response = await fetch("/data/diseases.json");
  if (!response.ok) throw new Error("Could not load disease options for patient history.");
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error("Disease options are not in a valid list format.");
  diseaseCatalogue = data.filter(entry =>
    entry &&
    typeof entry.name === "string" &&
    Number.isInteger(entry.index) &&
    entry.index >= 1 &&
    entry.index <= 60 &&
    diseasePickerLanguages.includes(entry.sub_category)
  );
  if (diseaseCatalogue.length !== 240) throw new Error("Disease options must include 60 indexed diseases in each language.");
  for (const language of diseasePickerLanguages) {
    const languageEntries = diseaseCatalogue.filter(entry => entry.sub_category === language);
    if (languageEntries.length !== 60 || new Set(languageEntries.map(entry => entry.index)).size !== 60) {
      throw new Error(`${language} disease options must have unique indexes from 1 to 60.`);
    }
  }
  englishDiseaseNames = new Map(
    diseaseCatalogue
      .filter(entry => entry.sub_category === "english")
      .map(entry => [entry.index, entry.name])
  );
  initializeDiseasePickers();
}

function initializeDiseasePickers() {
  document.querySelectorAll("[data-disease-picker]").forEach(picker => {
    const fieldName = picker.dataset.diseasePicker;
    const control = {
      fieldName,
      field: patientForm.elements[fieldName],
      toggle: picker.querySelector(".disease-picker-toggle"),
      panel: picker.querySelector(".disease-picker-panel"),
      search: picker.querySelector(".disease-picker-search"),
      languageTabs: picker.querySelector(".disease-picker-languages"),
      options: picker.querySelector(".disease-picker-options"),
      activeLanguage: "english"
    };
    if (!control.field || !control.toggle || !control.panel || !control.search ||
        !control.languageTabs || !control.options) {
      throw new Error(`The ${fieldName} disease selector is incomplete.`);
    }
    control.search.placeholder = "Search English disease names…";

    control.languageTabs.innerHTML = diseasePickerLanguages.map(language => `
      <button type="button" class="catalog-category${language === control.activeLanguage ? " active" : ""}"
        role="tab" aria-selected="${language === control.activeLanguage}" data-language="${language}">
        ${language[0].toUpperCase()}${language.slice(1)}
      </button>
    `).join("");
    control.languageTabs.addEventListener("click", event => {
      const tab = event.target.closest("[data-language]");
      if (!tab) return;
      control.activeLanguage = tab.dataset.language;
      const languageLabel = control.activeLanguage[0].toUpperCase() + control.activeLanguage.slice(1);
      control.search.placeholder = control.activeLanguage === "english"
        ? "Search English disease names…"
        : `Search English or ${languageLabel} disease names…`;
      control.languageTabs.querySelectorAll("[data-language]").forEach(button => {
        const isActive = button === tab;
        button.classList.toggle("active", isActive);
        button.setAttribute("aria-selected", String(isActive));
      });
      renderDiseaseOptions(control);
    });
    control.search.addEventListener("input", () => renderDiseaseOptions(control));
    control.toggle.addEventListener("click", () => {
      const shouldOpen = control.panel.classList.contains("hidden");
      closeDiseasePickers();
      control.panel.classList.toggle("hidden", !shouldOpen);
      control.toggle.setAttribute("aria-expanded", String(shouldOpen));
      if (shouldOpen) {
        renderDiseaseOptions(control);
        control.search.focus();
      }
    });
    control.options.addEventListener("click", event => {
      const option = event.target.closest("[data-disease]");
      if (!option) return;
      control.field.value = option.dataset.disease;
      control.toggle.textContent = option.dataset.disease
        ? `#${option.dataset.index} · ${option.dataset.disease}`
        : "Select disease";
      control.search.value = "";
      control.panel.classList.add("hidden");
      control.toggle.setAttribute("aria-expanded", "false");
    });

    diseasePickers.push({ picker, ...control });
    renderDiseaseOptions(control);
  });
  document.addEventListener("click", event => {
    diseasePickers.forEach(control => {
      if (!control.picker.contains(event.target)) {
        control.panel.classList.add("hidden");
        control.toggle.setAttribute("aria-expanded", "false");
      }
    });
  });
}

function renderDiseaseOptions(control) {
  const query = control.search.value.trim().toLocaleLowerCase();
  const matchingDiseases = diseaseCatalogue.filter(entry =>
    entry.sub_category === control.activeLanguage &&
    (
      entry.name.toLocaleLowerCase().includes(query) ||
      englishDiseaseNames.get(entry.index).toLocaleLowerCase().includes(query) ||
      String(entry.index) === query
    )
  );
  control.options.replaceChildren();
  if (control.field.value) {
    const clearOption = document.createElement("button");
    clearOption.type = "button";
    clearOption.className = "disease-picker-option";
    clearOption.setAttribute("role", "option");
    clearOption.dataset.disease = "";
    clearOption.textContent = "Clear selection";
    control.options.appendChild(clearOption);
  }
  if (!matchingDiseases.length) {
    const empty = document.createElement("p");
    empty.className = "disease-picker-empty";
    empty.textContent = "No matching diseases.";
    control.options.appendChild(empty);
    return;
  }
  matchingDiseases.forEach(entry => {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "disease-picker-option";
    option.setAttribute("role", "option");
    option.dataset.disease = entry.name;
    option.dataset.index = entry.index;
    option.textContent = `#${entry.index} · ${entry.name}`;
    control.options.appendChild(option);
  });
}

function closeDiseasePickers() {
  diseasePickers.forEach(control => {
    control.panel.classList.add("hidden");
    control.toggle.setAttribute("aria-expanded", "false");
  });
}

function setDiseasePickerValue(fieldName, value) {
  const control = diseasePickers.find(picker => picker.fieldName === fieldName);
  if (!control) return;
  control.field.value = value || "";
  const entry = diseaseCatalogue.find(item => item.name === value);
  control.toggle.textContent = entry ? `#${entry.index} · ${value}` : value || "Select disease";
}

function resetDiseasePickers() {
  diseasePickers.forEach(control => {
    control.field.value = "";
    control.toggle.textContent = "Select disease";
    control.search.value = "";
    control.panel.classList.add("hidden");
    control.toggle.setAttribute("aria-expanded", "false");
  });
}

function setPatientFormMode(editing) {
  addPanel.querySelector("h3").textContent = editing ? "Edit patient" : "Add a patient";
  addPanel.querySelector(".muted").textContent = editing
    ? "Update this patient's details."
    : "Patient details are saved to your clinic.";
  patientForm.elements.patientNumber.required = editing && localStorage.getItem("as_role") !== "receptionist";
  document.getElementById("patientIdHint").textContent = editing
    ? "Patient ID must be unique in your clinic."
    : "Leave blank to assign an ID automatically.";
  patientForm.querySelector('button[type="submit"]').textContent = editing ? "Update patient" : "Save patient";
}

function formatDateOfBirthInput(event) {
  const input = event.currentTarget;
  const digits = input.value.replace(/\D/g, "").slice(0, 8);
  let formatted = digits;
  if (digits.length >= 2) {
    formatted = `${digits.slice(0, 2)}/`;
  }
  if (digits.length >= 3) {
    formatted += `${digits.slice(2, 4)}`;
  }
  if (digits.length >= 4) {
    formatted += "/";
  }
  if (digits.length > 4) {
    formatted += digits.slice(4);
  }
  input.value = formatted;
}

function openAddPatient() {
  editingPatientId = null;
  patientForm.reset();
  updateMenstrualHistoryField();
  resetDiseasePickers();
  setPatientFormMode(false);
  addPanel.classList.remove("hidden");
}

function openEditPatient(patient) {
  editingPatientId = patient._id;
  patientForm.elements.name.value = patient.name || "";
  patientForm.elements.patientNumber.value = patient.patientNumber || "";
  patientForm.elements.dateOfBirth.value = formatDateOfBirth(patient.dateOfBirth);
  patientForm.elements.age.value = patient.age ?? "";
  patientForm.elements.gender.value = patient.gender || "";
  patientForm.elements.menstrualObstetricalHistory.value = patient.menstrualObstetricalHistory || "";
  updateMenstrualHistoryField();
  patientForm.elements.mobile.value = patient.mobile || "";
  patientForm.elements.address.value = patient.address || "";
  setDiseasePickerValue("pastHistoryDisease", patient.pastHistoryDisease);
  patientForm.elements.pastHistory.value = patient.pastHistory || "";
  setDiseasePickerValue("familyHistoryDisease", patient.familyHistoryDisease);
  patientForm.elements.familyHistory.value = patient.familyHistory || "";
  patientForm.elements.notes.value = patient.notes || "";
  setPatientFormMode(true);
  addPanel.classList.remove("hidden");
  addPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function closePatientForm() {
  editingPatientId = null;
  patientForm.reset();
  updateMenstrualHistoryField();
  resetDiseasePickers();
  setPatientFormMode(false);
  addPanel.classList.add("hidden");
}

function updateMenstrualHistoryField() {
  const isFemale = patientForm.elements.gender.value === "Female";
  document.getElementById("menstrualHistoryField").classList.toggle("hidden", !isFemale);
  if (!isFemale) patientForm.elements.menstrualObstetricalHistory.value = "";
}

async function loadPatients() {
  try {
    allPatients = await api("/patients");
    document.getElementById("patientSubtitle").textContent = `${allPatients.length} patient${allPatients.length === 1 ? "" : "s"} registered in your clinic`;
    renderPatients();
  } catch (error) { showAlert("alert", error.message); }
}
function renderPatients() {
  const query = document.getElementById("searchPatients").value.trim().toLowerCase();
  const rows = allPatients.filter(p => [p.name, p.patientNumber, p.mobile].join(" ").toLowerCase().includes(query));
  const receptionist = localStorage.getItem("as_role") === "receptionist";
  patientRows.innerHTML = rows.length ? rows.map(p => receptionist ? `
    <tr><td><strong>${escapeHTML(p.name)}</strong></td><td>${escapeHTML(formatDateOfBirth(p.dateOfBirth) || "—")}</td><td>${escapeHTML(formatPatientAge(p.age))} / ${escapeHTML(p.gender || "—")}</td><td>${escapeHTML(p.mobile || "—")}</td><td hidden>—</td><td><div class="patient-actions"><a class="patient-view-action" href="/patient-details.html?id=${encodeURIComponent(p._id)}" aria-label="View basic details for ${escapeHTML(p.name)}">View</a><button type="button" class="logout" data-edit-patient="${escapeHTML(p._id)}" aria-label="Edit ${escapeHTML(p.name)}">Edit</button></div></td></tr>
  ` : `
    <tr><td><strong>${escapeHTML(p.name)}</strong></td><td>${escapeHTML(p.patientNumber)}</td><td>${escapeHTML(formatPatientAge(p.age))} / ${escapeHTML(p.gender || "—")}</td><td>${escapeHTML(p.mobile || "—")}</td><td>${formatDate(p.createdAt)}</td><td><div class="patient-actions"><a class="patient-view-action" href="/patient-details.html?id=${encodeURIComponent(p._id)}" aria-label="View ${escapeHTML(p.name)}">View</a><button type="button" class="logout" data-edit-patient="${escapeHTML(p._id)}" aria-label="Edit ${escapeHTML(p.name)}">Edit</button><button type="button" class="logout" data-delete-patient="${escapeHTML(p._id)}" aria-label="Delete ${escapeHTML(p.name)}">Delete</button></div></td></tr>
  `).join("") : '<tr><td colspan="6" class="empty">No matching patients found.</td></tr>';
}

async function handlePatientAction(event) {
  const editButton = event.target.closest("[data-edit-patient]");
  if (editButton) {
    const patient = allPatients.find(item => item._id === editButton.dataset.editPatient);
    if (patient) openEditPatient(patient);
    return;
  }

  const deleteButton = event.target.closest("[data-delete-patient]");
  if (!deleteButton || !window.confirm("Delete this patient? Patients with saved visits or bills cannot be deleted.")) return;

  deleteButton.disabled = true;
  try {
    await api(`/patients/${encodeURIComponent(deleteButton.dataset.deletePatient)}`, { method: "DELETE" });
    showAlert("alert", "Patient deleted successfully.", "success");
    await loadPatients();
  } catch (error) {
    showAlert("alert", error.message);
  } finally {
    deleteButton.disabled = false;
  }
}

patientForm.addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget, button = form.querySelector('button[type="submit"]');
  button.disabled = true; button.textContent = "Saving…";
  try {
    const values = Object.fromEntries(new FormData(form));
    if (localStorage.getItem("as_role") === "receptionist") {
      for (const key of Object.keys(values)) if (!["name", "dateOfBirth", "age", "gender", "mobile"].includes(key)) delete values[key];
    }
    const wasEditing = Boolean(editingPatientId);
    const path = wasEditing ? `/patients/${encodeURIComponent(editingPatientId)}` : "/patients";
    await api(path, { method: wasEditing ? "PUT" : "POST", body: JSON.stringify(values) });
    form.reset();
    updateMenstrualHistoryField();
    resetDiseasePickers();
    editingPatientId = null;
    setPatientFormMode(false);
    addPanel.classList.add("hidden");
    showAlert("alert", wasEditing ? "Patient updated successfully." : "Patient added successfully.", "success");
    await loadPatients();
  } catch (error) { showAlert("alert", error.message); }
  finally {
    button.disabled = false;
    button.textContent = editingPatientId ? "Update patient" : "Save patient";
  }
});
