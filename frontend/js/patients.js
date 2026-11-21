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

function openAddPatient() {
  editingPatientId = null;
  patientForm.reset();
  setPatientFormMode(false);
  addPanel.classList.remove("hidden");
}

function openEditPatient(patient) {
  editingPatientId = patient._id;
  patientForm.elements.name.value = patient.name || "";
  patientForm.elements.patientNumber.value = patient.patientNumber || "";
  patientForm.elements.age.value = patient.age ?? "";
  patientForm.elements.gender.value = patient.gender || "";
  patientForm.elements.mobile.value = patient.mobile || "";
  patientForm.elements.address.value = patient.address || "";
  patientForm.elements.notes.value = patient.notes || "";
  setPatientFormMode(true);
  addPanel.classList.remove("hidden");
  addPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function closePatientForm() {
  editingPatientId = null;
  patientForm.reset();
  setPatientFormMode(false);
  addPanel.classList.add("hidden");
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
    <tr><td><strong>${escapeHTML(p.name)}</strong></td><td>${escapeHTML(p.patientNumber)}</td><td>${p.age ?? "—"} / ${escapeHTML(p.gender || "—")}</td><td>${escapeHTML(p.mobile || "—")}</td><td>${formatDate(p.createdAt)}</td><td><button type="button" class="logout" data-edit-patient="${escapeHTML(p._id)}" aria-label="Edit ${escapeHTML(p.name)}">Edit</button><button type="button" class="logout" data-delete-patient="${escapeHTML(p._id)}" aria-label="Delete ${escapeHTML(p.name)}">Delete</button></td></tr>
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
  if (!deleteButton || !window.confirm("Delete this patient? Patients with saved prescriptions cannot be deleted.")) return;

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
