// Shared by every public page: applies site-config.js and runs the phone menu.
// When this file or style.css changes, change the ?v= number in the pages too, so a
// browser never mixes a new page with an old saved copy.
(function () {
  // Password reset emails open the home page, so pass them on to the right page.
  if (window.location.hash.includes("type=recovery") && !window.location.pathname.endsWith("/new-password.html")) {
    window.location.replace("new-password.html" + window.location.search + window.location.hash);
    return;
  }

  const config = window.REFRAME_SITE || {};
  const offerEnds = Date.UTC(2027, 1, 1); // midnight UK time at the end of 31 January 2027

  function offerState() {
    if (Date.now() >= offerEnds) return "off";
    return ["on", "full"].includes(config.januaryOffer) ? config.januaryOffer : "off";
  }

  // Until bookings open, pages show their "opens in January" version.
  const bookingsOpen = config.bookingsOpen === true;
  document.querySelectorAll("[data-bookings]").forEach((element) => {
    element.hidden = element.dataset.bookings !== (bookingsOpen ? "open" : "soon");
  });

  const signUp = document.querySelector("#emailSignUp");
  if (signUp && config.emailSignUp === true) {
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://eomail5.com/form/660862b2-b74a-11f1-b448-7b91a51409b4.js";
    script.dataset.form = "660862b2-b74a-11f1-b448-7b91a51409b4";
    signUp.append(script);
  }

  const offer = offerState();
  const sixMonth = config.showSixMonthPlan === true;
  document.querySelectorAll("[data-offer]").forEach((element) => {
    element.hidden = element.dataset.offer !== offer;
  });
  // While the offer is on, its panel shows the usual price too.
  document.querySelectorAll("[data-usual-price]").forEach((element) => {
    element.hidden = offer === "on";
  });

  // The £25 programme price only shows if Stripe still has places left. Before bookings
  // open nobody can buy, so it's simply announced. If the check fails, the page says £30.
  async function programmeOfferAvailable() {
    if (Date.now() >= offerEnds) return false;
    if (!bookingsOpen) return true;
    const supabaseUrl = window.REFRAME_SUPABASE_CONFIG?.url;
    if (!supabaseUrl) return false;
    try {
      const response = await fetch(supabaseUrl + "/functions/v1/programme-offer", { signal: AbortSignal.timeout(5000) });
      return response.ok && (await response.json()).available === true;
    } catch (error) {
      console.error("The programme offer could not be checked:", error);
      return false;
    }
  }
  window.reframeProgrammeOffer = document.querySelector("[data-programme-offer], [data-product='personalised_programme']")
    ? programmeOfferAvailable()
    : Promise.resolve(false);
  function showProgrammeOffer(available) {
    document.querySelectorAll("[data-programme-offer]").forEach((element) => {
      element.hidden = element.dataset.programmeOffer !== (available ? "on" : "off");
    });
  }
  if (bookingsOpen) showProgrammeOffer(false); // £30 until Stripe says there are places left
  window.reframeProgrammeOffer.then(showProgrammeOffer);

  document.querySelectorAll("[data-six-month]").forEach((element) => {
    element.hidden = element.dataset.sixMonth !== (sixMonth ? "on" : "off");
  });

  // The test-mode notice disappears by itself once a live Stripe key is in place.
  const stripeKey = window.REFRAME_STRIPE_PUBLISHABLE_KEY || "";
  document.querySelectorAll("[data-stripe-test-notice]").forEach((element) => {
    element.hidden = !bookingsOpen || stripeKey.startsWith("pk_live_");
  });

  const nav = document.querySelector("#nav");
  const toggle = document.querySelector("#navToggle");
  const links = document.querySelector("#navLinks");
  if (nav) {
    const markScrolled = () => nav.classList.toggle("scrolled", window.scrollY > 40);
    window.addEventListener("scroll", markScrolled, { passive: true });
    markScrolled();
  }
  if (toggle && links) {
    const setOpen = (open) => {
      links.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    };
    toggle.addEventListener("click", () => setOpen(!links.classList.contains("open")));
    links.addEventListener("click", (event) => {
      if (event.target.closest("a")) setOpen(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") setOpen(false);
    });
  }
})();
