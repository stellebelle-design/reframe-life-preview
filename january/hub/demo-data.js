// Try-out copy only: stands in for the real database with made-up people.
// It has no connection to the real hub, and refreshing the page resets it.
window.REFRAME_SUPABASE_CONFIG = { url: "demo", publishableKey: "demo" };
window.supabase = {
  createClient() {
    const user = { id: "demo-admin", email: "demo@example.com", user_metadata: {} };
    // The hub's other scripts load before a real database could answer.
    const pageLoaded = new Promise((resolve) => window.addEventListener("load", resolve));
    const daysAgo = (days) => new Date(Date.now() - days * 86400000).toISOString();
    const application = (id, days, values) => ({
      id, created_at: daysAgo(days), question: "", is_adult: true,
      status: "new", decided_at: null, accepted_plan: null, january_price: false, ...values
    });
    const tables = {
      admin_users: [{ user_id: user.id }],
      client_access: [{ user_id: user.id, status: "active" }],
      enquiries: [
        application("demo-1", 1, {
          name: "Example Person One", email: "one@example.com", plan: "coaching_4_week",
          goal: "I’d like to feel stronger and more confident using the weights area.",
          normal_week: "I work Monday to Friday and I’m free most evenings after six.",
          exercise: "I enjoy walking and swimming. I don’t enjoy running.",
          question: "Can I do some of the sessions at home?"
        }),
        application("demo-2", 0, {
          name: "Example Person Two", email: "two@example.com", plan: "not_sure",
          goal: "I want a routine that I can keep up around my shifts.",
          normal_week: "My shifts change every week, so some weeks I only have two free days.",
          exercise: "I like classes with friends. I don’t like long sessions."
        }),
        application("demo-3", 6, {
          name: "Example Person Three", email: "three@example.com", plan: "coaching_8_week",
          goal: "Building up to my first pull-up.", normal_week: "Three free evenings.", exercise: "I enjoy weights.",
          status: "accepted", decided_at: daysAgo(5), accepted_plan: "coaching_8_week", january_price: true
        })
      ]
    };

    function from(name) {
      const table = tables[name] || (tables[name] = []);
      const filters = [];
      let action = "select", changes = null, single = false;
      const run = () => {
        const rows = table.filter((row) => filters.every(([key, value]) => row[key] === value));
        if (action === "update") rows.forEach((row) => Object.assign(row, changes));
        if (action === "delete") rows.forEach((row) => table.splice(table.indexOf(row), 1));
        if (action === "insert") {
          const added = [changes].flat().map((row) => ({ id: crypto.randomUUID(), created_at: new Date().toISOString(), ...row }));
          table.push(...added);
          return { data: added, error: null };
        }
        const data = rows.map((row) => ({ ...row }));
        return { data: single ? data[0] || null : data, error: null };
      };
      const query = new Proxy({}, {
        get(_, method) {
          if (method === "then") return (resolve, reject) => pageLoaded.then(run).then(resolve, reject);
          return (...values) => {
            if (method === "eq") filters.push(values);
            if (["insert", "update", "delete", "upsert"].includes(method)) {
              action = method === "upsert" ? "insert" : method;
              changes = values[0];
            }
            if (method === "single" || method === "maybeSingle") single = true;
            return query;
          };
        }
      });
      return query;
    }

    return {
      from,
      rpc: async () => ({ data: [], error: null }),
      functions: { invoke: async () => ({ data: null, error: { message: "Switched off in the try-out copy." } }) },
      storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: "" } }), upload: async () => ({ data: null, error: { message: "Switched off in the try-out copy." } }) }) },
      auth: {
        getSession: async () => ({ data: { session: { user } }, error: null }),
        getUser: async () => ({ data: { user }, error: null }),
        signInWithPassword: async () => ({ data: { user, session: { user } }, error: null }),
        signOut: async () => ({ error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
      }
    };
  }
};
document.addEventListener("DOMContentLoaded", () => {
  const banner = document.createElement("p");
  banner.textContent = "Try-out copy with made-up people. Nothing here changes your real hub.";
  banner.style.cssText = "margin:0;padding:12px 20px;background:#D9CFB4;color:#17160F;text-align:center;font-size:1rem";
  document.body.prepend(banner);
});
