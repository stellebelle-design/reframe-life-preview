// Shared by every public page: applies site-config.js and runs the phone menu.
(function () {
  const config = window.REFRAME_SITE || {};
  const offerEnds = Date.UTC(2027, 1, 1); // midnight UK time at the end of 31 January 2027

  function offerState() {
    if (Date.now() >= offerEnds) return "off";
    return ["on", "full"].includes(config.januaryOffer) ? config.januaryOffer : "off";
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
  document.querySelectorAll("[data-six-month]").forEach((element) => {
    element.hidden = element.dataset.sixMonth !== (sixMonth ? "on" : "off");
  });

  // The test-mode notice disappears by itself once a live Stripe key is in place.
  const stripeKey = window.REFRAME_STRIPE_PUBLISHABLE_KEY || "";
  document.querySelectorAll("[data-stripe-test-notice]").forEach((element) => {
    element.hidden = stripeKey.startsWith("pk_live_");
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
