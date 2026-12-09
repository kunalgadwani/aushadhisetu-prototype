const receptionistForm = document.getElementById("receptionistForm");
const receptionistPanel = document.getElementById("receptionistPanel");
const receptionistList = document.getElementById("receptionistList");
const receptionistHeading = document.getElementById("receptionistFormHeading");
const receptionistSubmit = document.getElementById("saveReceptionist");
const receptionistPassword = receptionistForm.elements.password;
let editingReceptionistId = null;
let currentReceptionists = [];

document.getElementById("showReceptionistForm").addEventListener("click", () => openReceptionistForm());
document.getElementById("closeReceptionistForm").addEventListener("click", closeReceptionistForm);
receptionistForm.addEventListener("submit", saveReceptionist);
receptionistList.addEventListener("click", async event => {
  const editButton = event.target.closest("[data-edit-receptionist]");
  const deleteButton = event.target.closest("[data-delete-receptionist]");
  if (editButton) {
    const receptionist = currentReceptionists.find(item => item.id === editButton.dataset.editReceptionist);
    if (receptionist) openReceptionistForm(receptionist);
  }
  if (deleteButton) await deleteReceptionist(deleteButton.dataset.deleteReceptionist);
});

if (requireLogin()) loadReceptionists();

function openReceptionistForm(receptionist = null) {
  receptionistForm.reset();
  editingReceptionistId = receptionist ? receptionist.id : null;
  receptionistHeading.textContent = receptionist ? "Edit receptionist" : "Add receptionist";
  receptionistSubmit.textContent = receptionist ? "Save changes" : "Add receptionist";
  receptionistPassword.required = !receptionist;
  receptionistPassword.placeholder = receptionist ? "Leave blank to keep current password" : "";
  receptionistForm.elements.receptionistId.value = receptionist?.receptionistId || "";
  receptionistForm.elements.name.value = receptionist?.name || "";
  receptionistForm.elements.age.value = receptionist?.age ?? "";
  receptionistForm.elements.gender.value = receptionist?.gender || "";
  receptionistForm.elements.education.value = receptionist?.education || "";
  receptionistForm.elements.username.value = receptionist?.username || "";
  receptionistPanel.classList.remove("hidden");
  receptionistPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function closeReceptionistForm() {
  receptionistPanel.classList.add("hidden");
  editingReceptionistId = null;
  receptionistForm.reset();
  receptionistPassword.required = true;
  receptionistPassword.placeholder = "";
}

async function loadReceptionists() {
  try {
    currentReceptionists = await api("/auth/receptionists");
    if (!currentReceptionists.length) {
      receptionistList.innerHTML = '<p class="empty">No receptionists added yet.</p>';
      return;
    }
    receptionistList.innerHTML = currentReceptionists.map(receptionist => `
      <div class="person-row">
        <div class="person-main">
          <div class="avatar">${escapeHTML(receptionist.name.charAt(0).toUpperCase())}</div>
          <div><strong>${escapeHTML(receptionist.name)}</strong><small>ID: ${escapeHTML(receptionist.receptionistId || "Not assigned")} · ${escapeHTML(receptionist.username)} · ${receptionist.age} years · ${escapeHTML(receptionist.gender)}</small></div>
        </div>
        <span class="person-meta">${escapeHTML(receptionist.education || "Education not provided")}</span>
        <div class="person-actions">
          <button class="btn secondary small" type="button" data-edit-receptionist="${escapeHTML(receptionist.id)}">Edit</button>
          <button class="btn danger small" type="button" data-delete-receptionist="${escapeHTML(receptionist.id)}">Delete</button>
        </div>
      </div>
    `).join("");
  } catch (error) {
    receptionistList.innerHTML = '<p class="muted">Could not load receptionists.</p>';
    showAlert("receptionistAlert", error.message);
  }
}

async function saveReceptionist(event) {
  event.preventDefault();
  receptionistSubmit.disabled = true;
  try {
    const values = Object.fromEntries(new FormData(receptionistForm));
    values.age = Number(values.age);
    const isEditing = Boolean(editingReceptionistId);
    await api(isEditing ? `/auth/receptionists/${encodeURIComponent(editingReceptionistId)}` : "/auth/receptionists", {
      method: isEditing ? "PUT" : "POST",
      body: JSON.stringify(values)
    });
    closeReceptionistForm();
    showAlert("receptionistAlert", isEditing ? "Receptionist updated successfully." : "Receptionist added successfully.", "success");
    await loadReceptionists();
  } catch (error) {
    showAlert("receptionistAlert", error.message);
  } finally {
    receptionistSubmit.disabled = false;
  }
}

async function deleteReceptionist(id) {
  const receptionist = currentReceptionists.find(item => item.id === id);
  if (!receptionist) return;
  if (!window.confirm(`Delete ${receptionist.name}? This will permanently remove their receptionist account.`)) return;
  try {
    await api(`/auth/receptionists/${encodeURIComponent(id)}`, { method: "DELETE" });
    showAlert("receptionistAlert", "Receptionist deleted successfully.", "success");
    await loadReceptionists();
  } catch (error) {
    showAlert("receptionistAlert", error.message);
  }
}