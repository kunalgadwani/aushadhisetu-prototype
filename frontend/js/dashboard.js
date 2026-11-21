if (requireLogin()) loadDashboard();
async function loadDashboard() {
  const doctor = savedDoctor();
  document.getElementById("welcomeName").textContent = doctor?.name || "Doctor";
  document.getElementById("welcomeTitle").textContent = `Welcome back, ${doctor?.name?.split(" ")[0] || "Doctor"}`;
  document.getElementById("clinicId").textContent = doctor?.clinicId || "—";
  try {
    const data = await api("/dashboard/summary");
    document.getElementById("patientCount").textContent = data.patients;
    document.getElementById("prescriptionCount").textContent = data.prescriptions;
    const host = document.getElementById("recentPatients");
    host.innerHTML = data.recentPatients.length ? data.recentPatients.map(p => `
      <div class="person-row"><div class="person-main"><div class="avatar">${escapeHTML(p.name.charAt(0).toUpperCase())}</div><div><strong>${escapeHTML(p.name)}</strong><small>${escapeHTML(p.patientNumber)}</small></div></div><span class="person-meta">${formatDate(p.createdAt)}</span></div>
    `).join("") : '<p class="muted">No patients yet. Add your first patient to get started.</p>';
  } catch (error) { showAlert(document.querySelector(".welcome-panel"), error.message); }
}
