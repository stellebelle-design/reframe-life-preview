// Sends the "Tell me about you" and "End my plan" forms. Answers are saved to the
// Supabase table named in the form's data-table, one column per field name
// (supabase/migrations/20261222_website_forms.sql).
(function () {
  if (window.REFRAME_SITE?.bookingsOpen !== true) return;

  const form = document.querySelector("#siteForm");
  const sendButton = document.querySelector("#sendButton");
  const errorMessage = document.querySelector("#formError");
  const planSelect = document.querySelector("#plan");

  const sendLabel = sendButton.textContent;

  if (planSelect) {
    if (window.REFRAME_SITE?.showSixMonthPlan !== true) {
      planSelect.querySelector('option[value="coaching_6_month"]').remove();
    }
    const requestedPlan = new URLSearchParams(window.location.search).get("plan");
    if ([...planSelect.options].some((option) => option.value === requestedPlan)) {
      planSelect.value = requestedPlan;
    }
  }

  const config = window.REFRAME_SUPABASE_CONFIG;
  const client = window.supabase && config?.url && config?.publishableKey
    ? window.supabase.createClient(config.url, config.publishableKey)
    : null;

  function showThankYou() {
    document.querySelector("#formPanel").hidden = true;
    const thankYou = document.querySelector("#thankYou");
    thankYou.hidden = false;
    window.scrollTo(0, 0);
    thankYou.focus({ preventScroll: true });
  }

  // The visitor's answers stay in the form, and they get another way to reach Estelle.
  function showError() {
    const link = document.createElement("a");
    link.href = "mailto:estelleschwarz74@gmail.com?subject=" + encodeURIComponent(document.title);
    link.textContent = "estelleschwarz74@gmail.com";
    errorMessage.replaceChildren("Sorry, that didn’t send. Please try again, or email me at ", link, ".");
    errorMessage.hidden = false;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const answers = {};
    const fields = [...form.elements].filter((field) => field.name);
    fields.forEach((field) => {
      answers[field.name] = field.type === "checkbox" ? field.checked : field.value.trim();
    });

    // People never see this field, so only spam bots fill it in.
    if (answers.website) {
      showThankYou();
      return;
    }
    delete answers.website;

    // "required" accepts spaces on their own, so check again after trimming.
    const blank = fields.find((field) => field.required && !answers[field.name]);
    if (blank) {
      blank.value = "";
      blank.reportValidity();
      return;
    }

    errorMessage.hidden = true;
    sendButton.disabled = true;
    sendButton.textContent = "Sending…";
    try {
      if (!client) throw new Error("The form service has not loaded.");
      const { error } = await client.from(form.dataset.table).insert(answers);
      if (error) throw error;
      showThankYou();
    } catch (error) {
      console.error("Reframe Life form error:", error);
      showError();
    } finally {
      sendButton.disabled = false;
      sendButton.textContent = sendLabel;
    }
  });
})();
