const receptionistForm = document.getElementById("receptionistForm");
const receptionistPanel = document.getElementById("receptionistPanel");
const receptionistList = document.getElementById("receptionistList");
let receptionistRecords = [];
let editingReceptionistId = null;

document.getElementById("showReceptionistForm").addEventListener("click", () => {
  receptionistForm.reset();
  editingReceptionistId = null;
  setReceptionistFormMode(false);
  receptionistPanel.classList.remove("hidden");
  receptionistPanel.scrollIntoView({ behavior: "smooth", block: "start" });
});
document.getElementById("closeReceptionistForm").addEventListener("click", () => {
  receptionistPanel.classList.add("hidden");
});
receptionistForm.addEventListener("submit", saveReceptionist);
receptionistList.addEventListener("click", handleReceptionistAction);

if (requireLogin()) loadReceptionists();

async function loadReceptionists() {
  try {
    const receptionists = await api("/auth/receptionists");
    receptionistRecords = receptionists;
    if (!receptionists.length) {
      receptionistList.innerHTML = '<p class="empty">No receptionists added yet.</p>';
      return;
    }
    receptionistList.innerHTML = receptionists.map(receptionist => `
      <div class="person-row">
        <div class="person-main">
          <div class="avatar">${escapeHTML(receptionist.name.charAt(0).toUpperCase())}</div>
          <div><strong>${escapeHTML(receptionist.name)}</strong><small>ID: ${escapeHTML(receptionist.receptionistId || "Not assigned")} · ${escapeHTML(receptionist.username)} · ${receptionist.age} years · ${escapeHTML(receptionist.gender)}</small></div>
        </div>
        <span class="person-meta">${escapeHTML(receptionist.education || "Education not provided")}</span>
        <div class="patient-actions"><button type="button" class="logout" data-edit-receptionist="${escapeHTML(receptionist.id)}">Edit</button><button type="button" class="logout" data-delete-receptionist="${escapeHTML(receptionist.id)}">Delete</button></div>
      </div>
    `).join("");
  } catch (error) {
    receptionistList.innerHTML = '<p class="muted">Could not load receptionists.</p>';
    showAlert("receptionistAlert", error.message);
  }
}

function setReceptionistFormMode(editing) {
  receptionistPanel.querySelector("h3").textContent = editing ? "Edit receptionist" : "Add receptionist";
  receptionistPanel.querySelector(".muted").textContent = editing
    ? "Update this receptionist's account details."
    : "Create a receptionist account for your clinic.";
  const password = receptionistForm.elements.password;
  password.required = !editing;
  password.value = "";
  password.placeholder = editing ? "Leave blank to keep current password" : "";
  document.getElementById("receptionistPasswordHint").textContent = editing
    ? "Leave blank to keep the current password, or enter a new one."
    : "At least 8 characters.";
  document.getElementById("saveReceptionist").textContent = editing ? "Save changes" : "Add receptionist";
  receptionistForm.elements.receptionistId.required = editing;
}

function openEditReceptionist(receptionist) {
  editingReceptionistId = receptionist.id;
  for (const field of ["receptionistId", "name", "age", "gender", "education", "username"]) {
    receptionistForm.elements[field].value = receptionist[field] ?? "";
  }
  setReceptionistFormMode(true);
  receptionistPanel.classList.remove("hidden");
  receptionistPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function handleReceptionistAction(event) {
  const editButton = event.target.closest("[data-edit-receptionist]");
  if (editButton) {
    const receptionist = receptionistRecords.find(item => item.id === editButton.dataset.editReceptionist);
    if (receptionist) openEditReceptionist(receptionist);
    return;
  }
  const deleteButton = event.target.closest("[data-delete-receptionist]");
  if (!deleteButton || !window.confirm("Delete this receptionist account? They will no longer be able to log in.")) return;
  deleteButton.disabled = true;
  try {
    await api(`/auth/receptionists/${encodeURIComponent(deleteButton.dataset.deleteReceptionist)}`, { method: "DELETE" });
    showAlert("receptionistAlert", "Receptionist deleted successfully.", "success");
    await loadReceptionists();
  } catch (error) {
    showAlert("receptionistAlert", error.message);
  } finally {
    deleteButton.disabled = false;
  }
}

async function saveReceptionist(event) {
  event.preventDefault();
  const submitButton = document.getElementById("saveReceptionist");
  submitButton.disabled = true;
  try {
    const values = Object.fromEntries(new FormData(receptionistForm));
    values.age = Number(values.age);
    const wasEditing = Boolean(editingReceptionistId);
    if (wasEditing && !values.password) delete values.password;
    await api(wasEditing
      ? `/auth/receptionists/${encodeURIComponent(editingReceptionistId)}`
      : "/auth/receptionists", {
      method: wasEditing ? "PUT" : "POST",
      body: JSON.stringify(values)
    });
    receptionistForm.reset();
    editingReceptionistId = null;
    setReceptionistFormMode(false);
    receptionistPanel.classList.add("hidden");
    showAlert("receptionistAlert", wasEditing ? "Receptionist updated successfully." : "Receptionist added successfully.", "success");
    await loadReceptionists();
  } catch (error) {
    showAlert("receptionistAlert", error.message);
  } finally {
    submitButton.disabled = false;
  }
}
