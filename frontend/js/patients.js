let allPatients = [];
let editingPatientId = null;
const addPanel = document.getElementById("addPanel");
const patientForm = document.getElementById("patientForm");
const patientRows = document.getElementById("patientRows");
document.getElementById("showAdd").addEventListener("click", openAddPatient);
document.getElementById("closeAdd").addEventListener("click", closePatientForm);
document.getElementById("searchPatients").addEventListener("input", renderPatients);
patientRows.addEventListener("click", handlePatientAction);
if (requireLogin()) initPatients();

async function initPatients() {
  patientForm.elements.dateOfBirth.addEventListener("input", formatDateOfBirthInput);
  patientForm.elements.gender.addEventListener("change", updateMenstrualHistoryField);
  // Disease history is now recorded from the patient's Past history section.
  if (location.hash === "#add") openAddPatient();
  await loadPatients();
}

function setPatientFormMode(editing) {
  addPanel.querySelector("h3").textContent = editing ? "Edit patient" : "Add a patient";
  addPanel.querySelector(".muted").textContent = editing
    ? "Update this patient's details."
    : "Patient details are saved to your clinic.";
  patientForm.elements.patientNumber.required = editing;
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
  setPatientFormMode(false);
  addPanel.classList.remove("hidden");
}

function openEditPatient(patient) {
  editingPatientId = patient._id;
  patientForm.elements.name.value = patient.name || "";
  patientForm.elements.patientNumber.value = patient.patientNumber || "";
  patientForm.elements.dateOfBirth.value = formatDateOfBirth(patient.dateOfBirth);
  patientForm.elements.gender.value = patient.gender || "";
  patientForm.elements.menstrualObstetricalHistory.value = patient.menstrualObstetricalHistory || "";
  updateMenstrualHistoryField();
  patientForm.elements.mobile.value = patient.mobile || "";
  patientForm.elements.address.value = patient.address || "";
  setPatientFormMode(true);
  addPanel.classList.remove("hidden");
  addPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function closePatientForm() {
  editingPatientId = null;
  patientForm.reset();
  updateMenstrualHistoryField();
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
  patientRows.innerHTML = rows.length ? rows.map(p => `
    <tr><td><strong>${escapeHTML(p.name)}</strong></td><td>${escapeHTML(p.patientNumber)}</td><td>${escapeHTML(formatPatientAge(p.age))} / ${escapeHTML(p.gender || "—")}</td><td>${escapeHTML(p.mobile || "—")}</td><td>${formatDate(p.createdAt)}</td><td><div class="patient-actions"><a class="receptionist-action view" href="/patient-details.html?id=${encodeURIComponent(p._id)}" aria-label="View ${escapeHTML(p.name)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg><span>View</span></a><button type="button" class="receptionist-action edit" data-edit-patient="${escapeHTML(p._id)}" aria-label="Edit ${escapeHTML(p.name)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg><span>Edit</span></button><button type="button" class="receptionist-action delete" data-delete-patient="${escapeHTML(p._id)}" aria-label="Delete ${escapeHTML(p.name)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg><span>Delete</span></button></div></td></tr>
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
    const wasEditing = Boolean(editingPatientId);
    const path = wasEditing ? `/patients/${encodeURIComponent(editingPatientId)}` : "/patients";
    await api(path, { method: wasEditing ? "PUT" : "POST", body: JSON.stringify(values) });
    form.reset();
    updateMenstrualHistoryField();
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
