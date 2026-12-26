/* Admin-only applications: read "Tell me about you" answers, then accept or decline.
   Supabase RLS independently restricts the enquiries table to verified admin_users
   (webstie-reframe: supabase/migrations/20261222_website_forms.sql). */
(function () {
  const client = window.reframeSupabaseClient;
  const newList = document.querySelector("#applicationsNew");
  const decidedList = document.querySelector("#applicationsDecided");
  const decidedCount = document.querySelector("#applicationsDecidedCount");
  const januaryNote = document.querySelector("#applicationsJanuary");
  const status = document.querySelector("#applicationsMessage");
  const refresh = document.querySelector("#refreshApplications");
  if (!client || !newList || !decidedList || !status) return;

  // Clients pay on the main website, not on the site this hub is on.
  const checkoutPage = "https://www.reframelifecoaching.co.uk/checkout.html";
  const plans = {
    coaching_4_week: { name: "4 weeks", offer: "4 weeks of coaching", price: "£119", january: "£99" },
    coaching_8_week: { name: "8 weeks", offer: "8 weeks of coaching", price: "£219", january: "£199" },
    coaching_12_week: { name: "12 weeks", offer: "12 weeks of coaching", price: "£309" },
    coaching_6_month: { name: "6 months", offer: "six months of coaching", price: "£99 a month for six months (£594 in total)" }
  };

  const januaryPlaces = 5;
  const januaryOpen = () => Date.now() < Date.UTC(2027, 1, 1);
  let applications = [];

  function el(tag, properties = {}, ...children) {
    const element = Object.assign(document.createElement(tag), properties);
    element.append(...children);
    return element;
  }

  const showDate = (date) => new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  function say(text = "") {
    status.textContent = text;
  }

  function januaryUsed() {
    return applications.filter((item) => item.status === "accepted" && item.january_price).length;
  }

  function acceptEmail(item, planKey, january) {
    const plan = plans[planKey];
    const link = `${checkoutPage}?product=${planKey}${january ? "&offer=january" : ""}`;
    const price = january ? `${plan.january} (my January price, usually ${plan.price})` : plan.price;
    return {
      subject: "Your place with Reframe Life Coaching",
      body: `Hi ${item.name.trim()},

Thank you for telling me about yourself and your goals. I’d love to coach you.

I’m offering you ${plan.offer} for ${price}. You can read the details and pay here:
${link}

You’ll make an account first, then pay securely by card. After that, you’ll fill in a longer questionnaire so I can build everything around you. Once I have it, I’ll send your plan within five working days.

If you have any questions before you decide, just reply to this email.

Estelle
Reframe Life Coaching`
    };
  }

  function declineEmail(item) {
    return {
      subject: "Your Reframe Life Coaching application",
      body: `Hi ${item.name.trim()},

Thank you for getting in touch and for taking the time to tell me about yourself.

I’ve read your answers carefully, and I’m sorry to say I can’t offer you a coaching place at the moment.

I really appreciate your interest, and I wish you all the best with your goals.

Estelle
Reframe Life Coaching`
    };
  }

  async function save(item, changes, button) {
    button.disabled = true;
    say();
    // Asking for the row back proves that it was really saved.
    const { data, error } = await client.from("enquiries").update(changes).eq("id", item.id).select().maybeSingle();
    if (error || !data) {
      button.disabled = false;
      say("Sorry, that didn’t save. Please try again.");
      return;
    }
    Object.assign(item, data);
    render();
    window.loadAdminOverview?.();
  }

  // The reply form that opens under an application after Accept or Decline.
  function replyForm(item, accepting) {
    const form = el("div", { className: "application-reply" });
    const field = (labelText, control, id) => {
      control.id = `${id}-${item.id}`;
      return el("div", { className: "application-field" }, el("label", { htmlFor: control.id, textContent: labelText }), control);
    };
    const subject = el("input", { type: "text" });
    const body = el("textarea");
    const planSelect = el("select", {}, el("option", { value: "", textContent: "Choose a plan" }),
      ...Object.entries(plans).map(([value, plan]) => el("option", { value, textContent: plan.name })));
    const january = el("input", { type: "checkbox" });
    const januaryLabel = el("label", { className: "application-tick" }, january, el("span", { textContent: "Use the January price" }));
    const emailFields = el("div", { className: "application-email" });
    const placesLeft = januaryPlaces - januaryUsed();

    function write() {
      const planKey = planSelect.value;
      const canUseJanuary = accepting && januaryOpen() && placesLeft > 0 && Boolean(plans[planKey]?.january);
      januaryLabel.hidden = !canUseJanuary;
      emailFields.hidden = accepting && !planKey;
      if (emailFields.hidden) return;
      const email = accepting ? acceptEmail(item, planKey, canUseJanuary && january.checked) : declineEmail(item);
      subject.value = email.subject;
      body.value = email.body;
    }

    if (accepting) {
      planSelect.value = plans[item.plan] ? item.plan : "";
      january.checked = true;
      planSelect.addEventListener("change", write);
      january.addEventListener("change", write);
      form.append(field("Which plan are you offering?", planSelect, "offer"), januaryLabel);
    }
    if (item.question.trim()) {
      form.append(el("p", { className: "application-note", textContent: `They asked: “${item.question.trim()}” Add your answer to the email before you send it.` }));
    }

    const gmail = el("a", { className: "admin-save", textContent: "Open in Gmail", target: "_blank", rel: "noopener noreferrer", href: "#" });
    gmail.addEventListener("click", () => {
      gmail.href = "https://mail.google.com/mail/?" + new URLSearchParams({ view: "cm", fs: "1", to: item.email, su: subject.value, body: body.value });
    });
    const copy = el("button", { type: "button", className: "admin-row-button", textContent: "Copy the email instead" });
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(body.value);
        copy.textContent = "Copied";
      } catch {
        body.focus();
        body.select();
        copy.textContent = "Selected, now press copy";
      }
    });

    const done = el("button", { type: "button", className: "admin-row-button", textContent: accepting ? "I’ve sent it, mark as accepted" : "I’ve sent it, mark as declined" });
    done.addEventListener("click", () => save(item, {
      status: accepting ? "accepted" : "declined",
      decided_at: new Date().toISOString(),
      accepted_plan: accepting ? planSelect.value : null,
      january_price: accepting && !januaryLabel.hidden && january.checked
    }, done));

    emailFields.append(
      field("Subject", subject, "subject"),
      field("Email", body, "body"),
      el("div", { className: "application-actions" }, gmail, copy),
      el("p", { textContent: "Nothing is sent until you press send in Gmail. Then come back here:" }),
      el("div", { className: "application-actions" }, done)
    );
    form.append(emailFields);
    write();
    return form;
  }

  function answers(item) {
    const list = el("dl");
    [
      ["What they’d like to work towards", item.goal],
      ["A normal week", item.normal_week],
      ["Exercise they do and don’t enjoy", item.exercise],
      ["Their question for you", item.question]
    ].forEach(([title, answer]) => {
      if (answer.trim()) list.append(el("dt", { textContent: title }), el("dd", { textContent: answer }));
    });
    return list;
  }

  function card(item) {
    const article = el("article", { className: "application" },
      el("h4", { textContent: item.name }),
      el("p", { className: "application-meta", textContent: `${item.email} · asked about ${plans[item.plan]?.name || "a plan, not sure which"} · sent ${showDate(item.created_at)}` }));

    if (item.status === "new") {
      const reply = el("div");
      const choose = (accepting) => {
        reply.replaceChildren(replyForm(item, accepting));
        reply.scrollIntoView({ block: "nearest" });
      };
      const accept = el("button", { type: "button", className: "admin-save", textContent: "Accept" });
      const decline = el("button", { type: "button", className: "admin-row-button", textContent: "Decline" });
      accept.addEventListener("click", () => choose(true));
      decline.addEventListener("click", () => choose(false));
      article.append(answers(item), el("div", { className: "application-actions" }, accept, decline), reply);
      return article;
    }

    const decided = new Date(item.decided_at);
    let text = `Declined on ${showDate(decided)}`;
    if (item.status === "accepted") {
      text = `Accepted on ${showDate(decided)} for ${plans[item.accepted_plan].name}${item.january_price ? " at the January price" : ""}`;
    } else {
      // privacy.html promises that these are deleted six months after the decision.
      const deleteBy = new Date(decided);
      deleteBy.setMonth(deleteBy.getMonth() + 6);
      text += `. Delete by ${showDate(deleteBy)}, as your privacy policy promises`;
    }
    const undo = el("button", { type: "button", className: "admin-row-button", textContent: "Move back to review" });
    undo.addEventListener("click", () => save(item, { status: "new", decided_at: null, accepted_plan: null, january_price: false }, undo));
    const remove = el("button", { type: "button", className: "admin-row-button", textContent: "Delete" });
    let sure = false;
    remove.addEventListener("click", async () => {
      if (!sure) {
        sure = true;
        remove.textContent = "Press again to delete for good";
        return;
      }
      remove.disabled = true;
      const { data, error } = await client.from("enquiries").delete().eq("id", item.id).select().maybeSingle();
      if (error || !data) {
        remove.disabled = false;
        say("Sorry, that didn’t delete. Please try again.");
        return;
      }
      applications = applications.filter((other) => other !== item);
      render();
    });
    article.append(
      el("p", { className: "application-meta", textContent: text + "." }),
      el("details", {}, el("summary", { textContent: "See their answers" }), answers(item)),
      el("div", { className: "application-actions" }, undo, remove));
    return article;
  }

  function render() {
    const waiting = applications.filter((item) => item.status === "new");
    const decided = applications.filter((item) => item.status !== "new");
    newList.replaceChildren(...waiting.map(card));
    decidedList.replaceChildren(...decided.map(card));
    decidedCount.textContent = `(${decided.length})`;
    januaryNote.hidden = !januaryOpen();
    januaryNote.textContent = `January price offered to ${januaryUsed()} of ${januaryPlaces} people.`;
    say(waiting.length ? `${waiting.length} to review. Reply within two working days.` : "Nothing to review at the moment.");
  }

  async function load() {
    refresh.disabled = true;
    say("Loading applications…");
    const { data, error } = await client.from("enquiries").select("*").order("created_at", { ascending: true });
    refresh.disabled = false;
    if (error) {
      console.error("Could not load applications:", error);
      say("We couldn’t load the applications just now. Please refresh and try again.");
      return;
    }
    applications = data || [];
    render();
  }

  refresh.addEventListener("click", load);
  window.loadAdminApplications = load;
})();
