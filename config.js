// BookNook / Номын тавиур — settings. Edit these values, then redeploy.
window.BN_CONFIG = {
  // Supabase project (Settings → API). Leave both empty to run in demo mode:
  // sample books, and every change is saved only in the current browser.
  SUPABASE_URL: "https://axedxxetfylmpiufjdlw.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_8etSWfNPoTrfxJo-0RFfSA_oevETwdP",


  // Leave empty to hide the phone number everywhere; type it in later to show it
  PHONE: "",
  MESSENGER: "https://m.me/61597272361237",
  FACEBOOK: "https://www.facebook.com/profile.php?id=61597272361237",

  // Refundable deposit per book (₮)
  DEPOSIT: 30000,

  // Monthly plans section ("Багц"): false = hidden, true = shown
  SHOW_PLANS: false,

  // Shown on the last checkout step
  BANK: { name_mn: "Хаан банк", name_en: "Khan Bank", account: "5251544970", holder: "Бадмаараг" },

  // Three pickup points in the city centre (add addr_* or hours if you want them shown)
  PICKUP_POINTS: [
    { mn: "Макс молл", en: "Max Mall shopping centre", addr_mn: "Баруун 4 зам", addr_en: "West 4-way junction", hours: "" },
    { mn: "Төв шуудан", en: "Central Post Office", addr_mn: "", addr_en: "", hours: "" },
    { mn: "Хархорум плаза", en: "Kharkhorum Plaza", addr_mn: "", addr_en: "", hours: "" }
  ],

  // Days customers can choose for pickup or delivery (1 = tomorrow). You call them to agree the time.
  PICKUP_DAYS: { from: 1, to: 7 },

  // Unpaid ("Шинэ") orders are cancelled after this many hours and stop holding their books.
  // If you change it, change "24 hours" in the book_status view in supabase.sql too.
  UNPAID_CANCEL_HOURS: 24
};
