const API = "";
const token = () => localStorage.getItem("as_token");
const savedDoctor = () => {
  try { return JSON.parse(localStorage.getItem("as_doctor") || "null"); } catch { return null; }
};
function setSession(data) {
  localStorage.setItem("as_token", data.token);
  localStorage.setItem("as_doctor", JSON.stringify(data.doctor));
}
function logout() {
  localStorage.removeItem("as_token");
  localStorage.removeItem("as_doctor");
  window.location.href = "/";
}
function requireLogin() {
  if (!token()) { window.location.href = "/"; return false; }
  const doctor = savedDoctor();
  document.querySelectorAll("#sideName").forEach(el => el.textContent = doctor?.name || "Doctor");
  document.querySelectorAll("#sideClinic").forEach(el => el.textContent = doctor?.clinicId || "Clinic");
  document.querySelectorAll("#sideAvatar").forEach(el => el.textContent = (doctor?.name || "D").charAt(0).toUpperCase());
  return true;
}
async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token()) headers.Authorization = `Bearer ${token()}`;
  const response = await fetch(`${API}/api${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && token()) logout();
  if (!response.ok) throw new Error(data.message || "Something went wrong.");
  return data;
}
function showAlert(target, message, type = "error") {
  const el = typeof target === "string" ? document.getElementById(target) : target;
  if (!el) return;
  el.textContent = message;
  el.className = `alert ${type === "success" ? "success" : ""}`;
}
function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}
function formatDate(value) {
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
const referenceLinks = [
  { label: "Medicines", dataset: "medicines", icon: "✚" },
  { label: "Diseases", dataset: "diseases", icon: "⚕" },
  { label: "Symptoms", dataset: "symptoms", icon: "⌕" },
  { label: "Tests", dataset: "tests", icon: "▣" }
];
document.querySelectorAll(".sidebar nav").forEach(nav => {
  referenceLinks.forEach(({ label, dataset, icon }) => {
    const link = document.createElement("a");
    link.className = "nav-link";
    link.href = `/reference.html?dataset=${dataset}`;
    link.innerHTML = `${icon} <span>${label}</span>`;
    if (location.pathname === "/reference.html" && new URLSearchParams(location.search).get("dataset") === dataset) {
      link.classList.add("active");
    }
    nav.appendChild(link);
  });
});
document.addEventListener("click", event => {
  if (event.target.closest("[data-logout]")) logout();
});
