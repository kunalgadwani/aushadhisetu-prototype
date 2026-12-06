const receptionistForm = document.getElementById("receptionistForm");
const receptionistPanel = document.getElementById("receptionistPanel");
const receptionistList = document.getElementById("receptionistList");

document.getElementById("showReceptionistForm").addEventListener("click", () => {
  receptionistForm.reset();
  receptionistPanel.classList.remove("hidden");
  receptionistPanel.scrollIntoView({ behavior: "smooth", block: "start" });
});
document.getElementById("closeReceptionistForm").addEventListener("click", () => {
  receptionistPanel.classList.add("hidden");
});
receptionistForm.addEventListener("submit", addReceptionist);

if (requireLogin()) loadReceptionists();

async function loadReceptionists() {
  try {
    const receptionists = await api("/auth/receptionists");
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
      </div>
    `).join("");
  } catch (error) {
    receptionistList.innerHTML = '<p class="muted">Could not load receptionists.</p>';
    showAlert("receptionistAlert", error.message);
  }
}

async function addReceptionist(event) {
  event.preventDefault();
  const submitButton = document.getElementById("saveReceptionist");
  submitButton.disabled = true;
  try {
    const values = Object.fromEntries(new FormData(receptionistForm));
    values.age = Number(values.age);
    await api("/auth/receptionists", {
      method: "POST",
      body: JSON.stringify(values)
    });
    receptionistForm.reset();
    receptionistPanel.classList.add("hidden");
    showAlert("receptionistAlert", "Receptionist added successfully.", "success");
    await loadReceptionists();
  } catch (error) {
    showAlert("receptionistAlert", error.message);
  } finally {
    submitButton.disabled = false;
  }
}
