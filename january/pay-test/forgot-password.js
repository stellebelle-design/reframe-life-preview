// Emails someone a link to choose a new password (new-password.html).
(function () {
  const form = document.querySelector("#forgotForm");
  const button = document.querySelector("#sendButton");
  const errorMessage = document.querySelector("#formError");
  const config = window.REFRAME_SUPABASE_CONFIG;
  const client = window.supabase && config?.url && config?.publishableKey
    ? window.supabase.createClient(config.url, config.publishableKey)
    : null;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    errorMessage.hidden = true;
    button.disabled = true;
    try {
      if (!client) throw new Error("The account service has not loaded.");
      const { error } = await client.auth.resetPasswordForEmail(document.querySelector("#email").value.trim(), {
        redirectTo: new URL("new-password.html", window.location.href).href
      });
      if (error) throw error;
      // The same message either way, so nobody can find out who has an account.
      document.querySelector("#formPanel").hidden = true;
      const done = document.querySelector("#thankYou");
      done.hidden = false;
      done.focus();
    } catch (error) {
      console.error("Password reset email failed:", error);
      errorMessage.textContent = error.status === 429
        ? "Too many emails have been asked for. Please wait an hour and try again."
        : "Sorry, that didn’t send. Please try again, or email me at estelleschwarz74@gmail.com.";
      errorMessage.hidden = false;
    } finally {
      button.disabled = false;
    }
  });
})();
