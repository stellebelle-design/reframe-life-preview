(function initialiseReframeCheckout() {
  if (window.REFRAME_SITE?.bookingsOpen !== true) return;

  // Stripe only loads once bookings are open, so nobody gets its cookies before then.
  const stripeReady = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://js.stripe.com/dahlia/stripe.js";
    script.onload = resolve;
    script.onerror = () => reject(new Error("The payment form couldn't load. Please refresh the page and try again."));
    document.head.append(script);
  });
  stripeReady.catch(() => {}); // the message is shown when someone tries to pay

  const status = document.querySelector("#checkout-status");
  const panel = document.querySelector("#checkout-panel");
  const products = document.querySelector("#checkout-products");
  const accountGate = document.querySelector("#account-gate");
  const accountForm = document.querySelector("#account-form");
  const accountStatus = document.querySelector("#account-status");
  const emailInput = document.querySelector("#account-email");
  const passwordInput = document.querySelector("#account-password");
  const confirmPasswordInput = document.querySelector("#account-confirm-password");
  const confirmPasswordLabel = document.querySelector("#confirm-password-label");
  const createButton = document.querySelector("#create-account-button");
  const signInButton = document.querySelector("#show-signin-button");
  const accountHeading = document.querySelector("#account-heading");
  const accountIntro = document.querySelector("#account-intro");
  const signedInSummary = document.querySelector("#signed-in-summary");
  const signedInEmail = document.querySelector("#signed-in-email");
  const accountSignOutButton = document.querySelector("#account-signout-button");
  const productButtons = document.querySelectorAll("[data-product]");
  const requestedProduct = new URLSearchParams(window.location.search).get("product");
  const validProductKeys = [
    "personalised_programme",
    "coaching_4_week",
    "coaching_8_week",
    "coaching_12_week",
    "coaching_6_month"
  ];
  const selectedProduct = validProductKeys.includes(requestedProduct) ? requestedProduct : null;

  // Must match TERMS_VERSION in supabase/functions/create-checkout-session/index.ts,
  // and the "Last updated" date in terms.html.
  const TERMS_VERSION = "2026-12-26";

  // The £30 programme can be bought straight away. Coaching starts with the
  // "Tell me about you" form, so a coaching plan only appears when someone opens
  // the payment link Estelle sends them, for example:
  //   checkout.html?product=coaching_4_week
  //   checkout.html?product=coaching_4_week&offer=january   (£99 January price)
  const sixMonthHidden = window.REFRAME_SITE?.showSixMonthPlan !== true;
  const visibleProduct = selectedProduct && !(selectedProduct === "coaching_6_month" && sixMonthHidden)
    ? selectedProduct
    : "personalised_programme";
  const januaryPrices = { coaching_4_week: "£99 (usually £119)", coaching_8_week: "£199 (usually £219)" };
  const januaryOffer = new URLSearchParams(window.location.search).get("offer") === "january"
    && Object.hasOwn(januaryPrices, visibleProduct);

  productButtons.forEach((button) => {
    button.closest("article").hidden = button.dataset.product !== visibleProduct;
    button.textContent = "Continue to secure checkout";
  });
  if (januaryOffer) {
    document.querySelector(`[data-price="${visibleProduct}"]`).textContent = januaryPrices[visibleProduct];
  }

  // The £25 January price for the one-off programme ends after ten sales. The server
  // checks it again, and refuses to start a payment at a price that isn't on this page.
  let programmeOffer = false;
  function showProgrammePrice(available) {
    programmeOffer = available;
    document.querySelector('[data-price="personalised_programme"]').textContent = available ? "£25 (usually £30)" : "£30";
  }
  const programmeOfferChecked = window.reframeProgrammeOffer.then(showProgrammePrice);

  document.querySelector("#coaching-note").hidden = visibleProduct !== "personalised_programme";
  const config = window.REFRAME_SUPABASE_CONFIG;
  const supabase = window.supabase && config?.url && config?.publishableKey
    ? window.supabase.createClient(config.url, config.publishableKey)
    : null;
  let accountMode = "signup";

  const appearance = {
    theme: "stripe",
    labels: "auto",
    inputs: "spaced",
    variables: {
      borderRadius: "4px",
      colorBackground: "#ffffff",
      colorDanger: "#df1b41",
      colorPrimary: "#17160F",
      colorSuccess: "#00875a",
      colorText: "#30313d",
      fontFamily: "Inter, sans-serif",
      fontSizeBase: "16px",
      spacingUnit: "4px"
    }
  };

  function showStatus(message, isError = false) {
    status.textContent = message;
    status.style.color = isError ? "#a33b35" : "inherit";
  }

  function showAccountStatus(message, isError = false) {
    accountStatus.textContent = message;
    accountStatus.style.color = isError ? "#a33b35" : "inherit";
  }

  function setAccountMode(mode) {
    accountMode = mode;
    const signingUp = mode === "signup";
    accountHeading.textContent = signingUp ? "Create your account" : "Welcome back";
    accountIntro.textContent = signingUp
      ? "Create an account so your programme and payment are kept together."
      : "Sign in to the account you want linked to your payment.";
    confirmPasswordLabel.hidden = !signingUp;
    confirmPasswordInput.hidden = !signingUp;
    confirmPasswordInput.required = signingUp;
    document.querySelector("#forgot-password").hidden = signingUp;
    passwordInput.autocomplete = signingUp ? "new-password" : "current-password";
    createButton.textContent = signingUp ? "Create account" : "Sign in";
    signInButton.textContent = signingUp ? "I already have an account" : "Create a new account";
    showAccountStatus("");
  }

  function unlockCheckout(user) {
    accountGate.querySelector("#account-form").hidden = true;
    signedInSummary.hidden = false;
    signedInEmail.textContent = "Signed in as " + (user.email || "your account") + ". Your programme is ready below.";
    products.hidden = false;
  }

  function lockCheckout() {
    accountGate.querySelector("#account-form").hidden = false;
    signedInSummary.hidden = true;
    products.hidden = true;
    panel.hidden = true;
  }

  async function refreshSession() {
    if (!supabase) {
      showAccountStatus("The account service hasn't loaded. Please refresh and try again.", true);
      return;
    }
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (data.session?.user) unlockCheckout(data.session.user);
    else lockCheckout();
  }

  signInButton.addEventListener("click", () => {
    setAccountMode(accountMode === "signup" ? "signin" : "signup");
  });

  accountForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!supabase) {
      showAccountStatus("The account service hasn't loaded. Please refresh and try again.", true);
      return;
    }
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    createButton.disabled = true;
    signInButton.disabled = true;
    showAccountStatus(accountMode === "signup" ? "Creating your account…" : "Signing you in…");
    try {
      if (accountMode === "signup") {
        if (password !== confirmPasswordInput.value) {
          throw new Error("Your passwords don't match. Please check and try again.");
        }
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.href }
        });
        if (error) throw error;
        if (data.session?.user) {
          unlockCheckout(data.session.user);
          showAccountStatus("Your account is ready. Your programme is below.");
        } else {
          setAccountMode("signin");
          showAccountStatus("Almost there — we've sent a confirmation email. Please verify your email, then return to this page and sign in.");
          emailInput.value = email;
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        unlockCheckout(data.user);
        showAccountStatus("You're signed in. Your programme is below.");
      }
    } catch (error) {
      console.error("Reframe Life account error:", error);
      showAccountStatus(error.message || "We couldn't complete that request. Please try again.", true);
    } finally {
      createButton.disabled = false;
      signInButton.disabled = false;
    }
  });

  accountSignOutButton.addEventListener("click", async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    lockCheckout();
    setAccountMode("signin");
    showAccountStatus("You've been signed out.");
  });

  if (supabase) {
    supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) unlockCheckout(session.user);
      else lockCheckout();
    });
    refreshSession().catch(error => {
      console.error("Reframe Life session restore error:", error);
      showAccountStatus("We couldn't restore your account session. Please sign in again.", true);
    });
  } else {
    showAccountStatus("The account service hasn't loaded. Please refresh and try again.", true);
  }

  const consentPanel = document.querySelector("#purchase-consents");
  const termsAccepted = document.querySelector("#terms-accepted");
  const ageConfirmed = document.querySelector("#age-confirmed");
  const earlyServiceStart = document.querySelector("#early-service-start");
  const earlyDigitalSupply = document.querySelector("#early-digital-supply");
  const consentHelp = document.querySelector("#consent-help");
  const consentContinue = document.querySelector("#consent-continue");
  const consentBack = document.querySelector("#consent-back");
  let chosenProductKey = null;

  productButtons.forEach((button) => {
    button.addEventListener("click", async () => {
      if (!supabase) return;
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        lockCheckout();
        showAccountStatus("Please sign in before choosing a programme.", true);
        return;
      }
      await programmeOfferChecked;
      showStatus("");
      chosenProductKey = button.dataset.product;
      termsAccepted.checked = false;
      ageConfirmed.checked = false;
      earlyServiceStart.checked = false;
      earlyDigitalSupply.checked = false;
      consentHelp.textContent = "";
      panel.hidden = true;
      consentPanel.hidden = false;
      consentPanel.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  consentBack.addEventListener("click", () => {
    consentPanel.hidden = true;
    showStatus("");
  });

  consentContinue.addEventListener("click", async () => {
    if (!chosenProductKey) {
      showStatus("Please choose a programme first.", true);
      return;
    }
    if (!termsAccepted.checked) {
      consentHelp.textContent = "Please confirm that you have read and agree to the Terms & Conditions before continuing.";
      consentHelp.style.color = "#a33b35";
      termsAccepted.focus();
      return;
    }
    if (!ageConfirmed.checked) {
      consentHelp.textContent = "Please confirm that you're 18 or over and live in the UK before continuing.";
      consentHelp.style.color = "#a33b35";
      ageConfirmed.focus();
      return;
    }
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      lockCheckout();
      showAccountStatus("Your session has expired. Please sign in again.", true);
      return;
    }

    consentContinue.disabled = true;
    productButtons.forEach((item) => { item.disabled = true; });
    showStatus("Preparing your secure checkout…");
    consentHelp.textContent = "Your choices are being recorded with your checkout.";
    consentHelp.style.color = "inherit";
    try {
      if (!window.REFRAME_STRIPE_PUBLISHABLE_KEY || window.REFRAME_STRIPE_PUBLISHABLE_KEY.includes("REPLACE")) {
        throw new Error("Stripe checkout is being configured and is not ready to accept payments yet.");
      }
      const consentChoices = {
        productKey: chosenProductKey,
        termsAccepted: true,
        termsVersion: TERMS_VERSION,
        ageConfirmed: true,
        januaryOffer,
        programmeOffer: chosenProductKey === "personalised_programme" && programmeOffer,
        earlyServiceStartRequested: earlyServiceStart.checked,
        earlyDigitalSupplyConsent: earlyDigitalSupply.checked,
        digitalCancellationRightAcknowledged: earlyDigitalSupply.checked
      };
      const { data, error } = await supabase.functions.invoke("create-checkout-session", {
        body: consentChoices
      });
      if (error) {
        let detail = error.message || "The checkout request failed.";
        try {
          const response = error.context;
          if (response && typeof response.json === "function") {
            const body = await response.json();
            if (body?.error) detail = body.error;
            // The price has changed since this page opened: show it, and let them decide again.
            if (typeof body?.programmeOffer === "boolean") {
              showProgrammePrice(body.programmeOffer);
              consentPanel.hidden = true;
            }
          }
        } catch (_) {}
        throw new Error(detail);
      }
      if (!data?.client_secret) throw new Error(data?.error || "Stripe did not return a checkout session.");

      await stripeReady;
      const stripe = Stripe(window.REFRAME_STRIPE_PUBLISHABLE_KEY);
      const checkout = stripe.initCheckoutFormSdk({ clientSecret: data.client_secret, appearance });
      const form = checkout.createForm({ layout: "expanded" });
      panel.hidden = false;
      form.mount("#checkout-form");

      const loadActionsResult = await checkout.loadActions();
      if (loadActionsResult.type !== "success") {
        throw new Error("The payment form could not be loaded. Please refresh and try again.");
      }
      form.on("confirm", async (event) => {
        try {
          const confirmationResult = await loadActionsResult.actions.confirm({
            formConfirmEvent: event,
            redirect: "if_required"
          });
          if (confirmationResult?.type === "success") {
            const confirmationUrl = new URL("order-confirmed.html", window.location.href);
            confirmationUrl.searchParams.set("programme", chosenProductKey);
            if (confirmationResult.session?.id) {
              confirmationUrl.searchParams.set("session_id", confirmationResult.session.id);
            }
            window.location.assign(confirmationUrl.href);
          } else if (confirmationResult?.type === "error") {
            const detail = confirmationResult.error?.message || "Please check your payment details and try again.";
            showStatus("Stripe couldn't confirm the payment: " + detail, true);
          }
        } catch (error) {
          console.error("Stripe payment confirmation error:", error);
          const detail = error?.message || error?.type || "Unknown Stripe confirmation error";
          showStatus("Stripe couldn't confirm the payment: " + detail, true);
        }
      });
      consentPanel.hidden = true;
      showStatus("Your secure payment form is ready.");
      panel.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
      console.error("Reframe Life checkout error:", error);
      showStatus(error.message || "We couldn't start checkout. Please try again.", true);
      productButtons.forEach((item) => { item.disabled = false; });
    } finally {
      consentContinue.disabled = false;
    }
  });
})();