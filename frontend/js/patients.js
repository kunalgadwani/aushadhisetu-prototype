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
  patientForm.elements.dateOfBirth.value = patient.dateOfBirth ? new Date(patient.dateOfBirth).toISOString().slice(0, 10) : "";
  patientForm.elements.gender.value = patient.gender || "";

  patientForm.elements.mobile.value = patient.mobile || "";
  patientForm.elements.address.value = patient.address || "";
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
  const isReceptionist = localStorage.getItem("as_role") === "receptionist";
  const header = patientRows.closest("table")?.querySelector("thead th:last-child");
  if (header) header.textContent = isReceptionist ? "Waiting" : "Actions";
  patientRows.innerHTML = rows.length ? rows.map(p => {
    const actions = isReceptionist
      ? '<button type="button" class="receptionist-action ' + (p.isWaiting ? "delete" : "edit") + '" data-toggle-waiting="' + escapeHTML(p._id) + '" data-waiting="' + String(Boolean(p.isWaiting)) + '"><span>' + (p.isWaiting ? "Remove from waiting" : "Patient waiting") + '</span></button>'
      : '<div class="patient-actions"><a class="receptionist-action view" href="/patient-details.html?id=' + encodeURIComponent(p._id) + '"><span>View</span></a><button type="button" class="receptionist-action edit" data-edit-patient="' + escapeHTML(p._id) + '"><span>Edit</span></button><button type="button" class="receptionist-action delete" data-delete-patient="' + escapeHTML(p._id) + '"><span>Delete</span></button></div>';
    return '<tr><td><strong>' + escapeHTML(p.name) + '</strong></td><td>' + escapeHTML(p.patientNumber) + '</td><td>' + escapeHTML(formatPatientAge(p.age)) + ' / ' + escapeHTML(p.gender || "—") + '</td><td>' + escapeHTML(p.mobile || "—") + '</td><td>' + formatDate(p.createdAt) + '</td><td>' + actions + '</td></tr>';
  }).join("") : '<tr><td colspan="6" class="empty">No matching patients found.</td></tr>';
}
async function handlePatientAction(event) {
  const waitingButton = event.target.closest("[data-toggle-waiting]");
  if (waitingButton) {
    const nextWaiting = waitingButton.dataset.waiting !== "true";
    waitingButton.disabled = true;
    try {
      await api("/patients/" + encodeURIComponent(waitingButton.dataset.toggleWaiting) + "/waiting", {
        method: "PATCH",
        body: JSON.stringify({ isWaiting: nextWaiting })
      });
      const patient = allPatients.find(item => item._id === waitingButton.dataset.toggleWaiting);
      if (patient) patient.isWaiting = nextWaiting;
      renderPatients();
      showAlert("alert", nextWaiting ? "Patient added to the doctor's waiting list." : "Patient removed from the waiting list.", "success");
    } catch (error) {
      showAlert("alert", error.message);
      waitingButton.disabled = false;
    }
    return;
  }
  if (localStorage.getItem("as_role") === "receptionist") return;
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
    if (values.dateOfBirth) {
      const [year, month, day] = values.dateOfBirth.split("-");
      values.dateOfBirth = `${day}/${month}/${year}`;
    }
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
