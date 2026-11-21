const form = document.getElementById("loginForm");
if (token()) window.location.href = "/dashboard.html";
form.addEventListener("submit", async event => {
  event.preventDefault();
  const button = form.querySelector("button");
  button.disabled = true; button.textContent = "Signing in…";
  try {
    const values = Object.fromEntries(new FormData(form));
    setSession(await api("/auth/login", { method: "POST", body: JSON.stringify(values) }));
    window.location.href = "/dashboard.html";
  } catch (error) {
    showAlert("alert", error.message);
  } finally {
    button.disabled = false; button.innerHTML = 'Sign in <span>→</span>';
  }
});
