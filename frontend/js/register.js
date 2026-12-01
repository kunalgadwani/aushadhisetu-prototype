const form = document.getElementById("registerForm");
initializeClinicHoursInput(form);
if (token()) window.location.href = "/dashboard.html";
form.addEventListener("submit", async event => {
  event.preventDefault();
  const button = form.querySelector("button");
  button.disabled = true; button.textContent = "Creating account…";
  try {
    const values = Object.fromEntries(new FormData(form));
    setSession(await api("/auth/register", { method: "POST", body: JSON.stringify(values) }));
    window.location.href = "/dashboard.html";
  } catch (error) {
    showAlert("alert", error.message);
  } finally {
    button.disabled = false; button.innerHTML = 'Create account <span>→</span>';
  }
});
