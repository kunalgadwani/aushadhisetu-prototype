const form = document.getElementById("loginForm");
const loginHeading = document.getElementById("loginHeading");
const doctorIdentityLabel = document.getElementById("loginIdentityLabel");
const receptionistIdentityLabel = document.getElementById("receptionistIdentityLabel");
let loginRole = "doctor";
if (token()) window.location.href = localStorage.getItem("as_role") === "receptionist" ? "/patients.html" : "/dashboard.html";

document.querySelectorAll("[data-login-role]").forEach(button => {
  button.addEventListener("click", () => {
    loginRole = button.dataset.loginRole;
    const isReceptionist = loginRole === "receptionist";
    loginHeading.textContent = isReceptionist ? "Receptionist login" : "Doctor login";
    doctorIdentityLabel.classList.toggle("hidden", isReceptionist);
    doctorIdentityLabel.querySelector("input").disabled = isReceptionist;
    doctorIdentityLabel.querySelector("input").required = !isReceptionist;
    receptionistIdentityLabel.classList.toggle("hidden", !isReceptionist);
    receptionistIdentityLabel.querySelector("input").disabled = !isReceptionist;
    receptionistIdentityLabel.querySelector("input").required = isReceptionist;
    document.querySelectorAll("[data-login-role]").forEach(option => {
      const active = option === button;
      option.classList.toggle("active", active);
      option.setAttribute("aria-pressed", String(active));
    });
    document.getElementById("alert").classList.add("hidden");
  });
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  const button = form.querySelector("button");
  button.disabled = true; button.textContent = "Signing in…";
  try {
    const values = Object.fromEntries(new FormData(form));
    const path = loginRole === "receptionist" ? "/auth/receptionist-login" : "/auth/login";
    setSession(await api(path, { method: "POST", body: JSON.stringify(values) }));
    window.location.href = localStorage.getItem("as_role") === "receptionist" ? "/patients.html" : "/dashboard.html";
  } catch (error) {
    showAlert("alert", error.message);
  } finally {
    button.disabled = false; button.innerHTML = 'Sign in <span>→</span>';
  }
});
