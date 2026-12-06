// BookNook data layer — Supabase when config.js has keys, otherwise demo data kept in this browser.
window.DB = (() => {
  const C = window.BN_CONFIG || {};
  const live = !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY);
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const plusDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };

  const SEED = [
    [1, "Монголын нууц товчоо", "The Secret History of the Mongols", "Зохиогч тодорхойгүй", "Anonymous, trans. U. Onon", "hist", 4000, 3, "#7a1f2b", 0, 98],
    [2, "Чингис хаан ба орчин үеийн ертөнц", "Genghis Khan and the Making of the Modern World", "Жэк Уэзерфорд", "Jack Weatherford", "hist", 4000, 2, "#2d3a6b", 0, 95],
    [3, "Хөх тэнгэр", "The Blue Sky", "Галсан Чинаг", "Galsan Tschinag", "mnlit", 3500, 1, "#0b7a83", 0, 80],
    [4, "Бардам зан ба өрөөсгөл үзэл", "Pride and Prejudice", "Жэйн Остин", "Jane Austen", "classic", 3000, 2, "#e9dccb", 1, 70],
    [5, "Гэмт хэрэг ба шийтгэл", "Crime and Punishment", "Ф. М. Достоевский", "Fyodor Dostoevsky", "classic", 3000, 1, "#1d1d24", 0, 66],
    [6, "1984", "1984", "Жорж Оруэлл", "George Orwell", "classic", 3000, 1, "#a8323f", 0, 88],
    [7, "Бяцхан ханхүү", "The Little Prince", "Антуан де Сент-Экзюпери", "Antoine de Saint-Exupéry", "kids", 3000, 4, "#f2c14e", 1, 90],
    [8, "Харри Поттер ба Шидтэний чулуу", "Harry Potter and the Philosopher's Stone", "Ж. К. Роулинг", "J.K. Rowling", "kids", 3500, 2, "#5c1520", 0, 97],
    [9, "Хоббит", "The Hobbit", "Ж. Р. Р. Толкин", "J.R.R. Tolkien", "fantasy", 3500, 1, "#3f8f5f", 0, 84],
    [10, "Дюн", "Dune", "Фрэнк Херберт", "Frank Herbert", "scifi", 4000, 2, "#d9603b", 0, 86],
    [11, "Хэйл Мэри төсөл", "Project Hail Mary", "Энди Уэйр", "Andy Weir", "scifi", 4500, 1, "#2d3a6b", 0, 91],
    [12, "Сапиенс", "Sapiens", "Юваль Ной Харари", "Yuval Noah Harari", "nonfic", 4000, 3, "#fffdf9", 1, 93],
    [13, "Хурдан ба удаан сэтгэлгээ", "Thinking, Fast and Slow", "Даниел Канеман", "Daniel Kahneman", "nonfic", 4000, 1, "#0b7a83", 0, 72],
    [14, "Атомын зуршил", "Atomic Habits", "Жеймс Клир", "James Clear", "self", 4000, 2, "#f2c14e", 1, 99],
    [15, "Алхимич", "The Alchemist", "Пауло Коэльо", "Paulo Coelho", "fiction", 3000, 3, "#d9603b", 0, 82],
    [16, "Цэвэр код", "Clean Code", "Роберт С. Мартин", "Robert C. Martin", "tech", 5000, 1, "#1d1d24", 0, 60]
  ].map(([id, title_mn, title_en, author_mn, author_en, genre, price, copies, color, light, pop]) =>
    ({ id, title_mn, title_en, author_mn, author_en, genre, price, copies, color, light: !!light, pop }));

  // ---- demo store ----
  let mem = null;
  function save() { try { localStorage.setItem("bn-db", JSON.stringify(mem)); } catch (e) {} }
  function load() {
    if (mem) return mem;
    try { mem = JSON.parse(localStorage.getItem("bn-db")); } catch (e) { mem = null; }
    if (!mem || !Array.isArray(mem.books)) {
      mem = { seq: 100, books: SEED.map(b => ({ ...b })), requests: [], orders: [],
        rentals: [
          { id: 1, book_id: 6, due_date: plusDays(5), note: "Жишээ түрээс", returned: false },
          { id: 2, book_id: 11, due_date: plusDays(10), note: "Жишээ түрээс", returned: false }
        ] };
      save();
    }
    return mem;
  }
  const HOLD_H = +C.UNPAID_CANCEL_HOURS || 24;
  // copies held by unpaid orders (younger than HOLD_H hours) and paid orders not yet handed over
  const holds = orders => {
    const n = {};
    for (const o of orders || []) {
      const live = o.status === "paid" || (o.status === "new" && Date.now() - new Date(o.created_at) < HOLD_H * 3600e3);
      if (!live) continue;
      for (const i of o.items || []) if (!i.waitlist) n[i.book_id] = (n[i.book_id] || 0) + 1;
    }
    return n;
  };
  const withStatus = (books, rentals, orders) => { const h = holds(orders); return books.map(b => {
    const act = rentals.filter(r => r.book_id === b.id && !r.returned);
    const dues = act.map(r => r.due_date).sort();
    const reserved = h[b.id] || 0;
    return { ...b, rented: act.length, reserved, avail: Math.max(0, b.copies - act.length - reserved), next_due: dues[0] || null };
  }); };

  // ---- supabase ----
  let sb = null;
  async function client() {
    if (sb) return sb;
    if (!window.supabase) await new Promise((ok, no) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js";
      s.onload = ok; s.onerror = () => no(new Error("Supabase library failed to load"));
      document.head.appendChild(s);
    });
    sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
    return sb;
  }
  const ok = ({ data, error }) => { if (error) throw error; return data; };
  const FIELDS = ["title_mn", "title_en", "author_mn", "author_en", "genre", "price", "copies", "color", "light", "cover_url"];
  const pick = b => Object.fromEntries(FIELDS.map(k => [k, b[k] ?? null]));

  return {
    live, iso, plusDays,
    async books() {
      if (!live) { const m = load(); return withStatus(m.books, m.rentals, m.orders); }
      const c = await client();
      const [books, status] = await Promise.all([
        c.from("books").select("*").order("id").then(ok),
        c.from("book_status").select("*").then(ok)
      ]);
      return books.map(b => {
        const s = status.find(x => x.book_id === b.id) || {};
        const r = s.rented || 0, res = s.reserved || 0;
        return { ...b, rented: r, reserved: res, avail: Math.max(0, b.copies - r - res), next_due: s.next_due || null };
      });
    },
    async saveBook(b) {
      if (!live) {
        const m = load();
        if (b.id) Object.assign(m.books.find(x => x.id === b.id), pick(b));
        else m.books.push({ ...pick(b), id: ++m.seq, pop: 0 });
        return save();
      }
      const c = await client();
      ok(await (b.id ? c.from("books").update(pick(b)).eq("id", b.id) : c.from("books").insert(pick(b))));
    },
    async deleteBook(id) {
      if (!live) { const m = load(); m.books = m.books.filter(x => x.id !== id); m.rentals = m.rentals.filter(r => r.book_id !== id); return save(); }
      ok(await (await client()).from("books").delete().eq("id", id));
    },
    async rentals() {
      if (!live) return load().rentals.filter(r => !r.returned);
      return ok(await (await client()).from("rentals").select("*").eq("returned", false).order("due_date"));
    },
    async addRental(r) {
      if (!live) { const m = load(); m.rentals.push({ id: ++m.seq, returned: false, ...r }); return save(); }
      ok(await (await client()).from("rentals").insert(r));
    },
    async returnRental(id) {
      if (!live) { const m = load(); const r = m.rentals.find(x => x.id === id); if (r) r.returned = true; return save(); }
      ok(await (await client()).from("rentals").update({ returned: true, returned_at: new Date().toISOString() }).eq("id", id));
    },
    async addRequest(r) {
      if (!live) { const m = load(); m.requests.push({ id: ++m.seq, created_at: new Date().toISOString(), ...r }); return save(); }
      ok(await (await client()).from("requests").insert(r));
    },
    async requests() {
      if (!live) return [...load().requests].reverse();
      return ok(await (await client()).from("requests").select("*").order("created_at", { ascending: false }));
    },
    async deleteRequest(id) {
      if (!live) { const m = load(); m.requests = m.requests.filter(x => x.id !== id); return save(); }
      ok(await (await client()).from("requests").delete().eq("id", id));
    },
    async addOrder(o) {
      if (!live) { const m = load(); (m.orders = m.orders || []).push({ id: ++m.seq, created_at: new Date().toISOString(), status: "new", ...o }); return save(); }
      ok(await (await client()).from("orders").insert({ ...o, status: "new" }));
    },
    async orders() {
      if (!live) return [...(load().orders || [])].reverse();
      return ok(await (await client()).from("orders").select("*").order("created_at", { ascending: false }).limit(300));
    },
    async setOrderStatus(id, status) {
      if (!live) { const m = load(); const o = (m.orders || []).find(x => x.id === id); if (o) o.status = status; return save(); }
      ok(await (await client()).from("orders").update({ status }).eq("id", id));
    },
    // canvas → public image URL (Supabase Storage bucket "covers"), or a data URL in demo mode
    async uploadCover(canvas) {
      if (!live) return canvas.toDataURL("image/jpeg", 0.8);
      const c = await client();
      const blob = await new Promise(r => canvas.toBlob(r, "image/jpeg", 0.82));
      const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      ok(await c.storage.from("covers").upload(name, blob, { contentType: "image/jpeg" }));
      return c.storage.from("covers").getPublicUrl(name).data.publicUrl;
    },
    async session() {
      if (!live) return null;
      return ok(await (await client()).auth.getSession()).session;
    },
    async signIn(email, password) {
      ok(await (await client()).auth.signInWithPassword({ email, password }));
    },
    async signOut() { if (live) await (await client()).auth.signOut(); },
    resetDemo() { mem = null; try { localStorage.removeItem("bn-db"); } catch (e) {} }
  };
})();
