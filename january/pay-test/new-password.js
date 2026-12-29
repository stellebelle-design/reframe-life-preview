// Saves a new password after someone opens the link in a password reset email.
(function () {
  const form = document.querySelector("#passwordForm");
  const button = document.querySelector("#saveButton");
  const errorMessage = document.querySelector("#formError");
  const config = window.REFRAME_SUPABASE_CONFIG;
  // Read this first: the sign-in service clears it from the address as it starts.
  const fromResetEmail = window.location.hash.includes("type=recovery");
  const client = window.supabase && config?.url && config?.publishableKey
    ? window.supabase.createClient(config.url, config.publishableKey)
    : null;

  function showError(text) {
    errorMessage.textContent = text;
    errorMessage.hidden = false;
  }

  function showExpired() {
    const link = document.createElement("a");
    link.href = "forgot-password.html";
    link.textContent = "Ask for a new one";
    errorMessage.replaceChildren("This link has expired. ", link, ".");
    errorMessage.hidden = false;
  }

  async function start() {
    if (!client) return showError("This page hasn’t loaded properly. Please refresh and try again.");
    const { data, error } = await client.auth.getSession();
    if (!fromResetEmail || error || !data.session) {
      button.disabled = true;
      showExpired();
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!client) return;
    const password = document.querySelector("#newPassword").value;
    errorMessage.hidden = true;
    if (password !== document.querySelector("#confirmPassword").value) {
      showError("Those passwords don’t match. Please try again.");
      return;
    }
    button.disabled = true;
    try {
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
      document.querySelector("#formPanel").hidden = true;
      const done = document.querySelector("#thankYou");
      done.hidden = false;
      done.focus();
    } catch (error) {
      console.error("Password change failed:", error);
      showError(error.message || "Sorry, that didn’t save. Please try again.");
      button.disabled = false;
    }
  });

  start().catch(() => showError("Sorry, something went wrong. Please refresh and try again."));
})();
