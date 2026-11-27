// Script commun : menu, lecture des CSV, tableaux filtrables, API GitHub
const REPO = "elmechtiai-crypto/bureau-etudes-infrastructure";
const GH = "https://github.com/" + REPO;
const API = "https://api.github.com/repos/" + REPO;

const PAGES = [
  ["index.html", "الرئيسية"],
  ["ard.html", "العرض والمنهج"],
  ["awraq.html", "الأوراق"],
  ["qaida.html", "قاعدة المعطيات"],
  ["maktaba.html", "المكتبة"],
  ["amal.html", "العمل المشترك"],
  ["musahama.html", "دليل المساهمة"],
];

const TAGS = {
  "معطى رسمي": "t-official", "حساب": "t-calc", "تقدير": "t-estim", "إسقاط": "t-proj", "غير متوفر": "t-na",
  "مفتوحة": "t-estim", "في طور الإنجاز": "t-official", "منجزة": "t-calc",
  "مبرمج": "t-estim", "منعقد": "t-calc", "ملغى": "t-na",
  "مقترح": "t-na", "مختار": "t-proj", "جمع المعطيات": "t-estim", "ورقة أولى": "t-official",
  "نقاش جماعي": "t-official", "ورقة مراجعة": "t-calc", "معتمدة": "t-calc",
  "أول قراءة": "t-estim", "مبرمجة": "t-proj", "مقروءة": "t-calc", "لاحقا": "t-na",
  "مقترحة": "t-na", "مقترح للنقاش": "t-na",
  "أولى": "t-estim", "أساسية": "t-official", "تكميلية": "t-plain",
  "منجز": "t-calc", "متوقف": "t-na", "غير معروف": "t-na",
};
const STAGES = ["مقترح", "مختار", "جمع المعطيات", "ورقة أولى", "نقاش جماعي", "ورقة مراجعة", "معتمدة"];

// ---------- outils ----------
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  return e;
}
function link(text, href, ext) {
  const a = el("a", null, text);
  a.href = href;
  if (ext) { a.target = "_blank"; a.rel = "noopener"; }
  return a;
}
function tag(val) { return el("span", "tag " + (TAGS[val] || "t-plain"), val); }
function fmtDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  return d.toLocaleDateString("ar-MA", { year: "numeric", month: "long", day: "numeric" });
}
// Lien vers un fichier du depot : .md -> lecteur du site ; URL -> tel quel
function fileHref(val) {
  if (/^https?:\/\//.test(val)) return { href: val, ext: true, label: "الرابط ↗" };
  const p = val.replace(/^\/+/, "");
  if (/\.md$/i.test(p)) return { href: "lire.html?f=" + encodeURIComponent(p), ext: false, label: "قراءة" };
  return { href: GH + "/blob/main/" + p, ext: true, label: "الملف ↗" };
}

// ---------- CSV ----------
function parseCSV(text) {
  text = text.replace(/^﻿/, "");
  const rows = [];
  let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some(v => v.trim() !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some(v => v.trim() !== "")) rows.push(row);
  const head = (rows.shift() || []).map(h => h.trim());
  return { head, data: rows.map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || "").trim()]))) };
}
const _cache = {};
function load(file) {
  if (!_cache[file]) {
    _cache[file] = fetch(file, { cache: "no-cache" })
      .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(parseCSV);
  }
  return _cache[file];
}
function gh(path) {
  return fetch(API + path, { headers: { Accept: "application/vnd.github+json" } })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
}

// ---------- en-tete et pied de page ----------
(function layout() {
  const here = (location.pathname.split("/").pop() || "index.html");
  const header = el("header", "top");
  const w = el("div", "wrap top-in");
  w.appendChild(link("مكتب دراسات البنية التحتية", "index.html")).className = "brand";
  const nav = el("nav", "nav");
  nav.setAttribute("aria-label", "الصفحات");
  PAGES.forEach(([href, label]) => {
    const a = link(label, href);
    if (href === here) a.setAttribute("aria-current", "page");
    nav.appendChild(a);
  });
  nav.appendChild(link("النقاش ↗", GH + "/discussions", true));
  w.appendChild(nav);
  header.appendChild(w);
  document.body.prepend(header);

  const foot = el("footer", "foot");
  const fw = el("div", "wrap foot-in");
  fw.appendChild(el("p", null, "مكتب دراسات البنية التحتية · مسودة للعمل الداخلي، لا تمثل موقفا نهائيا"));
  const p = el("p");
  p.appendChild(link("المستودع على GitHub ↗", GH, true));
  p.append(" · ");
  p.appendChild(link("اقتراح أو ملاحظة ↗", GH + "/discussions/new/choose", true));
  fw.appendChild(p);
  foot.appendChild(fw);
  document.body.appendChild(foot);
})();

// ---------- tableau filtrable ----------
// conf : { file, filters: [col...], tags: [col...], links: [col...], form, title }
function dataTable(root, conf) {
  root.innerHTML = "";
  const bar = el("div", "toolbar");
  const search = el("input");
  search.type = "search"; search.placeholder = "بحث…"; search.setAttribute("aria-label", "بحث");
  bar.appendChild(search);
  const sels = (conf.filters || []).map(col => {
    const s = el("select"); s.dataset.col = col; s.setAttribute("aria-label", col); bar.appendChild(s); return s;
  });
  const count = el("span", "rows");
  bar.appendChild(count);
  const wrap = el("div", "table-wrap");
  const table = el("table", "data");
  wrap.appendChild(table);
  const acts = el("div", "db-actions");
  if (conf.form) acts.appendChild(link("إضافة عبر استمارة ↗", GH + "/issues/new?template=" + conf.form, true)).className = "btn primary";
  acts.appendChild(link("تعديل الملف على GitHub ↗", GH + "/edit/main/" + conf.file, true)).className = "btn";
  const dl = acts.appendChild(link("تحميل الملف (CSV)", conf.file));
  dl.className = "btn"; dl.setAttribute("download", "");
  root.append(bar, wrap, acts);

  let set = { head: [], data: [] };
  function render() {
    const q = search.value.trim().toLowerCase();
    const list = set.data.filter(d =>
      sels.every(s => !s.value || d[s.dataset.col] === s.value) &&
      (!q || Object.values(d).join(" ").toLowerCase().includes(q)));
    table.innerHTML = "";
    const tr = el("tr");
    set.head.forEach(h => tr.appendChild(el("th", null, h)));
    const thead = el("thead"); thead.appendChild(tr); table.appendChild(thead);
    const tbody = el("tbody");
    if (!list.length) {
      const r = el("tr"), td = el("td", "empty",
        set.data.length ? "لا توجد نتائج لهذا البحث." : "لا توجد معطيات بعد. أضف أول سطر عبر الاستمارة أو بتعديل الملف.");
      td.colSpan = Math.max(1, set.head.length);
      r.appendChild(td); tbody.appendChild(r);
    }
    list.forEach(d => {
      const r = el("tr");
      set.head.forEach(h => {
        const td = el("td"), v = d[h];
        if (!v) td.textContent = "—";
        else if ((conf.links || []).includes(h)) { const f = fileHref(v); td.appendChild(link(f.label, f.href, f.ext)); }
        else if ((conf.tags || []).includes(h)) td.appendChild(tag(v));
        else td.textContent = v;
        r.appendChild(td);
      });
      tbody.appendChild(r);
    });
    table.appendChild(tbody);
    count.textContent = set.data.length ? list.length + " من " + set.data.length + " سطر" : "";
  }
  load(conf.file).then(s => {
    set = s;
    sels.forEach(sel => {
      const col = sel.dataset.col;
      const vals = [...new Set(set.data.map(d => d[col]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ar"));
      const o = el("option", null, col + ": الكل"); o.value = ""; sel.appendChild(o);
      vals.forEach(v => { const x = el("option", null, v); x.value = v; sel.appendChild(x); });
      if (!vals.length) sel.hidden = true;
    });
    render();
  }).catch(() => {
    table.innerHTML = "";
    const r = el("tr"), td = el("td", "empty", "تعذر تحميل الملف. افتح الموقع عبر رابطه على الإنترنت.");
    r.appendChild(td); table.appendChild(r);
  });
  search.addEventListener("input", render);
  sels.forEach(s => s.addEventListener("change", render));
}

// ---------- onglets ----------
// tabs(root, [{ id, label, build(panel) }])
function tabs(root, list) {
  const bar = el("div", "tabs");
  bar.setAttribute("role", "tablist");
  const panel = el("div", "tab-panel");
  root.append(bar, panel);
  const btns = list.map(t => {
    const b = el("button", "tab", t.label);
    b.setAttribute("role", "tab");
    b.addEventListener("click", () => show(t.id));
    bar.appendChild(b);
    return b;
  });
  function show(id) {
    list.forEach((t, i) => {
      const on = t.id === id;
      btns[i].classList.toggle("on", on);
      btns[i].setAttribute("aria-selected", on);
    });
    panel.innerHTML = "";
    list.find(t => t.id === id).build(panel);
    if (history.replaceState) history.replaceState(null, "", "#" + id);
  }
  const h = location.hash.slice(1);
  show(list.some(t => t.id === h) ? h : list[0].id);
}
