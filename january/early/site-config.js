// Reframe Life: website switches.
// Change a value here, save, and every page follows it.
window.REFRAME_SITE = {
  // false = "Opens in January": plans and prices show, but nobody can buy or send the forms.
  // true  = open: the Get started form, buying and the "End my plan" form all work.
  // Only turn this on once everything on the launch checklist is done.
  bookingsOpen: false,

  // true = show the EmailOctopus sign-up. Finish the full privacy policy first.
  emailSignUp: false,

  // "on"   = show the January offer
  // "full" = all five places are taken: show the thank-you message instead
  // "off"  = hide the offer completely
  // The offer also hides itself once 31 January 2027 has passed.
  januaryOffer: "on",

  // The £25 programme price has no switch. It ends by itself after ten sales or on
  // 31 January 2027. To end it early, delete its coupon in Stripe.

  // true = show the six-month plan (£99 a month for six months), false = hide it everywhere.
  showSixMonthPlan: true
};
