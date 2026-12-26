// Preview only: switches off payments, sign-ups and form sending.
// Not part of the real website.
{
  const pages = ["index.html", "get-started.html", "end-my-plan.html", "terms.html", "privacy.html", "../../client-hub.html"];
  const note = document.createElement("div");
  note.setAttribute("role", "status");
  note.style.cssText = "position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;max-width:460px;margin:auto;padding:16px 20px;background:#17160F;color:#F3EFE6;font:16px/1.5 Inter,sans-serif;display:none";
  document.body.append(note);
  let timer;
  const say = (text) => {
    note.textContent = text;
    note.style.display = "block";
    clearTimeout(timer);
    timer = setTimeout(() => { note.style.display = "none"; }, 6000);
  };

  document.addEventListener("click", (event) => {
    const href = event.target.closest("a[href]")?.getAttribute("href");
    if (!href || href.startsWith("#") || /^[a-z]+:/i.test(href)) return;
    const file = href.split(/[?#]/)[0];
    if (pages.includes(file)) return;
    event.preventDefault();
    say(file === "checkout.html"
      ? "This is a preview, so payments are switched off."
      : "This page isn’t part of the preview.");
  });

  document.addEventListener("submit", (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    const panel = document.querySelector("#formPanel");
    const thanks = document.querySelector("#thankYou");
    if (panel && thanks) {
      panel.hidden = true;
      thanks.hidden = false;
      window.scrollTo(0, 0);
    }
    say("This is a preview, so nothing was sent.");
  }, true);
}
