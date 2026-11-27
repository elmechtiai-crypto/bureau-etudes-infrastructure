// Mini-site du bureau : visionneuse, sujets, base de donnees (CSV)
const REPO = "elmechtiai-crypto/bureau-etudes-infrastructure";
const GH = "https://github.com/" + REPO;
const SLIDES = 11;

const TABLES = {
  indicateurs: { file: "data/indicateurs.csv", f1: "القطاع", f2: "الوضع", tag: "الوضع", link: "رابط المصدر", form: "indicateur.yml" },
  projets: { file: "data/projets.csv", f1: "القطاع", f2: "الحالة", tag: "الوضع", link: "رابط المصدر", form: "projet.yml" },
  lectures: { file: "data/lectures.csv", f1: "النوع", f2: "الحالة", tag: "الحالة", link: "البطاقة", form: "fiche.yml" },
};

const TAGS = {
  "معطى رسمي": "t-official", "حساب": "t-calc", "تقدير": "t-estim", "إسقاط": "t-proj", "غير متوفر": "t-na",
};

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

const cache = {};
async function load(file) {
  if (!cache[file]) {
    cache[file] = fetch(file, { cache: "no-cache" }).then(r => {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    }).then(parseCSV);
  }
  return cache[file];
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

// ---------- Visionneuse ----------
(function viewer() {
  const img = document.getElementById("slide");
  const count = document.getElementById("count");
  const prev = document.getElementById("prev");
  const next = document.getElementById("next");
  const thumbs = document.getElementById("thumbs");
  let cur = 1;
  const btns = [];
  for (let i = 1; i <= SLIDES; i++) {
    const b = el("button");
    b.setAttribute("aria-label", "الشريحة " + i);
    const t = el("img");
    t.src = "assets/slides/s" + i + ".jpg";
    t.alt = "";
    t.loading = "lazy";
    b.appendChild(t);
    b.addEventListener("click", () => go(i));
    thumbs.appendChild(b);
    btns.push(b);
  }
  function go(n) {
    cur = Math.min(SLIDES, Math.max(1, n));
    img.src = "assets/slides/s" + cur + ".jpg";
    img.alt = "الشريحة " + cur;
    count.textContent = cur + " / " + SLIDES;
    prev.disabled = cur === 1;
    next.disabled = cur === SLIDES;
    btns.forEach((b, i) => b.classList.toggle("on", i + 1 === cur));
    btns[cur - 1].scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  prev.addEventListener("click", () => go(cur - 1));
  next.addEventListener("click", () => go(cur + 1));
  document.addEventListener("keydown", e => {
    if (e.target.closest("input, select, textarea")) return;
    const r = document.getElementById("ard").getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    if (e.key === "ArrowLeft") go(cur + 1);
    if (e.key === "ArrowRight") go(cur - 1);
  });
  // glissement tactile (RTL : glisser vers la droite = suivante)
  let x0 = null;
  img.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; }, { passive: true });
  img.addEventListener("touchend", e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) go(cur + (dx > 0 ? 1 : -1));
    x0 = null;
  });
  for (let i = 2; i <= SLIDES; i++) new Image().src = "assets/slides/s" + i + ".jpg";
  go(1);
})();

// ---------- Sujets ----------
(async function topics() {
  const box = document.getElementById("topics");
  try {
    const { data } = await load("data/sujets.csv");
    box.innerHTML = "";
    const cats = [...new Set(data.map(d => d["الفئة"]))];
    cats.forEach((c, k) => {
      const col = el("div", "cat c" + (k % 5));
      col.appendChild(el("h3", null, c));
      data.filter(d => d["الفئة"] === c).forEach(d => {
        const t = el("div", "topic");
        t.appendChild(el("div", null, d["الموضوع"]));
        const m = el("div", "meta");
        const n = parseInt(d["توفر المعطيات"], 10) || 0;
        const dots = el("span", "dots d" + Math.min(3, Math.max(1, n)));
        dots.title = ["", "صعبة المنال", "جزئية", "عمومية ومتاحة"][n] || "";
        m.appendChild(dots);
        m.appendChild(el("span", null, d["الحالة"]));
        t.appendChild(m);
        col.appendChild(t);
      });
      box.appendChild(col);
    });
  } catch (e) {
    box.innerHTML = "";
    box.appendChild(el("p", "empty", "تعذر تحميل قائمة المواضيع."));
  }
})();

// ---------- Base de donnees ----------
(function db() {
  const table = document.getElementById("table");
  const search = document.getElementById("search");
  const f1 = document.getElementById("filter1");
  const f2 = document.getElementById("filter2");
  const rows = document.getElementById("rows");
  const add = document.getElementById("add");
  const edit = document.getElementById("edit");
  const dl = document.getElementById("dl");
  let cur = "indicateurs", set = { head: [], data: [] };

  function fillSelect(sel, col, label) {
    sel.innerHTML = "";
    if (!col || !set.head.includes(col)) return;
    const vals = [...new Set(set.data.map(d => d[col]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ar"));
    const o = el("option", null, label + ": الكل");
    o.value = "";
    sel.appendChild(o);
    vals.forEach(v => { const x = el("option", null, v); x.value = v; sel.appendChild(x); });
    sel.dataset.col = col;
  }

  function cellContent(td, col, val, conf) {
    if (!val) { td.textContent = "—"; return; }
    if (col === conf.link) {
      const url = /^https?:\/\//.test(val) ? val : GH + "/blob/main/" + val.replace(/^\/+/, "");
      const a = el("a", null, /^https?:/.test(val) ? "الرابط ↗" : "البطاقة ↗");
      a.href = url; a.target = "_blank"; a.rel = "noopener";
      td.appendChild(a);
      return;
    }
    if (col === conf.tag) {
      td.appendChild(el("span", "tag " + (TAGS[val] || "t-plain"), val));
      return;
    }
    td.textContent = val;
  }

  function render() {
    const conf = TABLES[cur];
    const q = search.value.trim().toLowerCase();
    const v1 = f1.value, v2 = f2.value;
    const list = set.data.filter(d =>
      (!v1 || d[f1.dataset.col] === v1) &&
      (!v2 || d[f2.dataset.col] === v2) &&
      (!q || Object.values(d).join(" ").toLowerCase().includes(q)));
    table.innerHTML = "";
    const thead = el("thead"), tr = el("tr");
    set.head.forEach(h => tr.appendChild(el("th", null, h)));
    thead.appendChild(tr);
    table.appendChild(thead);
    const tbody = el("tbody");
    if (!list.length) {
      const r = el("tr"), td = el("td", "empty",
        set.data.length ? "لا توجد نتائج لهذا البحث." : "لا توجد معطيات بعد. أضف أول سطر عبر الاستمارة أو بتعديل الملف.");
      td.colSpan = Math.max(1, set.head.length);
      r.appendChild(td); tbody.appendChild(r);
    }
    list.forEach(d => {
      const r = el("tr");
      set.head.forEach(h => { const td = el("td"); cellContent(td, h, d[h], conf); r.appendChild(td); });
      tbody.appendChild(r);
    });
    table.appendChild(tbody);
    rows.textContent = set.data.length ? list.length + " من " + set.data.length + " سطر" : "";
  }

  async function show(name) {
    cur = name;
    const conf = TABLES[name];
    document.querySelectorAll(".tab").forEach(t => {
      const on = t.dataset.tab === name;
      t.classList.toggle("on", on);
      t.setAttribute("aria-selected", on);
    });
    add.href = GH + "/issues/new?template=" + conf.form;
    edit.href = GH + "/edit/main/" + conf.file;
    dl.href = conf.file;
    search.value = "";
    try {
      set = await load(conf.file);
    } catch (e) {
      set = { head: ["تنبيه"], data: [] };
      table.innerHTML = "";
      const tr = el("tr"), td = el("td", "empty", "تعذر تحميل الملف. افتح الموقع عبر رابطه على الإنترنت.");
      tr.appendChild(td); table.appendChild(tr);
      rows.textContent = "";
      f1.innerHTML = ""; f2.innerHTML = "";
      return;
    }
    fillSelect(f1, conf.f1, conf.f1);
    fillSelect(f2, conf.f2, conf.f2);
    render();
  }

  document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => show(t.dataset.tab)));
  search.addEventListener("input", render);
  f1.addEventListener("change", render);
  f2.addEventListener("change", render);
  show("indicateurs");
})();
