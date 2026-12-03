const app = document.getElementById("app");
const VERDICT = { that: "Đã xác thực", don: "Lời đồn", chuaro: "Chưa rõ" };
const CLAIM = { chac: "Có bằng chứng", truyenthong: "Chép về sau", truyenthuyet: "Truyền thuyết", tranhcai: "Còn tranh cãi" };
const SRC_TYPE = { goc: "Sử liệu gốc", nghiencuu: "Nghiên cứu", baochi: "Báo chí, bảo tàng", bachkhoa: "Bách khoa" };
const dmy = d => { const [y, m, day] = d.split("-").map(Number); return `ngày ${day} tháng ${m} năm ${y}`; };
const elink = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`;
// Errors are reported as public GitHub issues, so the reader needs no account here and nothing personal is sent by the page.
const reportUrl = c => `https://github.com/johnny163412/nhat-ky-tham-hiem/issues/new?${new URLSearchParams({ title: `Báo lỗi: ${c.title}`,
  body: `Bài: ${location.origin}${location.pathname}#/c/${c.id}\n\nCâu hoặc chi tiết bị sai:\n\nVì sao sai, nguồn nào cho thấy điều đó:\n` })}`;
let cards = [];

// Stories the reader has opened, kept only in this browser.
const SEEN_KEY = "nhatky-da-doc";
const seen = new Set((() => { try { return JSON.parse(localStorage.getItem(SEEN_KEY)) || []; } catch { return []; } })());
function markSeen(id) {
  if (seen.has(id)) return false;
  seen.add(id);
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen])); } catch { /* private mode: progress lasts this visit only */ }
  return true;
}

// Reading streak: consecutive local days with a story opened. A 7-day run earns a freeze (max 2) that forgives one missed day.
const STREAK_KEY = "nhatky-chuoi";
const dayNo = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const nextStreak = (s, today) => {
  const gap = today - s.last;
  if (gap === 0) return s;
  const kept = gap === 1 || (gap === 2 && s.freeze > 0);
  const n = kept ? s.n + 1 : 1, freeze = Math.min(2, (gap === 2 && kept ? s.freeze - 1 : s.freeze) + (n % 7 === 0 ? 1 : 0));
  return { last: today, n, best: Math.max(s.best, n), freeze };
};
const liveStreak = s => { const gap = dayNo() - s.last; return gap <= 1 || (gap === 2 && s.freeze > 0) ? s.n : 0; };
console.assert(nextStreak({ last: 10, n: 6, best: 6, freeze: 0 }, 11).freeze === 1 && nextStreak({ last: 10, n: 3, best: 5, freeze: 1 }, 12).n === 4
  && nextStreak({ last: 10, n: 3, best: 5, freeze: 0 }, 12).n === 1 && nextStreak({ last: 10, n: 3, best: 5, freeze: 0 }, 10).n === 3, "nextStreak");
let streak = (() => { try { return JSON.parse(localStorage.getItem(STREAK_KEY)); } catch { return null; } })() || { last: 0, n: 0, best: 0, freeze: 0 };
const saveStreak = () => { try { localStorage.setItem(STREAK_KEY, JSON.stringify(streak)); } catch { /* private mode */ } };

const esc = s =>String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const yearText = y => (y < 0 ? `${-y} TCN` : `năm ${y}`);
const wikiUrl = w => { const [lang, t] = w.split(/:(.*)/); return `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(t)}`; };


// Same page for everyone on a given day: a story dated within 3 days of today ("on this day"),
// else stable id order indexed by the local calendar day.
const dayOfYear = md => { const [m, d] = md.split("-").map(Number); return dayNo(new Date(2000, m - 1, d)) - dayNo(new Date(2000, 0, 1)); };
function todayCard(now = new Date()) {
  const t = dayOfYear(`${now.getMonth() + 1}-${now.getDate()}`);
  const dist = c => { const x = Math.abs(dayOfYear(c.date) - t); return Math.min(x, 366 - x); };
  const byId = [...cards].sort((x, y) => x.id.localeCompare(y.id));
  const near = byId.filter(c => c.date && dist(c) <= 3).sort((x, y) => dist(x) - dist(y))[0];
  if (near) { const [m, d] = near.date.split("-").map(Number); return { card: near, label: `${dist(near) ? "Tuần này" : "Ngày này"} năm xưa · ${d}/${m}/${near.year < 0 ? `${-near.year} TCN` : near.year}` }; }
  return { card: byId[dayNo(now) % byId.length], label: `Trang hôm nay · ${now.getDate()}/${now.getMonth() + 1}` };
}

const nearToday = (c, days = 7, now = new Date()) => {
  if (!c.date) return false;
  const x = Math.abs(dayOfYear(c.date) - dayOfYear(`${now.getMonth() + 1}-${now.getDate()}`));
  return Math.min(x, 366 - x) <= days;
};

// "Years ago" on a log scale, so 20,000 years of prehistory and the last century both get room. 0 = oldest, 1 = now.
const NOW_Y = new Date().getFullYear(), AGE_MAX = Math.log(22000);
const agePos = y => Math.min(1, Math.max(0, 1 - Math.log(NOW_Y - y + 10) / AGE_MAX));
const posYear = p => Math.round(NOW_Y + 10 - Math.exp((1 - p) * AGE_MAX));
console.assert(Math.abs(posYear(agePos(1288)) - 1288) <= 1 && Math.abs(posYear(agePos(-2560)) + 2560) <= 1, "agePos/posYear must invert");
const ANCHORS = [[-2560, "Kim tự tháp Giza"], [1010, "Dời đô về Thăng Long"], [1969, "Apollo 11"]];
const agoText = y => `cách nay khoảng ${(NOW_Y - y).toLocaleString("vi")} năm`;
const miniTimeline = c => `<figure class="mini-tl" aria-label="${esc(yearText(c.year))}, ${agoText(c.year)}">
  <div class="mini-tl-bar" aria-hidden="true">${ANCHORS.map(([y, t]) => `<span class="mini-tl-anchor" style="left:${(agePos(y) * 100).toFixed(1)}%"><i></i><small>${esc(t)}<br>${yearText(y).replace("năm ", "")}</small></span>`).join("")}
    <span class="mini-tl-here" style="left:${(agePos(c.year) * 100).toFixed(1)}%"><b>${yearText(c.year).replace("năm ", "")}</b></span></div>
  <figcaption>${yearText(c.year)}, ${agoText(c.year)}</figcaption>
</figure>`;

// Three stories to read next: nearest place, same kind nearest in time, then nearest in time. Unread ones first.
const km = (a, b) => { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
function nextReads(c) {
  const out = [], by = (label, f, keep = () => true) => {
    const x = cards.filter(o => o.id !== c.id && !out.some(([, p]) => p === o) && keep(o)).sort((a, b) => seen.has(a.id) - seen.has(b.id) || f(a) - f(b))[0];
    if (x) out.push([label, x]);
  };
  by("Gần nơi này", o => km(c, o));
  by(`Cũng là chuyện ${KINDS[c.kind][0].toLowerCase()}`, o => Math.abs(o.year - c.year), o => o.kind === c.kind);
  by("Cùng thời", o => Math.abs(o.year - c.year));
  return out;
}

// Journal and passport pages sit in the same double rule and engraved corners as the map.
const folio = html => `<div class="folio">${["tl", "tr", "bl", "br"].map(k => `<i class="corner ${k}" aria-hidden="true"></i>`).join("")}${html}</div>`;

function renderFeed() {
  const { card: t, label } = todayCard(), s = liveStreak(streak), readToday = streak.last === dayNo();
  app.innerHTML = folio(`<h1 class="sr-only">Nhật ký các câu chuyện</h1><a class="today" href="#/c/${esc(t.id)}">
      <span class="today-ribbon">${esc(label)}</span>
      ${s ? `<span class="streak">${readToday ? `Đã đi ${s} ngày liền` : `Lật một trang hôm nay để giữ chuỗi ${s} ngày`}</span>` : ""}
      <span class="meta">${KINDS[t.kind][0]} · ${yearText(t.year)} · ${esc(t.place)}</span>
      <strong>${esc(t.title)}</strong>
      <span>${esc(t.teaser)}</span>
      <span class="today-go">${seen.has(t.id) ? "Đã đọc, đọc lại →" : "Lật trang này →"}</span>
    </a>
    <label class="search"><span class="sr-only">Tìm chuyện</span><input type="search" data-search placeholder="Tìm theo tên chuyện, nơi, nhân vật, năm..." autocomplete="off"></label>
    <p class="search-none" hidden>Không thấy chuyện nào khớp. Thử gõ ít chữ hơn, hoặc gõ không dấu.</p>
    <ul class="feed">${cards.map(c => `
    <li data-id="${esc(c.id)}"><a class="page" href="#/c/${esc(c.id)}">
      <span class="stamp ${c.verdict}">${VERDICT[c.verdict]}</span>
      <img class="sketch" src="${pic(c.images[0], true)}" alt="" loading="lazy">
      <div class="meta">${yearText(c.year)} · ${esc(c.place)} · ${readMins(c)} phút đọc</div>
      <h2>${esc(c.title)}</h2>
      <p>${esc(c.teaser)}</p>
    </a></li>`).join("")}</ul>`);
  const box = app.querySelector("[data-search]"), none = app.querySelector(".search-none");
  let hay;
  box.oninput = () => {
    hay ||= new Map(cards.map(c => [c.id, fold([c.title, c.teaser, c.place, yearText(c.year), ...(c.people || []).map(p => p.name), unmark(c.story.join(" "))].join(" ").replace(/\s+/g, " "))]));
    // the whole phrase, not each word: Vietnamese syllables are short, so "dang" alone would match every "đang"
    const q = fold(box.value).trim().replace(/\s+/g, " ");
    let shown = 0;
    app.querySelectorAll(".feed li").forEach(li => { const ok = hay.get(li.dataset.id).includes(q); li.hidden = !ok; shown += ok; });
    none.hidden = shown > 0;
  };
}
// Search ignores tone marks and case, so "bach dang" finds "Bạch Đằng".
const fold = s => s.toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/\p{M}/gu, "");
console.assert(fold("Bạch Đằng 1288") === "bach dang 1288");

// Commons serves a resized copy of any file through Special:FilePath.
const commons = (f, w) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f.replace(/^File:/, ""))}${w ? `?width=${w}` : ""}`;
// Copies in img/ (made by fetch_images.py) load faster and do not hit Commons rate limits.
const pic = (im, small) => im.img ? `img/${im.img}${small ? "-s" : ""}.webp` : commons(im.file, small ? 500 : 960);
// width/height from Commons (stored in cards.json) reserve the space, so text does not jump when the image arrives.
// Museum-style label: a replica or a later imagining is said so, and objects get their collection data.
const AUTH = { bansao: "Bản sao", phucdung: "Phục dựng", doisau: "Hình dung đời sau" };
const objLabel = o => { const t = [o.what, o.date, o.material, o.where, o.inv && `số hiệu ${o.inv}`].filter(Boolean).map(esc).join(" · ");
  return t ? `<span class="obj">${o.url ? `<a href="${esc(o.url)}" target="_blank" rel="noopener">${t}</a>` : t}</span>` : ""; };
const credit = im => `<a href="https://commons.wikimedia.org/wiki/${encodeURIComponent(im.file)}" target="_blank" rel="noopener">${esc(im.credit)}</a>${im.licenseUrl ? ` (<a href="${esc(im.licenseUrl)}" target="_blank" rel="noopener">giấy phép</a>, đã chuyển sang WebP)` : ""}`;
const figure = im => `<figure class="fig">
  <button type="button" class="zoom" data-file="${esc(im.file)}" aria-label="Phóng to ảnh: ${esc(im.alt || im.caption)}"><span class="mount"><img class="sketch${im.color ? " true-color" : ""}" src="${pic(im)}" alt="${esc(im.alt || im.caption)}" width="${im.w || ""}" height="${im.h || ""}"${im.w ? ` style="aspect-ratio:${im.w}/${im.h}"` : ""} loading="lazy"></span>${im.auth ? `<span class="auth">${AUTH[im.auth]}</span>` : ""}</button>
  <figcaption>${esc(im.caption)} ${im.obj ? objLabel(im.obj) : ""} ${credit(im)}</figcaption>
</figure>`;

const readMins = c => Math.max(1, Math.round(c.story.join(" ").split(/\s+/).length / 200)); // ~200 Vietnamese syllables a minute

// Glossary notes: the first use of each term in a story becomes a tappable word with a margin note.
let GLOSS = {};
const isWordChar = ch => /[\p{L}\p{N}]/u.test(ch || " ");
function gloss(html, terms, used) {
  const hits = [];
  for (const t of terms) {
    if (used.has(t)) continue;
    const e = esc(t);
    for (let k = html.indexOf(e); k >= 0; k = html.indexOf(e, k + 1)) {
      if (isWordChar(html[k - 1]) || isWordChar(html[k + e.length]) || hits.some(([s, l]) => k < s + l && s < k + e.length)) continue;
      hits.push([k, e.length, t]); used.add(t); break;
    }
  }
  for (const [k, l, t] of hits.sort((x, y) => y[0] - x[0]))
    html = `${html.slice(0, k)}<button type="button" class="gloss" aria-expanded="false">${html.slice(k, k + l)}</button><span class="gloss-note" role="note" hidden>${esc(GLOSS[t])}</span>${html.slice(k + l)}`;
  return html;
}
console.assert((GLOSS = { ab: "x" }, gloss("abc ab", ["ab"], new Set())).startsWith("abc <button") && gloss("cab", ["ab"], new Set()) === "cab", "gloss");
GLOSS = {};

// Pull quote goes just before the section it comes from (or after the opening section), so it teases what is next.
const pullSpot = c => {
  const s = c.pull ? c.story.findIndex(p => !p.startsWith("## ") && p.includes(c.pull)) : -1;
  if (s < 0) return -1;
  const heads = c.story.flatMap((p, i) => (p.startsWith("## ") ? [i] : []));
  const before = heads.filter(i => i <= s).pop();
  return before > 0 ? before : heads.find(i => i > s) ?? -1;
};

// images[0] is the frontispiece above the story; image k sits under section heading k (k >= 1); extras close the story.
// "[3]" in a story paragraph points to source 3. The number is drawn by CSS, so text helpers and read-aloud never see it.
const unmark = s => s.replace(/ ?\[\d+\]/g, "");
const footnotes = h => h.replace(/ ?\[(\d+)\]/g, (_, n) => `<button type="button" class="fn" data-n="${n}" aria-label="Nguồn ${n}"></button>`); // a button, not #src-n: the hash is the router
function storyBody(c) {
  const imgs = c.images || [], used = new Set(), terms = Object.keys(GLOSS).sort((a, b) => b.length - a.length), at = pullSpot(c);
  const met = new Set(), inked = { n: 0 };
  let h = 0;
  const html = c.story.map((p, i) => {
    const quote = i === at ? `<blockquote class="pull">${esc(c.pull)}</blockquote>` : "";
    if (!p.startsWith("## ")) return quote + `<p>${i ? inkNumbers(people(gloss(footnotes(esc(p)), terms, used), c.people, met), inked) : esc(unmark(p))}</p>` // keep the drop cap paragraph plain
      + imgs.filter(im => im.at === i).map(figure).join(""); // extra pictures sit after the paragraph they illustrate
    const im = h ? imgs[h] : null; h++;
    const aside = h === 2 && c.fact ? factBox(c) : "";
    return aside + quote + `<div class="divider" aria-hidden="true"><i></i>${glyph(c.kind)}<i></i></div><h2>${esc(p.slice(3))}</h2>${im ? figure(im) : ""}`;
  }).join("");
  return html + (h < 2 && c.fact ? factBox(c) : "") + imgs.slice(Math.max(h, 1)).filter(im => im.at == null).map(figure).join("");
}
const factBox = c => `<aside class="fact"><strong>Bạn có biết?</strong> ${esc(c.fact.replace(/^Bạn có biết[,:]?\s*/i, ""))}${c.fact_src ? ` <a href="${esc(c.fact_src)}" target="_blank" rel="noopener">Nguồn</a>` : ""}</aside>`;
// Apply f to the text between tags, skipping text inside glossary buttons and notes.
const outsideTags = (html, f) => { let depth = 0; return html.split(/(<[^>]+>)/).map(part => {
  if (part.startsWith("<")) { if (/^<(button|span)\b/.test(part)) depth++; else if (/^<\/(button|span)>/.test(part)) depth--; return part; }
  return depth ? part : f(part);
}).join(""); };
// The first mention of each main person becomes a button that opens a small card from Wikipedia.
const people = (html, list, met) => !list?.length ? html : outsideTags(html, t => {
  for (const pp of list) {
    const n = esc(pp.name), k = t.indexOf(n);
    if (met.has(pp.name) || k < 0 || isWordChar(t[k - 1]) || isWordChar(t[k + n.length])) continue;
    met.add(pp.name);
    t = `${t.slice(0, k)}<button type="button" class="person" data-wiki="${esc(pp.wiki)}" aria-expanded="false">${n}</button><span class="person-card" hidden></span>${t.slice(k + n.length)}`;
    break; // one per text run keeps indexes simple; later runs pick up the rest
  }
  return t;
});
// Key numbers (thousands like 1.700, or a number with a unit) get a red ink underline drawn when they scroll into view. At most 5 per story.
const KEY_NUM = /\d{1,3}(?:\.\d{3})+(?:,\d+)?(?:\s(?:km|m|kg|tấn|người|con|chiếc|năm|dặm))?|\d+(?:,\d+)?\s?(?:km³|km|kg|tấn|%|m)(?![\p{L}])/gu;
const inkNumbers = (html, inked) => outsideTags(html, t => t.replace(KEY_NUM, m => (inked.n++ < 5 ? `<span class="ink-num">${m}</span>` : m)));
console.assert(inkNumbers("dài 1.700 m, năm 1288, 43 km", { n: 0 }) === 'dài <span class="ink-num">1.700 m</span>, năm 1288, <span class="ink-num">43 km</span>', "inkNumbers");

// --- reading aids: ink progress line, resume where you left off, listen with the device's Vietnamese voice ---
const progress = document.getElementById("progress"), POS_KEY = "nhatky-cho-doc";
const readPos = (() => { try { return JSON.parse(localStorage.getItem(POS_KEY)) || {}; } catch { return {}; } })();
let reading = null, locMap = null, routeMap = null, posTimer, endObs;
addEventListener("scroll", () => {
  if (!reading) return;
  const art = app.querySelector(".story"); if (!art) return;
  const r = art.getBoundingClientRect(), done = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
  progress.style.transform = `scaleX(${done})`;
  clearTimeout(posTimer);
  posTimer = setTimeout(() => {
    if (!reading) return;
    const k = reading.marks.findIndex(el => el.getBoundingClientRect().top > 80);
    if (reading.end.getBoundingClientRect().top < innerHeight) delete readPos[reading.id]; // finished
    else if (k >= 3) readPos[reading.id] = k - 1; // the jump to the top on opening must not erase the saved place
    else return;
    try { localStorage.setItem(POS_KEY, JSON.stringify(readPos)); } catch {}
  }, 400);
}, { passive: true });

const plainText = el => { const x = el.cloneNode(true); x.querySelectorAll(".gloss-note, .person-card").forEach(n => n.remove()); return x.textContent; };
// Prefer neural voices (Edge's "HoaiMy/NamMinh Online (Natural)", Apple's Premium/Enhanced) over the robotic compact ones.
const voiceRank = v => (/natural|online|neural/i.test(v.name) ? 3 : /premium|enhanced|nâng cao/i.test(v.name) ? 2 : 1);
const viVoice = () => speechSynthesis.getVoices().filter(v => /^vi/i.test(v.lang)).sort((a, b) => voiceRank(b) - voiceRank(a))[0];
// Split at . ! ? … followed by a space, so "1.700" stays whole.
const sentences = t => [...t.matchAll(/\S.*?(?:[.!?…]+["”’»)]*(?=\s|$)|$)/gs)].map(m => [m.index, m.index + m[0].length]);
console.assert(sentences("Dài 1.700 m. Hết!").length === 2, "sentences");
// Range over an element's text, skipping glossary notes (the same text plainText() reads).
function textRange(el, start, end) {
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: n => (n.parentElement.closest(".gloss-note, .person-card") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  const r = document.createRange(); let pos = 0, n, started = false;
  while ((n = w.nextNode())) {
    if (!started && start < pos + n.length) { r.setStart(n, start - pos); started = true; }
    if (started && end <= pos + n.length) { r.setEnd(n, end - pos); return r; }
    pos += n.length;
  }
  return null;
}
const RATE_KEY = "nhatky-toc-do", RATES = [.8, .95, 1.2];
let rateIx = (() => { try { const i = RATES.indexOf(Number(localStorage.getItem(RATE_KEY))); return i < 0 ? 1 : i; } catch { return 1; } })();
const hiLite = r => { if (!window.Highlight || !CSS.highlights) return; if (r) CSS.highlights.set("doc", new Highlight(r)); else CSS.highlights.delete("doc"); };
let narration = null; // the recorded reading now playing, paused when the page changes
function setupListen(btn, speedBtn, parts, id) {
  const speech = "speechSynthesis" in window, deviceVoice = () => speech && viVoice();
  // one utterance per sentence: long ones get cut off in some browsers, and the sentence being read can be highlighted
  const queue = parts.flatMap(el => { const t = plainText(el); return sentences(t).map(([a, b]) => ({ el, a, b, text: t.slice(a, b) })); });
  let i = 0, state = "idle", rec = null; // rec: the story recorded with Linh by make_audio.py
  const show = () => { btn.hidden = speedBtn.hidden = !rec && !deviceVoice(); }; // no Vietnamese voice at all: reading Vietnamese with another voice is unlistenable
  show(); if (speech) speechSynthesis.onvoiceschanged = show;
  fetch(`audio/${encodeURIComponent(id)}.json`).then(r => (r.ok ? r.json() : null)).then(d => {
    // use it only if it reads exactly the sentences on the page, and the device has no better (neural or premium) voice
    if (!d || d.s.length !== queue.length || d.s.some(([t], k) => t !== queue[k].text) || voiceRank(deviceVoice() || { name: "" }) > 1) return;
    rec = new Audio(); rec.preload = "none"; rec.src = `audio/${encodeURIComponent(id)}.m4a`; show();
    rec.ontimeupdate = () => {
      let k = 0; while (k + 1 < d.s.length && d.s[k + 1][1] <= rec.currentTime) k++;
      if (k === i && parts.some(p => p.classList.contains("speaking"))) return;
      if (queue[k].el !== queue[i]?.el || !i) queue[k].el.scrollIntoView({ behavior: "smooth", block: "center" });
      i = k; mark(queue[k]);
    };
    rec.onended = () => { state = "idle"; i = 0; mark(null); label(); };
    rec.onerror = () => { // offline or blocked: fall back to the device voice from the same sentence
      rec = null; show();
      if (state === "play" && deviceVoice()) speak(); else { state = "idle"; label(); }
    };
  }).catch(() => {});
  const label = () => { btn.textContent = state === "play" ? "❚❚ Tạm dừng" : state === "pause" ? "▶ Nghe tiếp" : "▶ Nghe kể"; };
  const speedLabel = () => { speedBtn.textContent = `Tốc độ ${String(RATES[rateIx] / .95).slice(0, 4).replace(".", ",")}×`; };
  const mark = q => { parts.forEach(p => p.classList.toggle("speaking", p === q?.el)); hiLite(q && textRange(q.el, q.a, q.b)); };
  const speak = () => {
    if (state !== "play") return;
    if (i >= queue.length) { state = "idle"; i = 0; mark(null); return label(); }
    const q = queue[i], u = new SpeechSynthesisUtterance(q.text);
    u.voice = viVoice(); u.lang = "vi-VN"; u.rate = RATES[rateIx];
    u.onend = () => { if (state === "play") { i++; speak(); } };
    if (!queue[i - 1] || queue[i - 1].el !== q.el) q.el.scrollIntoView({ behavior: "smooth", block: "center" });
    mark(q); speechSynthesis.speak(u);
  };
  btn.onclick = () => {
    if (rec) {
      if (state === "play") { state = "pause"; rec.pause(); }
      else { state = "play"; narration = rec; rec.playbackRate = RATES[rateIx] / .95; rec.play().catch(e => e.name !== "AbortError" && rec?.onerror()); }
      return label();
    }
    if (state === "play") { state = "pause"; speechSynthesis.cancel(); } else { state = "play"; speechSynthesis.cancel(); speak(); }
    label();
  };
  speedBtn.onclick = () => {
    rateIx = (rateIx + 1) % RATES.length; speedLabel();
    try { localStorage.setItem(RATE_KEY, RATES[rateIx]); } catch {}
    if (rec) rec.playbackRate = RATES[rateIx] / .95; // the device voice's middle speed is the recording's normal speed
    else if (state === "play") { speechSynthesis.cancel(); speak(); } // restart the current sentence at the new speed
  };
  speedLabel();
}

// Pictures develop like a photo in a tray: they fade in from blurred sepia once loaded (CSS waits for .ready).
document.documentElement.classList.add("fade-pics");
document.addEventListener("load", e => { if (e.target.classList?.contains("sketch")) e.target.classList.add("ready"); }, true);
document.addEventListener("error", e => { if (e.target.classList?.contains("sketch")) e.target.classList.add("ready"); }, true);
addEventListener("keydown", e => { if (e.key === "Escape" && !lightbox.open && document.body.classList.contains("focus")) app.querySelector("[data-focus]")?.click(); });

// Person card: Wikipedia's page summary (picture, one-line description, first sentences), fetched on first open.
async function openPerson(btn) {
  const card = btn.nextElementSibling, open = btn.getAttribute("aria-expanded") !== "true";
  btn.setAttribute("aria-expanded", open); card.hidden = !open;
  if (!open || card.dataset.loaded) return;
  card.dataset.loaded = "1"; card.textContent = "Đang mở hồ sơ…";
  const [lang, title] = btn.dataset.wiki.split(/:(.*)/);
  try {
    const r = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`);
    const d = await r.json(), first = (d.extract || "").split(/(?<=\.)\s/).slice(0, 2).join(" ");
    card.innerHTML = `${d.thumbnail ? `<img src="${esc(d.thumbnail.source)}" alt="" loading="lazy">` : ""}<strong>${esc(d.title)}</strong>${d.description ? `<small>${esc(d.description)}</small>` : ""}<span>${esc(first)}</span><a href="${esc(d.content_urls?.desktop?.page || wikiUrl(btn.dataset.wiki))}" target="_blank" rel="noopener">Wikipedia →</a>`;
  } catch { card.innerHTML = `<a href="${wikiUrl(btn.dataset.wiki)}" target="_blank" rel="noopener">Xem trên Wikipedia →</a>`; }
}

// Lightbox, glossary notes: one delegated handler for every story view.
const lightbox = document.getElementById("lightbox");
app.addEventListener("click", e => {
  const z = e.target.closest(".zoom");
  if (z) {
    // Show the copy already on the page at once, then swap in the large one when it arrives,
    // so a slow or refused download never leaves the previous picture on screen.
    const img = lightbox.querySelector("img"), small = z.querySelector("img"), big = new Image();
    img.src = small.currentSrc || small.src; img.dataset.file = z.dataset.file;
    big.src = commons(z.dataset.file, 1280); // 1280 is a standard Commons thumbnail size; odd sizes get rate-limited
    big.decode().then(() => { if (img.dataset.file === z.dataset.file) img.src = big.src; }).catch(() => {});
    img.alt = small.alt;
    lightbox.querySelector("p").textContent = z.closest("figure")?.querySelector("figcaption")?.textContent.trim() || small.alt;
    lightbox.classList.remove("deep");
    return lightbox.showModal();
  }
  const fn = e.target.closest(".fn");
  if (fn) { const li = document.getElementById(`src-${fn.dataset.n}`); li?.scrollIntoView({ behavior: "smooth", block: "center" }); li?.classList.add("lit"); setTimeout(() => li?.classList.remove("lit"), 2000); return; }
  const who = e.target.closest(".person");
  if (who) { openPerson(who); return; }
  const g = e.target.closest(".gloss");
  if (g) { const open = g.getAttribute("aria-expanded") !== "true"; g.setAttribute("aria-expanded", open); g.nextElementSibling.hidden = !open; }
});
lightbox.addEventListener("click", e => {
  if (e.target === lightbox || e.target.closest("[data-close]")) return lightbox.close();
  const img = e.target.closest("img");
  if (!img) return;
  // Deep look: tap the picture to swap in a 3840 px copy at full size and pan by scrolling; tap again to fit.
  const deep = lightbox.classList.toggle("deep");
  if (deep) { const f = img.dataset.file, big = new Image(); big.src = commons(f, 3840);
    big.decode().then(() => { if (img.dataset.file === f && lightbox.classList.contains("deep")) img.src = big.src; }).catch(() => {}); }
});

const BACK = { "#/do": "Về câu đố", "#/": "Về bản đồ", "#/nhat-ky": "Về nhật ký", "#/ho-chieu": "Về hộ chiếu", "#/dong-thoi-gian": "Về dòng thời gian" };

// --- sounds: synthesised with Web Audio (no files): a paper rustle for a page, a thump for a stamp ---
const SOUND_KEY = "nhatky-am-thanh";
let soundOn = (() => { try { return localStorage.getItem(SOUND_KEY) !== "0"; } catch { return true; } })(), ac;
function sfx(kind) {
  if (!soundOn || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try {
    ac ||= new AudioContext();
    if (ac.state !== "running") return; // browsers block audio until the reader has clicked something
    const t = ac.currentTime, out = ac.createGain();
    out.connect(ac.destination);
    const noise = dur => { const b = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < .03 ? 2.5 : 1); // crackle
      const s = ac.createBufferSource(); s.buffer = b; return s; };
    if (kind === "page") {
      const n = noise(.45), f = ac.createBiquadFilter();
      f.type = "bandpass"; f.Q.value = .8; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(700, t + .4);
      out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(.22, t + .05); out.gain.exponentialRampToValueAtTime(.001, t + .45);
      n.connect(f).connect(out); n.start(t);
    } else {
      const o = ac.createOscillator(), n = noise(.08), f = ac.createBiquadFilter();
      o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(55, t + .16);
      f.type = "lowpass"; f.frequency.value = 900;
      out.gain.setValueAtTime(.5, t); out.gain.exponentialRampToValueAtTime(.001, t + .22);
      o.connect(out); n.connect(f).connect(out); o.start(t); o.stop(t + .25); n.start(t);
    }
  } catch { /* no Web Audio: stay silent */ }
}
document.addEventListener("pointerdown", () => { try { ac ||= new AudioContext(); ac.resume(); } catch {} }, { once: true });

const inkObs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("inked"); inkObs.unobserve(e.target); } }), { rootMargin: "0px 0px -20% 0px" });

// Route map: the path is drawn in ink once the map scrolls into view.
function drawRoute(route) {
  const pts = unwrap(route.map(([la, ln]) => [la, ln]));
  routeMap = L.map("route-map", { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false,
    keyboard: false, touchZoom: false, attributionControl: false });
  watercolor().addTo(routeMap);
  routeMap.fitBounds(L.latLngBounds(pts), { padding: [28, 28], maxZoom: 7 });
  const line = L.polyline(pts, { color: "#6e2a12", weight: 3, lineCap: "round", className: "trail", interactive: false }).addTo(routeMap);
  route.forEach(([, , label], i) => L.marker(pts[i], { interactive: false, keyboard: false,
    icon: L.divIcon({ className: "seal stop", iconSize: [22, 22], html: `${i + 1}` }) }).bindTooltip(label, { permanent: true, direction: "top", offset: [0, -10], className: "route-label" }).addTo(routeMap));
  const el = line.getElement(), len = el?.getTotalLength?.() || 0;
  if (el && len) { el.style.strokeDasharray = len; el.style.strokeDashoffset = len; }
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { el?.classList.add("drawn"); o.disconnect(); } }, { threshold: .5 }).observe(document.getElementById("route-map"));
}

// Then and now: two pictures on top of each other, a slider wipes between them.
const compareBox = cp => `<figure class="compare" style="--cut:50%">
  <div class="compare-frame"><img class="sketch" src="${pic(cp.after)}" alt="${esc(cp.after.alt || cp.after.caption)}" loading="lazy"><img class="sketch before" src="${pic(cp.before)}" alt="${esc(cp.before.alt || cp.before.caption)}" loading="lazy">
    <span class="compare-tag left">${esc(cp.before.label)}</span><span class="compare-tag right">${esc(cp.after.label)}</span></div>
  <input type="range" min="0" max="100" value="50" aria-label="Kéo để so ${esc(cp.before.label)} và ${esc(cp.after.label)}">
  <figcaption>${esc(cp.caption)} ${credit(cp.before)}; ${credit(cp.after)}</figcaption>
</figure>`;
const setupCompare = () => app.querySelectorAll(".compare").forEach(f => { f.querySelector("input").oninput = e => f.style.setProperty("--cut", `${e.target.value}%`); });

// Ambient sound made on the fly (no files): filtered noise that swells like waves, or a thin wind. Off unless asked.
const AMB_KEY = "nhatky-am-nen";
let amb = null;
const stopAmbient = () => { if (!amb) return; const a = amb; amb = null; a.g.gain.setTargetAtTime(0, a.ctx.currentTime, .4); setTimeout(() => a.ctx.close(), 1500); };
function startAmbient(kind) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)(), n = ctx.sampleRate * 4, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  let last = 0; for (let i = 0; i < n; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; } // brown noise
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
  const sea = kind === "bien";
  f.type = sea ? "lowpass" : "bandpass"; f.frequency.value = sea ? 520 : 700; f.Q.value = sea ? .7 : 1.4;
  lfo.frequency.value = sea ? .09 : .05; depth.gain.value = sea ? .05 : 220; // waves swell the volume, wind moves the pitch
  lfo.connect(depth); depth.connect(sea ? g.gain : f.frequency);
  g.gain.value = 0; g.gain.setTargetAtTime(sea ? .07 : .045, ctx.currentTime, 1.2);
  src.connect(f); f.connect(g); g.connect(ctx.destination); src.start(); lfo.start();
  amb = { ctx, g };
}
function setupAmbient(btn, kind) {
  const set = on => { btn.setAttribute("aria-pressed", on); on ? startAmbient(kind) : stopAmbient(); };
  btn.onclick = () => { const on = btn.getAttribute("aria-pressed") !== "true"; set(on); try { localStorage.setItem(AMB_KEY, on ? "1" : "0"); } catch {} };
  try { if (localStorage.getItem(AMB_KEY) === "1") set(true); } catch {} // browsers may keep it silent until the first tap
}

function renderStory(c) {
  const heads = c.story.filter(p => p.startsWith("## "));
  const fresh = !seen.has(c.id);
  streak = nextStreak(streak, dayNo()); saveStreak();
  sfx("page");
  app.innerHTML = `<article class="story turn" data-kind="${c.kind}">
    <a class="back" href="${lastView}">← ${BACK[lastView] || "Về hành trình"}</a>
    <div class="meta">${yearText(c.year)} · ${esc(c.place)} · ${readMins(c)} phút đọc</div>
    <h1>${esc(c.title)}</h1>
    ${miniTimeline(c)}
    <figure class="locator"><div id="locator" role="img" aria-label="Vị trí trên bản đồ: ${esc(c.place)}"></div><figcaption>© Stadia Maps, Stamen, OpenStreetMap${oldMapFor(c) ? ` <button type="button" class="chip" data-oldmap aria-pressed="false">Phủ bản đồ cổ: ${esc(oldMapFor(c).name)}</button>` : ""}</figcaption></figure>
    <p class="lead">${esc(c.teaser)}</p>
    <div class="story-tools">
      <button class="chip" type="button" data-listen hidden>▶ Nghe kể</button>
      <button class="chip" type="button" data-speed hidden aria-label="Đổi tốc độ đọc">Tốc độ 1×</button>
      <button class="chip" type="button" data-focus aria-pressed="false">Chỉ đọc chữ</button>
      <button class="chip" type="button" data-ambient aria-pressed="false">${c.kind === "bien" ? "Tiếng sóng" : "Tiếng gió"}</button>
      ${readPos[c.id] ? `<button class="chip" type="button" data-resume>Đọc tiếp chỗ đang dở ↓</button>` : ""}
    </div>
    ${heads.length > 1 ? `<details class="toc"><summary>Mục lục · ${heads.length} phần</summary><ol>${heads.map((t, k) => `<li><button type="button" data-toc="${k}">${esc(t.slice(3))}</button></li>`).join("")}</ol></details>` : ""}
    ${c.images?.[0] ? figure(c.images[0]) : ""}
    ${c.route ? `<figure class="route-map"><div id="route-map" role="img" aria-label="Đường đi: ${esc(c.route.map(r => r[2]).join(", "))}"></div><figcaption>Đường đi trong câu chuyện: ${esc(c.route.map(r => r[2]).join(" → "))}</figcaption></figure>` : ""}
    <div class="body">${storyBody(c)}</div>
    ${c.life ? `<aside class="life"><h2 class="src-title">Những con người sau ${esc(c.life.object)}</h2><p>${footnotes(esc(c.life.text))}</p></aside>` : ""}
    ${c.compare ? compareBox(c.compare) : ""}
    ${c.quote ? `<blockquote class="source-quote"><p>${esc(c.quote.text)}</p><cite>${esc(c.quote.by)}</cite></blockquote>` : ""}
    <p class="finis"><span aria-hidden="true">❧</span> Hết trang nhật ký · ${esc(c.place)}, ${yearText(c.year)}</p>
    ${c.ponder ? `<aside class="ponder"><strong>Để ngẫm</strong><p>${esc(c.ponder)}</p></aside>` : ""}
    <div class="end-stamp" aria-live="polite"></div>
    <div class="verdict ${c.verdict}"><strong>${VERDICT[c.verdict]}</strong> · ${esc(c.verdictNote)}</div>
    ${c.claims ? `<h2 class="src-title">Đâu là thật, đâu là truyền thuyết</h2><ul class="claims">${c.claims.map(k => `<li><span class="claim ${k.status}">${CLAIM[k.status]}</span> ${esc(k.text)}</li>`).join("")}</ul>` : ""}
    ${c.primary ? `<section class="primary"><h2 class="src-title">Đọc sử liệu gốc</h2><blockquote><p>${esc(c.primary.text)}</p>
      <cite>${esc(c.primary.by)}, ${esc(c.primary.date)}. ${elink(c.primary.url, c.primary.from)}</cite></blockquote>
      <details><summary>Đọc như nhà sử học</summary><ol><li>Ai viết đoạn này, và người đó đứng về phía nào?</li><li>Viết khi nào: ngay lúc sự việc xảy ra, hay nhiều năm sau?</li><li>Viết để làm gì, cho ai đọc?</li><li>Nguồn nào khác xác nhận hoặc phản bác điều này?</li></ol></details></section>` : ""}
    ${c.debate ? `<aside class="debate"><h2 class="src-title">Các nhà sử học tranh luận</h2><ul>${c.debate.map(d => `<li>${esc(d.view)} <span class="who">${elink(d.src, d.who)}</span></li>`).join("")}</ul></aside>` : ""}
    ${c.museum ? `<h2 class="src-title">Xem tận mắt</h2><ul class="museums">${c.museum.map(m => `<li>${elink(m.url, m.name)}, ${esc(m.city)}</li>`).join("")}</ul>` : ""}
    ${c.sources ? `<h2 class="src-title">Nguồn</h2><ol class="sources">${c.sources.map((s, i) => `<li id="src-${i + 1}">${s.type ? `<span class="src-type">${SRC_TYPE[s.type]}</span> ` : ""}<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>${s.archive ? ` · <a href="${esc(s.archive)}" target="_blank" rel="noopener">bản lưu${s.accessed ? ` ${esc(dmy(s.accessed))}` : ""}</a>` : ""}</li>`).join("")}</ol>` : ""}
    <div class="checked">${c.updated ? `Kiểm tra lần cuối ${esc(dmy(c.updated))}. ` : ""}${c.corrections ? `<details class="corrections"><summary>Đính chính (${c.corrections.length})</summary><ul>${c.corrections.map(k => `<li>${esc(dmy(k.date))}: ${esc(k.text)}</li>`).join("")}</ul></details>` : ""}
      <a href="${reportUrl(c)}" target="_blank" rel="noopener">Báo lỗi trong bài này</a></div>
    <h2 class="src-title">Đọc tiếp</h2>
    <ul class="next-reads">${nextReads(c).map(([label, o]) => `<li><a href="#/c/${esc(o.id)}">${o.images?.[0] ? `<img class="sketch" src="${pic(o.images[0], true)}" alt="" loading="lazy">` : ""}<span class="meta">${esc(label)}${seen.has(o.id) ? " · đã đọc" : ""}</span><strong>${esc(o.title)}</strong></a></li>`).join("")}</ul>
    <div class="actions">
      <a href="${wikiUrl(c.wiki)}" target="_blank" rel="noopener">Đọc thêm trên Wikipedia →</a>
      ${c.qid ? `<a href="https://www.wikidata.org/wiki/${esc(c.qid)}" target="_blank" rel="noopener">Dữ liệu mở trên Wikidata</a>` : ""}
      <button class="compass" type="button" data-random>Chuyện khác bất kỳ</button>
      <button class="chip" type="button" data-share>Gửi bưu thiếp</button>
    </div>
  </article>`;
  const body = app.querySelector(".body"), marks = () => [...body.querySelectorAll(":scope > p, :scope > h2")];
  app.querySelectorAll("[data-toc]").forEach(b => b.onclick = () => body.querySelectorAll(":scope > h2")[+b.dataset.toc].scrollIntoView({ behavior: "smooth" }));
  const resume = app.querySelector("[data-resume]");
  if (resume) resume.onclick = () => marks()[readPos[c.id]]?.scrollIntoView({ behavior: "smooth", block: "start" });
  reading = { id: c.id, marks: marks(), end: app.querySelector(".verdict") };
  progress.hidden = false;
  locMap = L.map("locator", { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false,
    keyboard: false, touchZoom: false, attributionControl: false }).setView([c.lat, c.lng], 4);
  watercolor().addTo(locMap);
  L.circleMarker([c.lat, c.lng], { radius: 6, color: "#6e2a12", weight: 2, fillColor: "#8e3b1f", fillOpacity: .9 }).addTo(locMap);
  const ob = app.querySelector("[data-oldmap]");
  if (ob) { const m = oldMapFor(c); let layer; ob.onclick = () => {
    const on = ob.getAttribute("aria-pressed") !== "true"; ob.setAttribute("aria-pressed", on);
    if (on) (layer ||= oldLayerOf(m).setOpacity(.85)).addTo(locMap); else layer.remove();
  }; }
  if (c.route) drawRoute(c.route);
  setupAmbient(app.querySelector("[data-ambient]"), c.kind);
  app.querySelectorAll(".ink-num").forEach(n => inkObs.observe(n));
  setupCompare();
  setupListen(app.querySelector("[data-listen]"), app.querySelector("[data-speed]"), [app.querySelector(".story .lead"), ...marks()], c.id);
  // the passport stamp comes when the reader reaches the end, not when the page opens
  if (fresh) {
    const slot = app.querySelector(".end-stamp");
    endObs = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      endObs.disconnect(); markSeen(c.id); sfx("stamp");
      slot.innerHTML = `<div class="new-stamp">Đã đóng dấu vào hộ chiếu · ${seen.size}/${cards.length}${earnedBy(c.id).map(b => `<br>Huy hiệu mới: ${esc(b.name)}`).join("")}</div>`;
    });
    endObs.observe(slot);
  }
  stackNotes(); document.fonts?.ready.then(stackNotes); // again once the handwriting font loads: it changes note heights
  const focusBtn = app.querySelector("[data-focus]");
  focusBtn.onclick = () => { const on = document.body.classList.toggle("focus"); focusBtn.setAttribute("aria-pressed", on); focusBtn.textContent = on ? "Hiện lại mọi thứ" : "Chỉ đọc chữ"; };
  app.querySelector("[data-random]").onclick = goRandom;
  app.querySelector("[data-share]").onclick = e => sharePostcard(e.currentTarget, () => drawStoryCard(c), c.id, new URL(`c/${c.id}.html`, location.href).href);
}

// Wide screens put glossary notes in the margin beside their word (style.css); push a note down when it would overlap the one above.
function stackNotes() {
  if (!matchMedia("(min-width: 1180px)").matches) return;
  // page offsets, not getBoundingClientRect: the page-turn animation rotates the page in 3D and distorts the box
  const off = (e, k) => { let v = 0; for (; e; e = e.offsetParent) v += e[k]; return v; };
  const notes = [...app.querySelectorAll(".story .body > p .gloss-note")];
  if (!notes.length) return;
  notes.forEach(n => n.style.marginTop = "");
  const edge = off(notes[0], "offsetLeft") - 10;
  // the fact box, life aside and wide figures reach into the margin; headings are short, so notes may sit beside them
  const walls = [...app.querySelectorAll(".story .body > :not(p, h2), .story > .body ~ :not(h2)")]
    .filter(e => off(e, "offsetLeft") + e.offsetWidth > edge)
    .map(e => [off(e, "offsetTop"), off(e, "offsetTop") + e.offsetHeight]).sort((a, b) => a[0] - b[0]);
  let bottom = -Infinity;
  notes.forEach(n => {
    const top0 = off(n, "offsetTop"), h = n.offsetHeight, wallAt = t => walls.find(([a, b]) => t < b + 10 && t + h > a - 10);
    let top = Math.max(top0, bottom + 10), w;
    // lift the note above a wide box when there is room, so it stays beside its paragraph; else drop it below
    while ((w = wallAt(top))) { const up = w[0] - 10 - h; top = up >= bottom + 10 && !wallAt(up) ? up : w[1] + 10; }
    if (top !== top0) n.style.marginTop = `${top - top0}px`;
    bottom = top + n.offsetHeight;
  });
}
window.addEventListener("resize", stackNotes);

// --- postcards: draw a story or the passport onto a canvas and share it as a PNG ---
const PC = { w: 1080, h: 1350, paper: "#efe2c4", ink: "#3b2a1a", rust: "#8e3b1f", soft: "#6b5238" };
function wrapText(g, text, x, y, maxW, lh, maxLines) {
  const words = text.split(" "); let line = "", n = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (g.measureText(test).width > maxW && line) {
      if (++n === maxLines) { g.fillText(`${line}…`, x, y); return y + lh; }
      g.fillText(line, x, y); y += lh; line = words[i];
    } else line = test;
  }
  g.fillText(line, x, y); return y + lh;
}
function cardCanvas() {
  const c = document.createElement("canvas"); c.width = PC.w; c.height = PC.h;
  const g = c.getContext("2d");
  g.fillStyle = PC.paper; g.fillRect(0, 0, PC.w, PC.h);
  const v = g.createRadialGradient(PC.w / 2, PC.h / 2, PC.h * .3, PC.w / 2, PC.h / 2, PC.h * .75);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(96,58,20,.35)");
  g.fillStyle = v; g.fillRect(0, 0, PC.w, PC.h);
  g.strokeStyle = PC.ink; g.lineWidth = 4; g.strokeRect(36, 36, PC.w - 72, PC.h - 72); g.lineWidth = 1.5; g.strokeRect(50, 50, PC.w - 100, PC.h - 100);
  g.fillStyle = PC.rust; g.textAlign = "center"; g.font = "600 30px 'EB Garamond', Georgia, serif";
  g.fillText("✦  N H Ậ T   K Ý   T H Á M   H I Ể M  ✦", PC.w / 2, 104);
  return [c, g];
}
// Special:FilePath redirects without CORS headers, so ask the API (which allows origin=*) for the direct thumbnail URL.
const thumbUrl = (file, w) => fetch(`https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=url&iiurlwidth=${w}&titles=${encodeURIComponent(file)}`)
  .then(r => r.json()).then(d => Object.values(d.query.pages)[0].imageinfo[0].thumburl).catch(() => null);
const loadImg = src => new Promise(ok => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
async function drawStoryCard(c) {
  await document.fonts?.ready;
  const [cv, g] = cardCanvas();
  const im0 = c.images?.[0], src = im0 && (im0.img ? pic(im0) : await thumbUrl(im0.file, 960)), im = src && await loadImg(src);
  let y = 140;
  if (im) { // cover-crop into a 980x560 window, sepia like the app
    const bw = 920, bh = 540, s = Math.max(bw / im.width, bh / im.height), sw = bw / s, sh = bh / s;
    g.save(); g.filter = "sepia(.45) contrast(1.05)";
    g.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, 80, y, bw, bh); g.restore();
    g.strokeStyle = PC.ink; g.lineWidth = 2; g.strokeRect(80, y, bw, bh); y += bh + 70;
  } else y += 60;
  g.textAlign = "left"; g.fillStyle = PC.soft; g.font = "italic 34px 'Charm', 'EB Garamond', serif";
  g.fillText(`${KINDS[c.kind][0]} · ${yearText(c.year)} · ${c.place}`, 80, y); y += 66;
  g.fillStyle = PC.ink; g.font = "600 54px 'EB Garamond', Georgia, serif";
  y = wrapText(g, c.title, 80, y, 920, 62, 3) + 14;
  g.font = "34px 'EB Garamond', Georgia, serif"; g.fillStyle = "#4a3726";
  wrapText(g, c.teaser, 80, y, 920, 46, im ? 4 : 10);
  // verdict stamp, bottom right
  g.save(); g.translate(PC.w - 190, PC.h - 190); g.rotate(-.18);
  g.strokeStyle = g.fillStyle = { that: "#4f5d2f", don: PC.rust, chuaro: "#9a6a12" }[c.verdict];
  g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 105, 0, 7); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 92, 0, 7); g.stroke();
  g.textAlign = "center"; g.font = "600 25px 'EB Garamond', serif"; g.fillText(VERDICT[c.verdict].toUpperCase(), 0, 9, 170); g.restore();
  return cv;
}
async function drawPassportCard(done) {
  await document.fonts?.ready;
  const [cv, g] = cardCanvas();
  g.fillStyle = PC.ink; g.font = "600 66px 'EB Garamond', Georgia, serif"; g.fillText("Hộ chiếu nhà thám hiểm", PC.w / 2, 210);
  g.fillStyle = PC.soft; g.font = "italic 38px 'Charm', 'EB Garamond', serif";
  g.fillText(`Đã khám phá ${done.length} / ${cards.length} nơi · ${badges().filter(b => b.got === b.ids.length).length} huy hiệu`, PC.w / 2, 275);
  const cols = 4, r = 100, show = done.slice(0, 16);
  show.forEach((c, i) => {
    const x = 175 + (i % cols) * 243, y = 420 + Math.floor(i / cols) * 230;
    g.save(); g.translate(x, y); g.rotate(tilt(c.id) * Math.PI / 180);
    g.strokeStyle = g.fillStyle = { that: "#4f5d2f", don: PC.rust, chuaro: "#9a6a12" }[c.verdict];
    g.globalAlpha = .85; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, r - 10, 0, 7); g.stroke();
    g.textAlign = "center"; g.font = "600 22px 'EB Garamond', serif";
    wrapText(g, c.place.toUpperCase(), 0, -22, 160, 26, 2);
    g.font = "italic 34px 'EB Garamond', serif"; g.fillText(yearText(c.year).replace("năm ", ""), 0, 50); g.restore();
  });
  if (done.length > show.length) { g.fillStyle = PC.soft; g.font = "italic 34px 'Charm', serif"; g.fillText(`và ${done.length - show.length} con dấu nữa…`, PC.w / 2, PC.h - 110); }
  return cv;
}
async function sharePostcard(btn, draw, name, url) {
  btn.disabled = true;
  try {
    const cv = await draw(), blob = await new Promise(ok => cv.toBlob(ok, "image/png"));
    const file = new File([blob], `nhat-ky-tham-hiem-${name}.png`, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: "Nhật Ký Thám Hiểm", ...(url && { text: url }) });
    else { const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  } catch (e) { if (e.name !== "AbortError") alert("Không tạo được bưu thiếp, thử lại sau nhé."); }
  btn.disabled = false;
}

// --- badges: finish a journey or every story of one kind ---
const badges = () => [
  ...JOURNEYS.map(j => ({ name: j.name, hint: `Đọc đủ ${j.ids.length} chặng hành trình`, ids: j.ids, mark: "✦" })),
  ...Object.entries(KINDS).map(([k, [label]]) => ({ name: `Bậc thầy ${label.toLowerCase()}`, hint: `Đọc mọi chuyện loại ${label.toLowerCase()}`, ids: cards.filter(c => c.kind === k).map(c => c.id), kind: k })),
].map(b => ({ ...b, got: b.ids.filter(id => seen.has(id)).length }));
const earnedBy = id => badges().filter(b => b.ids.includes(id) && b.got === b.ids.length);

// --- passport: one stamp per story read ---
const tilt = id => ([...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 3) % 13) - 6;
// Round customs stamp: place on the top arc, journal name on the bottom arc, year in the middle.
const stampSvg = c => { const k = `s-${c.id}`; return `<svg viewBox="0 0 140 140" aria-hidden="true">
  <defs><path id="${k}-t" d="M22 70a48 48 0 0 1 96 0"/><path id="${k}-b" d="M16 70a54 54 0 0 0 108 0"/></defs>
  <g fill="none" stroke="currentColor"><circle cx="70" cy="70" r="66" stroke-width="3.5"/><circle cx="70" cy="70" r="60" stroke-width="1"/><circle cx="70" cy="70" r="33" stroke-width="1.2" stroke-dasharray="3 2"/></g>
  <text class="visa-arc"><textPath href="#${k}-t" startOffset="50%" text-anchor="middle" textLength="${Math.min(140, c.place.length * 9)}" lengthAdjust="spacingAndGlyphs">${esc(c.place)}</textPath></text>
  <text class="visa-arc" style="font-size:9px"><textPath href="#${k}-b" startOffset="50%" text-anchor="middle">✦ Nhật Ký Thám Hiểm ✦</textPath></text>
  <text class="visa-yr" x="70" y="76" text-anchor="middle">${yearText(c.year).replace("năm ", "")}</text>
  <text x="70" y="94" text-anchor="middle" style="font-size:9px;letter-spacing:.2em">${VERDICT[c.verdict].toUpperCase()}</text></svg>`; };

function renderPassport() {
  const done = cards.filter(c => seen.has(c.id)).sort((a, b) => a.year - b.year);
  app.innerHTML = folio(`<section class="passport">
    <h1>Hộ chiếu nhà thám hiểm</h1>
    <p class="meta">Đã khám phá ${done.length} / ${cards.length} nơi. Mỗi câu chuyện bạn đọc là một con dấu, và sương mù trên bản đồ tan dần quanh nơi đó.</p>
    <p class="streak-line"><strong>${liveStreak(streak)}</strong> ngày đi liên tiếp · kỷ lục ${streak.best} ngày · ${"⛺".repeat(streak.freeze) || "chưa có"} trạm nghỉ
      <small>(đi đủ 7 ngày liền được một trạm nghỉ, giữ chuỗi khi lỡ một ngày)</small></p>
    <h2 class="src-title">Huy hiệu</h2>
    <ul class="badges">${badges().map(b => `<li class="badge${b.got === b.ids.length ? " got" : ""}" title="${esc(b.hint)}">
      <span class="medal" aria-hidden="true">${b.kind ? glyph(b.kind) : b.mark}</span>
      <span class="badge-name">${esc(b.name)}</span>
      <span class="badge-count">${b.got}/${b.ids.length}</span></li>`).join("")}</ul>
    <h2 class="src-title">Con dấu</h2>
    ${done.length ? "" : `<p class="lead">Trang hộ chiếu còn trống. Hãy mở bản đồ và chọn một nơi để bắt đầu.</p>`}
    <ul class="stamps">${done.map(c => `<li><a class="visa ${c.verdict}" href="#/c/${esc(c.id)}" style="--tilt:${tilt(c.id)}deg" aria-label="${esc(c.place)}, ${yearText(c.year)}: ${esc(c.title)}">${stampSvg(c)}</a>
      <p class="visa-cap">${esc(c.title)}</p></li>`).join("")}${cards.filter(c => !seen.has(c.id)).map(() => `<li><span class="visa blank" aria-hidden="true">?</span></li>`).join("")}</ul>
    ${done.length ? `<button class="chip" type="button" id="share-passport">Chia sẻ hộ chiếu thành ảnh</button> ` : ""}
    ${done.length ? `<button class="chip" type="button" id="reset-passport">Xóa hộ chiếu, phủ lại sương mù</button>` : ""}
    <h2 class="src-title">Cất giữ hộ chiếu</h2>
    <p class="meta">Hộ chiếu chỉ nằm trong trình duyệt này. Lưu ra tệp để mang sang máy khác hoặc phòng khi trình duyệt xóa dữ liệu.</p>
    <button class="chip" type="button" id="save-passport">Lưu hộ chiếu ra tệp</button>
    <label class="chip">Mở hộ chiếu từ tệp<input type="file" id="load-passport" accept=".json,application/json" hidden></label>
  </section>`);
  document.getElementById("save-passport").onclick = () => {
    const file = new File([JSON.stringify({ app: "nhatky", v: 1, seen: [...seen], streak })], `ho-chieu-nhat-ky-${new Date().toISOString().slice(0, 10)}.json`, { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  document.getElementById("load-passport").onchange = async e => {
    try {
      const d = JSON.parse(await e.target.files[0].text());
      if (d?.app !== "nhatky" || !Array.isArray(d.seen)) throw 0;
      const ids = new Set(cards.map(c => c.id)), before = seen.size;
      d.seen.forEach(id => ids.has(id) && seen.add(id)); // merge, never drop stamps already here
      try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen])); } catch {}
      const s = d.streak, ok = s && ["last", "n", "best", "freeze"].every(k => Number.isInteger(s[k]) && s[k] >= 0);
      if (ok) { streak = s.last >= streak.last ? { ...s, best: Math.max(s.best, streak.best), freeze: Math.min(2, s.freeze) } : { ...streak, best: Math.max(s.best, streak.best) }; saveStreak(); }
      renderPassport();
      alert(`Đã mở hộ chiếu: thêm ${seen.size - before} con dấu.`);
    } catch { alert("Tệp này không phải hộ chiếu Nhật Ký Thám Hiểm."); }
  };
  const reset = document.getElementById("reset-passport");
  const sp = document.getElementById("share-passport");
  if (sp) sp.onclick = () => sharePostcard(sp, () => drawPassportCard(done), "ho-chieu");
  if (reset) reset.onclick = () => {
    if (!confirm("Xóa mọi con dấu và phủ sương mù lại toàn bản đồ?")) return;
    seen.clear();
    try { localStorage.removeItem(SEEN_KEY); } catch { /* nothing stored */ }
    renderPassport();
  };
}

// --- world map ---
// Every border snapshot in historical-basemaps; each slider step is one snapshot,
// and a story belongs to the last snapshot at or before its year.
const SNAPS = ["bc123000", "bc10000", "bc8000", "bc5000", "bc4000", "bc3000", "bc2000", "bc1500", "bc1000", "bc700",
  "bc500", "bc400", "bc323", "bc300", "bc200", "bc100", "bc1", "100", "200", "300", "400", "500", "600", "700", "800",
  "900", "1000", "1100", "1200", "1279", "1300", "1400", "1492", "1500", "1530", "1600", "1650", "1700", "1715",
  "1783", "1800", "1815", "1878", "1880", "1900", "1914", "1920", "1930", "1938", "1945", "1960", "1994", "2000", "2010"];
// Vietnamese periods by start year (simplified: overlaps such as Lê trung hưng and Tây Sơn are shown by who held Thăng Long/Phú Xuân).
const VN_ERAS = [[-99999, "thời tiền sử"], [-2879, "thời Hồng Bàng, Văn Lang"], [-257, "nước Âu Lạc"], [-179, "Bắc thuộc lần 1"],
  [40, "Hai Bà Trưng"], [43, "Bắc thuộc lần 2"], [544, "nhà Tiền Lý, Vạn Xuân"], [602, "Bắc thuộc lần 3"], [939, "nhà Ngô"],
  [968, "nhà Đinh"], [980, "nhà Tiền Lê"], [1009, "nhà Lý"], [1225, "nhà Trần"], [1400, "nhà Hồ"], [1407, "thuộc Minh"],
  [1428, "nhà Lê sơ"], [1527, "nhà Mạc"], [1592, "Lê trung hưng, Trịnh Nguyễn phân tranh"], [1778, "nhà Tây Sơn"],
  [1802, "nhà Nguyễn"], [1858, "Pháp thuộc"], [1945, "Việt Nam hiện đại"]];
const vnEra = y => VN_ERAS.findLast(([s]) => s <= y)[1];
console.assert(vnEra(1288) === "nhà Trần" && vnEra(-500) === "thời Hồng Bàng, Văn Lang" && vnEra(40) === "Hai Bà Trưng", "vnEra");
const vnSpan = i => {
  const from = vnEra(snapYear(SNAPS[i])), to = i + 1 < SNAPS.length ? vnEra(snapYear(SNAPS[i + 1]) - 1) : vnEra(3000);
  return from === to ? from : `${from} → ${to}`;
};
const snapYear = s => (s.startsWith("bc") ? -Number(s.slice(2)) : Number(s));
const snapOf = y => Math.max(0, SNAPS.findLastIndex(s => snapYear(s) <= y));
const snapLabel = i => { const y = snapYear(SNAPS[i]); return y < 0 ? `Năm ${(-y).toLocaleString("vi")} TCN` : `Năm ${y}`; };
const BORDERS = "https://cdn.jsdelivr.net/gh/aourednik/historical-basemaps@4b5039e50d8d2464b065bd76ad6086cd4597108d/geojson/world_";
const INKS = ["#8e3b1f", "#4f5d2f", "#9a6a12", "#5b4a7a", "#2f5d62", "#7a4a2a"];
const inkFor = name => INKS[[...name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % INKS.length];
const borderFiles = new Map();
let borderLayer, borderToken = 0;

async function drawBorders() {
  const token = ++borderToken;
  const snap = era === null ? null : SNAPS[era];
  document.getElementById("border-note").textContent = snap ? `Biên giới n${snapLabel(era).slice(1)}` : "Bản đồ ngày nay";
  if (!snap) { borderLayer?.remove(); borderLayer = null; return; }
  if (!borderFiles.has(snap)) borderFiles.set(snap, fetch(`${BORDERS}${snap}.geojson`).then(r => r.json()));
  const data = await borderFiles.get(snap).catch(() => (borderFiles.delete(snap), null));
  if (token !== borderToken) return; // slider moved on while this file was loading
  borderLayer?.remove();
  borderLayer = data && L.geoJSON(data, {
    filter: f => f.properties.NAME,
    style: f => ({ color: "#3b2a1a", weight: 1, opacity: .7, dashArray: "4 3", fillColor: inkFor(f.properties.NAME), fillOpacity: .16 }),
    onEachFeature: (f, layer) => layer.bindTooltip(f.properties.NAME, { sticky: true, className: "realm" }),
    attribution: 'Biên giới: <a href="https://github.com/aourednik/historical-basemaps">historical-basemaps</a> (GPL-3.0)',
  }).addTo(map);
  if (!data) document.getElementById("border-note").textContent = "Không tải được biên giới, kiểm tra mạng";
}
// Fog of war: a parchment veil over the map with soft holes around every story read.
const FOG_KM = 700;
const Fog = L.Layer.extend({
  onAdd(m) {
    this._c = L.DomUtil.create("canvas", "fog", m.getPane("fog"));
    m.on("move zoom resize viewreset", this.draw, this);
    this.draw();
  },
  onRemove(m) { m.off("move zoom resize viewreset", this.draw, this); this._c.remove(); },
  draw() {
    const m = this._map, c = this._c, size = m.getSize();
    L.DomUtil.setPosition(c, m.containerPointToLayerPoint([0, 0]));
    c.width = size.x; c.height = size.y;
    const g = c.getContext("2d");
    g.fillStyle = "rgba(226, 207, 166, 0.82)";
    g.fillRect(0, 0, size.x, size.y);
    g.globalCompositeOperation = "destination-out";
    const lng0 = m.getCenter().lng;
    cards.filter(k => seen.has(k.id)).forEach(k => {
      const lng = k.lng + 360 * Math.round((lng0 - k.lng) / 360); // nearest world copy
      const p = m.latLngToContainerPoint([k.lat, lng]);
      const r = Math.max(30, p.y - m.latLngToContainerPoint([k.lat + FOG_KM / 111, lng]).y);
      const grad = g.createRadialGradient(p.x, p.y, r * 0.35, p.x, p.y, r);
      grad.addColorStop(0, "rgba(0,0,0,1)"); grad.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grad;
      g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.fill();
    });
  },
});
let fog;

let map, pins, era = null; // era = index into SNAPS, null = mọi thời đại

// Hành trình: stops in reading order; ids must exist in cards.json (checked at load).
const JOURNEYS = [
  { name: "Đại Việt qua mười thế kỷ", note: "Từ nỏ thần Cổ Loa đến hải tặc trên Biển Đông.",
    ids: ["co-loa-no-than", "hai-ba-trung", "quoc-tu-giam", "nam-quoc-son-ha", "ly-chieu-hoang", "bach-dang-1288", "tien-giay-ho-quy-ly", "ho-guom-tra-guom", "trang-quynh", "rach-gam-xoai-mut", "dong-da-1789", "trinh-nhat-tau"] },
  { name: "Con đường tơ lụa trên biển", note: "Đồng vàng La Mã, thuyền khâu dây dừa, hạm đội Trịnh Hòa và những người lính Hoàng Sa.",
    ids: ["oc-eo-phu-nam", "tau-dam-belitung", "trinh-hoa-ha-tay-duong", "tau-dam-cu-lao-cham", "doi-hoang-sa"] },
  { name: "Đền đài phương Nam", note: "Trống đồng, tháp gạch Chăm và những ngôi đền rừng già che lấp.",
    ids: ["trong-dong-dong-son", "oc-eo-phu-nam", "borobudur-bi-lang-quen", "chu-dat-quan-angkor", "my-son-champa"] },
  { name: "Dọc sông Nile", note: "Bốn nghìn năm Ai Cập, từ cuốn nhật ký cổ nhất đến lời nguyền Tutankhamun.",
    ids: ["nhat-ky-merer", "dan-bien", "dao-quan-cambyses", "mo-alexander", "phien-da-rosetta", "cleopatra-mat-trang", "mansa-musa", "loi-nguyen-tutankhamun"] },
  { name: "Biển cả nuốt người", note: "Sóng thần, tàu đắm và con tàu không người lái.",
    ids: ["song-than-storegga", "erik-do-greenland", "trai-dat-phang", "thuoc-dia-roanoke", "tau-vasa", "trinh-nhat-tau", "tau-essex", "mary-celeste"] },
  { name: "Rome thịnh rồi suy", note: "Từ đám cháy thời Nero đến ngọn lửa Hy Lạp ở Constantinople.",
    ids: ["nero-dan", "pompeii", "vomitorium", "adrianople", "alaric-cuop-rome", "buon-lau-tam-to", "lua-hy-lap"] },
  { name: "Mưu kế chiến trường", note: "Ngựa gỗ, voi qua núi, gió đông và một xác chết mang thư giả.",
    ids: ["thanh-troy", "thermopylae", "vay-tyre", "hannibal-voi-alps", "xich-bich", "mong-co-danh-nhat", "bach-dang-1288", "isandlwana", "chien-dich-mincemeat"] },
  { name: "Những bí ẩn chưa lời giải", note: "Những nơi sử gia vẫn còn cãi nhau.",
    ids: ["otzi-nguoi-bang", "dao-quan-cambyses", "hoang-tu-trong-thap", "dich-nhay-mua-1518", "thuoc-dia-roanoke", "mary-celeste", "tunguska"] },
  { name: "Kinh đô và thành quách", note: "Nỏ thần Cổ Loa, thành đá nhà Hồ, Thăng Long nghìn năm dưới lòng đất và một ông vua trốn khỏi Đại Nội.",
    ids: ["co-loa-no-than", "quoc-tu-giam", "ly-chieu-hoang", "thanh-nha-ho", "dong-da-1789", "vua-duy-tan", "hoang-thanh-18-hoang-dieu"] },
  { name: "Việt Nam thời Pháp thuộc", note: "Một ông vua vẽ tranh ở Alger, một cuộc săn chuột, một đêm trốn khỏi Đại Nội và những phế tích người Pháp đào lên.",
    ids: ["trong-dong-dong-son", "ham-nghi-hoa-si", "san-chuot-ha-noi", "vua-duy-tan", "oc-eo-phu-nam"] },
  { name: "Khách lạ phương Nam", note: "Sứ nhà Nguyên ở Angkor, hạm đội Trịnh Hòa, thương nhân Nhật cưới công nữ Việt, samurai làm quan ở Xiêm.",
    ids: ["chu-dat-quan-angkor", "trinh-hoa-ha-tay-duong", "cong-nu-ngoc-hoa", "yamada-nagamasa", "borobudur-bi-lang-quen"] },
];
let journey = null, routeLayer;

const ROSE_SVG = `<svg viewBox="-50 -50 100 100" aria-hidden="true"><g stroke="#3b2a1a" stroke-width=".8">
  <circle r="44" fill="#efe2c4" fill-opacity=".85"/><circle r="39" fill="none" stroke-dasharray="1.5 2.5"/><circle r="30" fill="none"/>
  ${[0, 90, 180, 270].map(d => `<g transform="rotate(${d})"><path d="M0 0L-7 -7 0 -42Z" fill="#8e3b1f"/><path d="M0 0L7 -7 0 -42Z" fill="#efe2c4"/></g>`).join("")}
  ${[45, 135, 225, 315].map(d => `<g transform="rotate(${d})"><path d="M0 0L-4.5 -4.5 0 -28Z" fill="#3b2a1a"/><path d="M0 0L4.5 -4.5 0 -28Z" fill="#efe2c4"/></g>`).join("")}
  <circle r="3.5" fill="#efe2c4"/></g>
  <text y="-45" text-anchor="middle" font-family="EB Garamond, serif" font-size="13" font-weight="600" fill="#8e3b1f">N</text></svg>`;

// Old maps laid over today's coastlines. Allmaps serves georeferenced scans as ordinary XYZ tiles.
const OLD_MAPS = [
  { name: "Thế giới, Herman Moll 1719", tiles: "https://allmaps.xyz/maps/64691d7dff6e5799/{z}/{x}/{y}.png", src: "David Rumsey Map Collection, Stanford Libraries, CC BY-NC-SA 3.0" },
  { name: "Hải đồ thế giới, Bellin 1764", tiles: "https://allmaps.xyz/maps/d95dd826e315953d/{z}/{x}/{y}.png", src: "David Rumsey Map Collection, Stanford Libraries, CC BY-NC-SA 3.0" },
  { name: "Hải đồ Mercator, Arrowsmith 1808", tiles: "https://allmaps.xyz/maps/1fd2f93a84e47c11/{z}/{x}/{y}.png", src: "David Rumsey Map Collection, Stanford Libraries, CC BY-NC-SA 3.0" },
  // Corners (top-left, top-right, bottom-left) from a least-squares affine fit on 7 landmarks
  // (Hà Nội, Huế, Đà Nẵng, Gia Định, Cam Ranh, Mũi Cà Mau, Côn Đảo); residuals 5–38 km are Taberd's own 1838 errors.
  { name: "An Nam đại quốc họa đồ, Taberd 1838", image: "An Nam Dai Quoc Hoa Do by Jean Louis Taberd 1838.jpg", img: "taberd-1838",
    corners: [[23.5066, 102.2994], [23.3874, 112.5116], [7.4399, 101.8514]], view: [[8, 100], [24, 112]], src: "Jean-Louis Taberd 1838, phạm vi công cộng, Wikimedia Commons" },
  // Regional maps; "view" is the box their control points cover, so stories inside it can offer the map on their locator.
  { name: "Châu Âu và các đường trạm", tiles: "https://allmaps.xyz/maps/6fe3f990a4932705/{z}/{x}/{y}.png", view: [[36, -9], [68, 56]],
    src: "Map Exhibiting the Great Post Roads ... of Europe, David Rumsey Map Collection, Stanford Libraries, CC BY-NC-SA 3.0" },
  { name: "Biển Địa Trung Hải, hải đồ Pháp", tiles: "https://allmaps.xyz/maps/be92cf3c72cd835d/{z}/{x}/{y}.png", view: [[31, -6], [46, 36]],
    src: "La Mer Méditerranée et les costes des Estats qui la borne, David Rumsey Map Collection, Stanford Libraries, CC BY-NC-SA 3.0" },
  { name: "Tiểu Á và Lưỡng Hà thời Ottoman", tiles: "https://allmaps.xyz/maps/621654da86005cfe/{z}/{x}/{y}.png", view: [[30, 27], [41, 50]],
    src: "Nouvelle carte générale des provinces asiatiques de l'Empire Ottoman, Library of Congress" },
  { name: "Trung Hoa, bản đồ in ở Osaka", tiles: "https://allmaps.xyz/maps/467301a03b7f7c4c/{z}/{x}/{y}.png", view: [[18, 76], [54, 141]],
    src: "A map of China, K. Saito, Osaka, David Rumsey Map Collection, Stanford Libraries, CC BY-NC-SA 3.0" },
  { name: "Ai Cập và sông Nile", tiles: "https://allmaps.xyz/maps/b61754df017f2f6d/{z}/{x}/{y}.png", view: [[23, 29], [31, 37]],
    src: "Egypt, David Rumsey Map Collection, Stanford Libraries, CC BY-NC-SA 3.0" },
  { name: "Châu Phi", tiles: "https://allmaps.xyz/maps/de409abb203be3db/{z}/{x}/{y}.png", view: [[-35, -17], [37, 51]],
    src: "Africa, David Rumsey Map Collection, Stanford Libraries, CC BY-NC-SA 3.0" },
  { name: "Bắc Mỹ, Mexico và Hoa Kỳ", tiles: "https://allmaps.xyz/maps/4f5a7eb0e452cd9d/{z}/{x}/{y}.png", view: [[7, -133], [60, -53]],
    src: "Mexico, the British Possessions in North America and the United States, David Rumsey Map Collection, Stanford Libraries, CC BY-NC-SA 3.0" },
];
const oldLayerOf = m => m.tiles
  ? L.tileLayer(m.tiles, { maxNativeZoom: 9, attribution: `Bản đồ cổ: <a href="https://allmaps.org">Allmaps</a>, ${m.src}` })
  : new WarpedImage(m.img ? `img/${m.img}.webp` : commons(m.image, 2000), m.corners, { attribution: `Bản đồ cổ: ${m.src}` });

// An image pinned by three corners, so it can be rotated and sheared to fit (Leaflet's imageOverlay only stretches a box).
const WarpedImage = L.Layer.extend({
  initialize(url, corners, opts) { this._url = url; this._corners = corners; L.setOptions(this, opts); },
  onAdd(m) {
    const img = this._img = L.DomUtil.create("img", "leaflet-image-layer leaflet-zoom-hide warped");
    img.alt = ""; img.onload = () => this._update(); img.src = this._url;
    this.setOpacity(this.options.opacity ?? 1);
    m.getPanes().overlayPane.appendChild(img);
    m.on("zoomend viewreset", this._update, this);
  },
  onRemove(m) { this._img.remove(); m.off("zoomend viewreset", this._update, this); },
  getAttribution() { return this.options.attribution; },
  setOpacity(o) { this.options.opacity = o; if (this._img) this._img.style.opacity = o; return this; },
  _update() {
    const img = this._img, w = img.naturalWidth, h = img.naturalHeight;
    if (!w) return;
    const [p0, p1, p2] = this._corners.map(c => this._map.latLngToLayerPoint(c));
    img.style.width = `${w}px`; img.style.height = `${h}px`;
    img.style.transform = `matrix(${(p1.x - p0.x) / w}, ${(p1.y - p0.y) / w}, ${(p2.x - p0.x) / h}, ${(p2.y - p0.y) / h}, ${p0.x}, ${p0.y})`;
  },
});
let oldLayer = null;
// A story inside a regional old map can lay it over its small locator; the tightest map wins (Taberd beats China for Hà Nội).
const area = ([[a, b], [c, d]]) => (c - a) * (d - b);
const oldMapFor = c => OLD_MAPS.filter(m => m.view && c.lat >= m.view[0][0] && c.lat <= m.view[1][0] && c.lng >= m.view[0][1] && c.lng <= m.view[1][1])
  .sort((x, y) => area(x.view) - area(y.view))[0] ?? OLD_MAPS[0]; // Moll 1719 is the one world map drawn over every story spot

// Pin glyphs by kind of story, drawn in a 12x12 box.
const KINDS = {
  bian: ["Bí ẩn", '<path d="M1 6Q6 0 11 6 6 12 1 6Z"/><circle cx="6" cy="6" r="1.8" fill="currentColor"/>'],
  tran: ["Chiến trận", '<path d="M2 2l8 8M10 2l-8 8M1 8l3 3M11 8l-3 3"/>'],
  bien: ["Biển cả", '<path d="M6 2.5v8M3.5 4.5h5M1.5 7.5q4.5 5.5 9 0"/><circle cx="6" cy="1.8" r="1"/>'],
  vua: ["Vua chúa", '<path d="M1.5 9.5 1 3l3 3 2-4.5L8 6l3-3-.5 6.5Z"/>'],
  khampha: ["Khám phá", '<circle cx="6" cy="6" r="4"/><path d="M6 .5v11M.5 6h11"/>'],
  doi: ["Đời thường", '<path d="M1 2.5h3.5q1.5 0 1.5 1.5v6q0-1-1.5-1H1ZM11 2.5H7.5Q6 2.5 6 4v6q0-1 1.5-1H11Z"/>'],
};
const glyph = k => `<svg viewBox="0 0 12 12" aria-hidden="true">${KINDS[k][1]}</svg>`;

// Sea creatures and ships from heraldic engravings (Fox-Davies 1904, de Bara 1581; public domain, Wikimedia Commons),
// multiplied onto the map like the rest of the decor pane, so their white fill turns into the paper. [lat, lng, file, width px, mirrored]; kept clear of OCEANS names.
const SEA_ART = [[-32, -18, "dragon", 96], [32, -165, "dolphin", 92, true], [-40, -115, "triton", 74], [-28, 62, "dolphin", 80],
  [38, -42, "ship", 70], [-12, -150, "ship", 64, true], [-42, 140, "ship", 60]];
// Ocean names lettered like an old chart: spaced italic capitals on a gentle arc, Latin name beneath.
const OCEANS = [
  [8, -150, "Thái Bình Dương", "Mare Pacificum", 300],
  [22, -45, "Đại Tây Dương", "Oceanus Occidentalis", 260],
  [-12, 78, "Ấn Độ Dương", "Mare Indicum", 240],
  [78, 10, "Bắc Băng Dương", "Oceanus Glacialis", 260],
  [-63, -40, "Nam Đại Dương", "Oceanus Australis", 260],
  [13, 114, "Biển Đông", "", 130],
];
const oceanLabel = ([, , name, latin, w0], i, _, w = Math.max(w0, name.length * 22)) => `<svg viewBox="0 0 ${w} 70" aria-hidden="true">
  <path id="arc${i}" d="M6 46 Q${w / 2} ${46 - w / 9} ${w - 6} 46" fill="none"/>
  <text><textPath href="#arc${i}" startOffset="50%" text-anchor="middle" class="ocean-name">${name}</textPath></text>
  ${latin ? `<text x="${w / 2}" y="64" text-anchor="middle" class="ocean-latin">${latin}</text>` : ""}</svg>`;
const unwrap = pts => pts.reduce((out, [lat, lng]) => { // shortcut path across the date line instead of around the world
  const prev = out.at(-1);
  out.push([lat, prev ? lng + 360 * Math.round((prev[1] - lng) / 360) : lng]);
  return out;
}, []);

const watercolor = () => L.tileLayer("https://tiles.stadiamaps.com/tiles/stamen_watercolor/{z}/{x}/{y}.jpg", {
  maxZoom: 16,
  attribution: '&copy; <a href="https://stadiamaps.com/">Stadia Maps</a> &copy; <a href="https://stamen.com/">Stamen Design</a> &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
});

// Fantasy-map relief: illustrated mountains, hills, dunes and trees (Azgaar's Fantasy Map Generator, MIT, see relief/LICENSE)
// scattered over real ranges, deserts and forests by make_relief.py, drawn on canvas tiles so 12k icons stay cheap.
const RELIEF_ICONS = [["mount-1", "mount-2", "mount-3", "mount-4", "mount-5", "mount-6"], ["mountSnow-1", "mountSnow-2", "mountSnow-3"],
  ["hill-1", "hill-2", "hill-3", "hill-4"], ["dune-1"], ["conifer-1"], ["deciduous-1", "deciduous-2"], ["palm-1"]]; // order matches make_relief.py
const RELIEF_SIZE = [46, 50, 34, 30, 22, 22, 22];
const Relief = L.GridLayer.extend({
  initialize(points, imgs, opts) { this._pts = points; this._imgs = imgs; L.setOptions(this, opts); },
  createTile(c) {
    const t = document.createElement("canvas"), s = this.getTileSize(), r = window.devicePixelRatio || 1;
    t.width = s.x * r; t.height = s.y * r;
    const ctx = t.getContext("2d"), W = 256 * 2 ** c.z, ox = c.x * s.x, oy = c.y * s.y;
    ctx.scale(r, r);
    for (const [lat, lng, k] of this._pts[Math.min(c.z, 5)] || []) {
      const p = this._map.project([lat, lng], c.z), n = RELIEF_SIZE[k];
      let x = ((p.x - ox) % W + W) % W; if (x > W - 40) x -= W; // wrapped world copies
      const y = p.y - oy;
      if (x < -n || x > s.x + n || y < -4 || y > s.y + n) continue;
      const v = this._imgs[k], img = v[Math.abs(Math.round(lat * 97 + lng * 31)) % v.length];
      ctx.drawImage(img, x - n / 2, y - n * .8, n, n);
    }
    return t;
  },
});

// Coastal ripple lines, the way fantasy and old sea charts hatch the water along every shore. Each ring is drawn as a
// wide stroke with a slightly narrower one cut out of it, then the land itself is cut out so lines stay on the sea.
const RIPPLES = [[22, .14], [15, .22], [9, .32], [4, .42]]; // px from the shore (outermost first), ink opacity
const Ripples = L.GridLayer.extend({
  initialize(rings, opts) {
    this._rings = rings.map(r => {
      const b = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < r.length; i += 2) {
        b[0] = Math.min(b[0], r[i] / 10); b[2] = Math.max(b[2], r[i] / 10);
        b[1] = Math.min(b[1], r[i + 1] / 10); b[3] = Math.max(b[3], r[i + 1] / 10);
      }
      return { r, b };
    });
    L.setOptions(this, opts);
  },
  createTile(c) {
    const t = document.createElement("canvas"), s = this.getTileSize(), q = window.devicePixelRatio || 1;
    t.width = s.x * q; t.height = s.y * q;
    const ctx = t.getContext("2d"), ox = c.x * s.x, oy = c.y * s.y, m = 24, path = new Path2D();
    const nw = this._map.unproject([ox - m, oy - m], c.z), se = this._map.unproject([ox + s.x + m, oy + s.y + m], c.z);
    let any = false;
    for (const { r, b } of this._rings) for (const k of [-360, 0, 360]) { // world copies either side
      if (b[2] + k < nw.lng || b[0] + k > se.lng || b[3] < se.lat || b[1] > nw.lat) continue;
      if (Math.max(b[2] - b[0], b[3] - b[1]) * 2 ** c.z < 4) continue; // islets would become ink bullseyes when zoomed out
      any = true;
      for (let i = 0; i < r.length; i += 2) {
        const p = this._map.project([r[i + 1] / 10, r[i] / 10 + k], c.z);
        i ? path.lineTo(p.x - ox, p.y - oy) : path.moveTo(p.x - ox, p.y - oy);
      }
      path.closePath();
    }
    if (!any) return t;
    ctx.scale(q, q); ctx.lineJoin = ctx.lineCap = "round";
    for (const [d, a] of RIPPLES) {
      ctx.globalCompositeOperation = "source-over"; ctx.strokeStyle = `rgba(38, 66, 84, ${a})`; ctx.lineWidth = 2 * d + .7; ctx.stroke(path);
      ctx.globalCompositeOperation = "destination-out"; ctx.strokeStyle = "#000"; ctx.lineWidth = 2 * d - .7; ctx.stroke(path); // opaque, or it only half erases
    }
    ctx.fillStyle = "#000"; ctx.fill(path); // still destination-out: clear the land
    return t;
  },
});

function initMap() {
  map = L.map("map", { worldCopyJump: true, minZoom: 2, maxZoom: 14 }).setView([25, 60], 2);
  // shortcut: Stadia serves these keyless only on localhost; register the domain (free tier) before publishing.
  watercolor().addTo(map);
  Promise.all([fetch("relief.json").then(r => r.json()), ...RELIEF_ICONS.map(v => Promise.all(v.map(f => {
    const i = new Image(); i.src = `relief/${f}.svg`; return i.decode().then(() => i);
  })))]).then(([pts, ...imgs]) => new Relief(pts, imgs, { minZoom: 2, maxZoom: 7, pane: "relief", zIndex: 2 }).addTo(map))
    .catch(() => {}); // decoration only: the map works without it
  fetch("coast.json").then(r => r.json()).then(rings => new Ripples(rings, { minZoom: 2, maxZoom: 7, pane: "relief", zIndex: 1 }).addTo(map))
    .catch(() => {});
  // Antique chart furniture: a compass rose (click = back to the whole world) and a checkered league scale.
  L.control.scale({ imperial: false, maxWidth: 140, position: "topleft" }).addTo(map);
  const Rose = L.Control.extend({ onAdd() {
    const b = L.DomUtil.create("button", "rose-ctl");
    b.type = "button"; b.title = "Về toàn cảnh thế giới"; b.setAttribute("aria-label", b.title);
    b.innerHTML = ROSE_SVG;
    L.DomEvent.disableClickPropagation(b);
    b.onclick = () => map.flyTo([25, 60], 2, { duration: 1.2 });
    return b;
  } });
  new Rose({ position: "topright" }).addTo(map);
  if ("geolocation" in navigator) new (L.Control.extend({ onAdd() {
    const b = L.DomUtil.create("button", "chip near-ctl");
    b.type = "button"; b.textContent = "Gần tôi"; b.title = "Tìm những câu chuyện gần chỗ bạn";
    L.DomEvent.disableClickPropagation(b);
    b.onclick = () => navigator.geolocation.getCurrentPosition(p => nearMe({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => { document.getElementById("journey-note").textContent = "Không lấy được vị trí. Hãy cho phép trình duyệt dùng vị trí rồi thử lại."; },
      { timeout: 10000, maximumAge: 600000 });
    return b;
  } }))({ position: "topright" }).addTo(map);
  map.createPane("fog").style.zIndex = 450; // above borders, below pins
  map.createPane("relief").style.zIndex = 455; // drawn over the fog, the way a chart's mountains sit on its paper
  map.getPane("relief").style.pointerEvents = "none";
  map.getPane("fog").style.pointerEvents = "none";
  fog = new Fog().addTo(map);
  pins = L.markerClusterGroup({
    showCoverageOnHover: false, maxClusterRadius: 60,
    iconCreateFunction: cl => L.divIcon({ html: `<span>${cl.getChildCount()}</span>`, className: `cluster${cl.getAllChildMarkers().some(m => m.options.today) ? " today" : ""}`, iconSize: [44, 44] }),
  }).addTo(map);
  const range = document.getElementById("era-range");
  range.max = SNAPS.length - 1;
  range.value = snapOf(1279);
  // tick marks on the slider where stories exist
  document.getElementById("era-ticks").innerHTML = [...new Set(cards.map(c => snapOf(c.year)))].map(i => `<option value="${i}"></option>`).join("");
  map.createPane("decor").style.zIndex = 460; // above the fog; CSS multiplies the whole pane into the map so it reads as printed ink
  map.getPane("decor").style.pointerEvents = "none";
  // the creatures are chart decoration for the open ocean; zoomed in on a coast they would just float over the water
  const deep = () => map.getContainer().classList.toggle("deep", map.getZoom() > 5);
  map.on("zoomend", deep); deep();
  SEA_ART.forEach(([lat, lng, f, w, flip]) => L.marker([lat, lng], { pane: "decor", interactive: false, keyboard: false,
    icon: L.divIcon({ className: "sea-art", iconSize: [w, w], html: `<img src="sea/${f}.png" alt=""${flip ? ' style="transform:scaleX(-1)"' : ""}>` }) }).addTo(map));
  OCEANS.forEach((o, i) => L.marker([o[0], o[1]], {
    pane: "decor", interactive: false, keyboard: false,
    icon: L.divIcon({ className: "ocean", iconSize: [Math.max(o[4], o[2].length * 22), 70], html: oceanLabel(o, i) }),
  }).addTo(map));
  routeLayer = L.layerGroup().addTo(map);
  const om = document.getElementById("oldmap"), fade = document.getElementById("oldmap-fade");
  OLD_MAPS.forEach((m, i) => om.add(new Option(m.name, i)));
  om.onchange = () => {
    if (oldLayer) map.removeLayer(oldLayer);
    const m = OLD_MAPS[om.value];
    fade.hidden = !m;
    oldLayer = m && oldLayerOf(m);
    if (!oldLayer) return;
    oldLayer.setOpacity(fade.value / 100).addTo(map);
    if (m.view) map.flyToBounds(m.view, { duration: 1.2 });
  };
  fade.oninput = () => oldLayer?.setOpacity(fade.value / 100);
  // Legend box in the corner of the chart, like the key on an old map; folded on phones so it doesn't cover the sea.
  const Legend = L.Control.extend({ onAdd() {
    const d = L.DomUtil.create("details", "map-legend");
    d.open = !matchMedia("(max-width: 560px)").matches;
    d.innerHTML = `<summary>Chú giải</summary><div class="legend">${
      Object.keys(KINDS).map(k => `<span><i class="seal">${glyph(k)}</i>${KINDS[k][0]}</span>`).join("")}${
      [["mount-2", "Núi"], ["mountSnow-1", "Núi tuyết"], ["hill-1", "Cao nguyên"], ["dune-1", "Sa mạc"], ["conifer-1", "Rừng thông"], ["palm-1", "Rừng nhiệt đới"]]
        .map(([f, t]) => `<span><img src="relief/${f}.svg" alt="" width="26" height="26">${t}</span>`).join("")}</div>`;
    L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d);
    return d;
  } });
  new Legend({ position: "bottomright" }).addTo(map);
  const pick = document.getElementById("journey");
  const byId = new Map(cards.map(c => [c.id, c]));
  JOURNEYS.forEach((j, i) => { j.stops = j.ids.map(id => byId.get(id)).filter(Boolean); pick.add(new Option(`${j.name} (${j.stops.length} chặng)`, i)); });
  console.assert(JOURNEYS.every(j => j.stops.length === j.ids.length), "journey id missing from cards.json");
  pick.onchange = () => {
    journey = pick.value === "" ? null : JOURNEYS[pick.value];
    if (journey) { era = null; map.flyToBounds(L.latLngBounds(unwrap(journey.stops.map(c => [c.lat, c.lng]))), { padding: [40, 40], duration: 1.2 }); }
    drawPins();
  };
  range.oninput = () => { era = +range.value; journey = null; pick.value = ""; drawPins(); };
  document.getElementById("era-all").onclick = () => { era = null; journey = null; pick.value = ""; drawPins(); };
  drawPins();
}

// Your position never leaves the browser: it only picks the three nearest stories.
let meMarker;
function nearMe(me) {
  const near = cards.map(c => [km(me, c), c]).sort((a, b) => a[0] - b[0]).slice(0, 3);
  era = null; journey = null; document.getElementById("journey").value = ""; drawPins();
  meMarker?.remove();
  meMarker = L.circleMarker([me.lat, me.lng], { radius: 7, color: "#1f4e6e", weight: 2, fillColor: "#3b7ea8", fillOpacity: .9 }).addTo(map)
    .bindPopup(`<div class="meta">Bạn đang ở đây</div><h3>Ba câu chuyện gần bạn nhất</h3><ul class="near-list">${near.map(([d, c]) =>
      `<li><a href="#/c/${esc(c.id)}">${esc(c.title)}</a> <span class="meta">${Math.round(d).toLocaleString("vi")} km</span></li>`).join("")}</ul>`);
  map.once("moveend", () => meMarker.openPopup());
  map.flyToBounds(L.latLngBounds(unwrap([[me.lat, me.lng], ...near.map(([, c]) => [c.lat, c.lng])])), { padding: [50, 50], maxZoom: 9, duration: 1.2 });
}

function drawPins() {
  const shown = journey ? journey.stops : cards.filter(c => era === null || snapOf(c.year) === era);
  pins.clearLayers(); routeLayer.clearLayers();
  const path = journey && unwrap(shown.map(c => [c.lat, c.lng]));
  if (journey) {
    L.polyline(path, { color: "#3b2414", weight: 6, opacity: .15, interactive: false }).addTo(routeLayer); // ink bleed
    L.polyline(path, { color: "#6e2a12", weight: 2.5, dashArray: "2 9", lineCap: "round", className: "route", interactive: false }).addTo(routeLayer);
  }
  document.getElementById("journey-note").innerHTML = journey ? `${esc(journey.note)} <a href="#/hanh-trinh/${JOURNEYS.indexOf(journey)}">Đọc trọn hành trình →</a>` : "";
  shown.forEach((c, i) => (journey ? routeLayer : pins).addLayer(
    L.marker(journey ? path[i] : [c.lat, c.lng], {
      title: c.title, alt: c.title, today: !journey && nearToday(c),
      icon: L.divIcon({ className: `seal ${c.verdict}${seen.has(c.id) ? " seen" : ""}${journey ? " stop" : ""}${!journey && nearToday(c) ? " today" : ""}`, iconSize: [26, 26], html: journey ? `${i + 1}` : glyph(c.kind) }),
    }).bindPopup(`<div class="meta">${KINDS[c.kind][0]} · ${yearText(c.year)} · ${esc(c.place)}</div>
      <h3>${esc(c.title)}</h3><p>${esc(c.teaser)}</p>
      <a href="#/c/${esc(c.id)}">Đọc trang này →</a>`)
  ));
  const name = journey ? `Hành trình: ${journey.name}` : era === null ? "Mọi thời đại" : `${snapLabel(era)} → ${era + 1 < SNAPS.length ? snapLabel(era + 1).slice(4) : "nay"}`;
  document.getElementById("era-vn").textContent = journey || era === null ? "" : `Ở Việt Nam: ${vnSpan(era)}`;
  document.getElementById("era-name").textContent = name;
  document.getElementById("era-range").setAttribute("aria-valuetext", name);
  document.getElementById("era-all").setAttribute("aria-pressed", era === null);
  const todays = shown.filter(c => !journey && nearToday(c)).length;
  document.getElementById("era-count").textContent = `· ${shown.length} câu chuyện, đã khám phá ${shown.filter(c => seen.has(c.id)).length}${todays ? ` · ${todays} dấu sáng là chuyện xảy ra trong tuần này năm xưa` : ""}`;
  drawBorders();
}

// First visit: a card on the chart says what this place is and hands over one story to start with.
const WELCOME_KEY = "nhatky-chao", welcomeBox = document.getElementById("welcome");
const closeWelcome = () => { welcomeBox.hidden = true; try { localStorage.setItem(WELCOME_KEY, "1"); } catch {} };
welcomeBox.querySelectorAll("a, button").forEach(el => el.addEventListener("click", closeWelcome));
function welcome() {
  let done = seen.size > 0;
  try { done ||= !!localStorage.getItem(WELCOME_KEY); } catch {}
  if (done) return;
  const t = todayCard().card;
  welcomeBox.querySelector(".welcome-go").href = `#/c/${t.id}`;
  welcomeBox.querySelector(".welcome-title").textContent = t.title;
  welcomeBox.hidden = false;
}

function showMap() {
  mapView.hidden = false; app.hidden = true;
  if (map) { map.invalidateSize(); drawPins(); fog.draw(); } else initMap();
  welcome();
  // first map view of the session: the chart unrolls from the middle and the ink soaks in
  try {
    if (!sessionStorage.getItem("nhatky-mo-ban-do") && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      sessionStorage.setItem("nhatky-mo-ban-do", "1");
      mapView.classList.add("unroll");
      setTimeout(() => mapView.classList.remove("unroll"), 2600);
    }
  } catch { /* storage blocked: skip the flourish */ }
}

function goRandom() {
  const current = location.hash.split("/c/")[1];
  const pool = cards.filter(c => c.id !== current);
  location.hash = `#/c/${pool[Math.floor(Math.random() * pool.length)].id}`;
}

const mapView = document.getElementById("map-view");
let lastView = "#/";

// --- timeline: every story on one long scroll, in date order, with the gaps between them marked ---
function renderTimeline() {
  const list = [...cards].sort((x, y) => x.year - y.year);
  const gap = (a, b) => b.year - a.year;
  app.innerHTML = `<section class="timeline">
    <h1>Dòng thời gian</h1>
    <p class="meta">${list.length} câu chuyện xếp theo năm, từ ${yearText(list[0].year)} đến ${yearText(list.at(-1).year)}. Kéo ngang, lăn chuột hoặc dùng phím mũi tên.</p>
    <div class="tl-scroll" tabindex="0" aria-label="Dòng thời gian, kéo ngang để xem">
      <ol class="tl-track">${list.map((c, i) => `${i && gap(list[i - 1], c) >= 500 ? `<li class="tl-gap" aria-hidden="true"><span>≈ ${gap(list[i - 1], c).toLocaleString("vi")} năm</span></li>` : ""}
        <li class="tl-item ${c.verdict}${seen.has(c.id) ? " seen" : ""}">
          <span class="tl-year">${yearText(c.year).replace("năm ", "")}</span>
          <span class="tl-dot seal ${c.verdict}">${glyph(c.kind)}</span>
          <a class="tl-card" href="#/c/${esc(c.id)}"><span class="meta">${esc(c.place)}</span><strong>${esc(c.title)}</strong><small>Việt Nam: ${vnEra(c.year)}</small></a>
        </li>`).join("")}</ol>
    </div>
  </section>`;
  const sc = app.querySelector(".tl-scroll");
  // a vertical wheel scrolls the timeline sideways; trackpads that already scroll sideways are left alone
  sc.addEventListener("wheel", e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { sc.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
}

// --- journey told by scrolling: a sticky map flies to each stop as its card reaches mid-screen ---
let trekMap = null;
function renderJourney(i) {
  const j = JOURNEYS[i], stops = j.ids.map(id => cards.find(c => c.id === id)).filter(Boolean);
  app.innerHTML = `<section class="trek">
    <a class="back" href="#/">← Về bản đồ</a>
    <h1>${esc(j.name)}</h1><p class="lead">${esc(j.note)} Kéo xuống để đi qua ${stops.length} chặng.</p>
    <div id="trek-map" class="trek-map" role="img" aria-label="Bản đồ hành trình ${esc(j.name)}"></div>
    <ol class="trek-steps">${stops.map((c, k) => `<li class="trek-step" data-k="${k}">
      <span class="trek-no">${k + 1}</span>
      <div class="meta">${KINDS[c.kind][0]} · ${yearText(c.year)} · ${esc(c.place)}</div>
      <h2><a href="#/c/${esc(c.id)}">${esc(c.title)}</a></h2>
      <p>${esc(c.teaser)}</p>
      <a class="trek-go" href="#/c/${esc(c.id)}">${seen.has(c.id) ? "Đã đọc, đọc lại" : "Đọc trọn trang"} →</a></li>`).join("")}</ol>
    <p class="trek-end">Hết hành trình. <a href="#/ho-chieu">Xem huy hiệu trong hộ chiếu →</a></p>
  </section>`;
  const path = unwrap(stops.map(c => [c.lat, c.lng]));
  trekMap = L.map("trek-map", { zoomControl: false, scrollWheelZoom: false, worldCopyJump: true }).fitBounds(path, { padding: [30, 30] });
  watercolor().addTo(trekMap);
  L.polyline(path, { color: "#3b2414", weight: 6, opacity: .15 }).addTo(trekMap);
  L.polyline(path, { color: "#6e2a12", weight: 2.5, dashArray: "2 9", lineCap: "round", className: "route" }).addTo(trekMap);
  const marks = stops.map((c, k) => L.marker(path[k], { keyboard: false,
    icon: L.divIcon({ className: `seal ${c.verdict} stop`, iconSize: [26, 26], html: `${k + 1}` }) }).addTo(trekMap));
  const steps = [...app.querySelectorAll(".trek-step")];
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const k = +e.target.dataset.k;
    steps.forEach(s => s.classList.toggle("on", s === e.target));
    marks.forEach((m, n) => m.getElement()?.classList.toggle("here", n === k));
    trekMap.flyTo(path[k], Math.max(trekMap.getZoom(), 5), { duration: 1.4 });
  }), { rootMargin: "-45% 0px -45% 0px" });
  steps.forEach(s => io.observe(s));
  trekMap.on("unload", () => io.disconnect());
}

// Daily puzzle: everyone gets the same story each day and has 4 tries to guess its year.
// shortcut: answers live in cards.json, so anyone reading the source can cheat; fine for a casual game.
const QUIZ_KEY = "nhatky-do", TRIES = 4;
const quizCard = (d = dayNo()) => { const byId = [...cards].sort((x, y) => x.id.localeCompare(y.id)); return byId[(d * 37 + 11) % byId.length]; };
const tolerance = y => Math.max(5, Math.round((NOW_Y - y) * .1)); // within 10% of how long ago it was
const mask = t => t.replace(/\d[\d.,]{2,}/g, "▢▢▢▢"); // hide years and big numbers that give the answer away
console.assert(mask("Hà Nội 1902: 1.000 người, 15 tuổi") === "Hà Nội ▢▢▢▢: ▢▢▢▢ người, 15 tuổi", "mask");
const quizState = () => { try { const q = JSON.parse(localStorage.getItem(QUIZ_KEY)); if (q?.day === dayNo()) return q; } catch {} return { day: dayNo(), guesses: [] }; };
const mark = (g, y) => (Math.abs(g - y) <= tolerance(y) ? "🟩" : Math.abs(g - y) <= 3 * tolerance(y) ? "🟨" : "🟥") + (Math.abs(g - y) <= tolerance(y) ? "" : g < y ? "⬆" : "⬇");
function renderQuiz() {
  const c = quizCard(), q = quizState(), won = q.guesses.some(g => Math.abs(g - c.year) <= tolerance(c.year)), over = won || q.guesses.length >= TRIES;
  const save = () => { try { localStorage.setItem(QUIZ_KEY, JSON.stringify(q)); } catch {} };
  const now = new Date(), title = `Đố năm ${now.getDate()}/${now.getMonth() + 1}`;
  app.innerHTML = folio(`<section class="passport quiz">
    <h1>${title}</h1>
    <p class="meta">Chuyện này xảy ra năm nào? Bạn có ${TRIES} lần đoán. Trúng trong khoảng ±${tolerance(c.year).toLocaleString("vi")} năm là thắng. Mỗi ngày một câu, ai cũng nhận cùng một câu.</p>
    ${c.images?.[0] ? `<span class="mount"><img class="sketch" src="${pic(c.images[0])}" alt="Ảnh gợi ý"></span>` : ""}
    <p class="lead">${KINDS[c.kind][0]} · ${esc(c.place)}</p>
    <p><strong>${esc(mask(c.title))}</strong></p>
    <p>${esc(mask(c.teaser))}</p>
    <ol class="quiz-tries">${q.guesses.map(g => `<li>${yearText(g)} <span aria-hidden="true">${mark(g, c.year)}</span> · ${Math.abs(g - c.year) <= tolerance(c.year) ? "trúng" : g < c.year ? "muộn hơn" : "sớm hơn"}</li>`).join("")}</ol>
    ${over ? `<p class="quiz-end" role="status">${won ? `Trúng rồi! Đó là ${yearText(c.year)}.` : `Hết lượt. Đáp án là ${yearText(c.year)}.`} Quay lại ngày mai để đoán câu mới.</p>
      <div class="actions"><a class="today-go" href="#/c/${esc(c.id)}">Đọc chuyện này →</a><button class="chip" type="button" data-share-quiz>Khoe kết quả</button></div>`
    : `<form class="quiz-form">
      <label for="quiz-y">Năm bạn đoán: <strong id="quiz-out"></strong></label>
      <input id="quiz-y" type="range" min="0" max="1000" value="${q.guesses.length ? Math.round(agePos(q.guesses.at(-1)) * 1000) : 300}">
      <div class="quiz-row"><button class="chip" type="button" data-step="-1" aria-label="Sớm hơn một chút">−</button><button class="chip" type="button" data-step="1" aria-label="Muộn hơn một chút">+</button>
      <button class="compass" type="submit">Đoán (còn ${TRIES - q.guesses.length} lượt)</button></div>
    </form>`}
  </section>`);
  if (over) {
    const text = `Nhật Ký Thám Hiểm · ${title}\n${q.guesses.map(g => mark(g, c.year)).join(" ")}${won ? "" : " ❌"}\n${location.href.split("#")[0]}#/do`;
    app.querySelector("[data-share-quiz]").onclick = async e => {
      try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); e.target.textContent = "Đã chép, dán vào tin nhắn"; } } catch {}
    };
    return;
  }
  const range = app.querySelector("#quiz-y"), out = app.querySelector("#quiz-out");
  let year = posYear(range.value / 1000);
  const show = () => { out.textContent = yearText(year); range.setAttribute("aria-valuetext", yearText(year)); };
  range.oninput = () => { year = posYear(range.value / 1000); show(); };
  app.querySelectorAll("[data-step]").forEach(b => b.onclick = () => { // finer than the slider: about 1% of the years ago
    year = Math.min(NOW_Y, year + Number(b.dataset.step) * Math.max(1, Math.round((NOW_Y - year) / 100)));
    range.value = Math.round(agePos(year) * 1000); show();
  });
  show();
  app.querySelector(".quiz-form").onsubmit = e => { e.preventDefault(); q.guesses.push(year); save(); sfx(Math.abs(year - c.year) <= tolerance(c.year) ? "stamp" : "page"); renderQuiz(); };
}

// About: what this is, how it works, where everything comes from. Credits mirror README.md.
const link = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
function renderAbout() {
  app.innerHTML = folio(`<section class="passport about">
    <h1>Về cuốn nhật ký này</h1>
    <p class="lead">Nhật Ký Thám Hiểm gom những chuyện lịch sử có thật mà ít ai kể: chuyện lạ, chuyện nhỏ, chuyện ngược với điều ta tưởng. Mỗi chuyện là một dấu son trên bản đồ, kèm nguồn để bạn tự kiểm chứng.</p>
    <h2 class="src-title">Cách đi</h2>
    <p>Chọn một dấu son trên bản đồ, hoặc bấm <em>Bất ngờ đi</em>. Đọc xong một chuyện, bạn được đóng một con dấu vào hộ chiếu và sương mù quanh nơi ấy tan đi. Thanh thời đại cho thấy biên giới thế giới ở từng mốc thời gian.</p>
    <p>Mỗi chuyện có một nhãn: <strong>Đã xác thực</strong> khi sử liệu đáng tin đều đồng ý, <strong>Lời đồn</strong> khi chuyện được kể nhiều nhưng thiếu bằng chứng, <strong>Chưa rõ</strong> khi giới sử học còn tranh cãi.</p>
    <h2 class="src-title">Cách viết và kiểm chứng</h2>
    <p>Mỗi chuyện được biên soạn với sự trợ giúp của công cụ AI, rồi đối chiếu với các nguồn ghi ở cuối bài. Quy tắc:</p>
    <ul class="credits">
      <li>Chỉ ghi nguồn đã mở và đọc được. Nguồn chia bốn loại: sử liệu gốc, nghiên cứu, báo chí và bảo tàng, bách khoa (như Wikipedia).</li>
      <li>Con số, ngày tháng, chi tiết còn tranh cãi có chú thích nhỏ dẫn tới đúng nguồn ủng hộ nó. Bài Wikipedia được ghim vào phiên bản đã đọc, trang khác có bản lưu trên Internet Archive khi có.</li>
      <li>Không bịa lời thoại. Lời trích luôn ghi ai nói, ở đâu. Sử liệu gốc chỉ dùng bản dịch đã hết bản quyền hoặc tự dịch từ văn bản gốc.</li>
      <li>Mỗi bài tách từng nhận định: có bằng chứng, chép về sau, truyền thuyết, hay còn tranh cãi. Chủ đề còn tranh cãi thì trình bày các quan điểm cạnh nhau, kèm nguồn.</li>
      <li>Ảnh ghi rõ là tranh, ảnh chụp, hiện vật hay bản sao, kèm tác giả, giấy phép và nơi đang giữ hiện vật.</li>
    </ul>
    <p>Thấy sai? Bấm <em>Báo lỗi trong bài này</em> ở cuối mỗi chuyện. Lỗi đã sửa được ghi vào mục đính chính của bài và vào danh sách dưới đây, kèm ngày sửa.</p>
    ${(() => { const fixes = cards.flatMap(c => (c.corrections || []).map(k => ({ ...k, c }))).sort((a, b) => b.date.localeCompare(a.date));
      return fixes.length ? `<h2 class="src-title">Đính chính</h2><ul class="credits">${fixes.map(k => `<li>${esc(dmy(k.date))}, <a href="#/c/${esc(k.c.id)}">${esc(k.c.title)}</a>: ${esc(k.text)}</li>`).join("")}</ul>` : ""; })()}
    <h2 class="src-title">Giấy phép</h2>
    <p>Chữ trong các bài viết dùng giấy phép ${link("https://creativecommons.org/licenses/by-sa/4.0/deed.vi", "CC BY-SA 4.0")}, cùng giấy phép với Wikipedia mà nhiều bài dựa vào: bạn được chép, sửa, dùng lại nếu ghi nguồn và giữ cùng giấy phép. Ảnh và bản đồ cổ theo giấy phép riêng ghi dưới từng ảnh và ở mục ghi công.</p>
    <h2 class="src-title">Ghi công</h2>
    <ul class="credits">
      <li>Ảnh minh họa: ${link("https://commons.wikimedia.org/", "Wikimedia Commons")}, tác giả và giấy phép ghi dưới từng ảnh.</li>
      <li>Nền bản đồ màu nước: ${link("https://stamen.com/", "Stamen Design")} qua ${link("https://stadiamaps.com/", "Stadia Maps")}, dữ liệu ${link("https://www.openstreetmap.org/copyright", "© OpenStreetMap")}.</li>
      <li>Biên giới lịch sử: ${link("https://github.com/aourednik/historical-basemaps", "historical-basemaps")} (GPL-3.0).</li>
      <li>Bản đồ cổ: ${link("https://www.davidrumsey.com/", "David Rumsey Map Collection, David Rumsey Map Center, Stanford Libraries")} (${link("https://creativecommons.org/licenses/by-nc-sa/3.0/", "CC BY-NC-SA 3.0")}, không dùng cho mục đích thương mại), ${link("https://www.loc.gov/", "Library of Congress")} và An Nam đại quốc họa đồ của Jean-Louis Taberd (1838, phạm vi công cộng, qua Wikimedia Commons), đặt khớp tọa độ bởi ${link("https://allmaps.org/", "Allmaps")}.</li>
      <li>Địa hình và bờ biển: ${link("https://www.naturalearthdata.com/", "Natural Earth")}; biểu tượng núi, rừng: ${link("https://github.com/Azgaar/Fantasy-Map-Generator", "Fantasy Map Generator")} (MIT).</li>
      <li>Hoa văn góc khung: S. H. Redmond; rồng biển, cá heo, Triton, thuyền: A. C. Fox-Davies (1904) và Jérôme de Bara (1581); dải băng: Christopher J. Fynn (CC0). Tất cả qua Wikimedia Commons.</li>
      <li>Bản đồ chạy bằng ${link("https://leafletjs.com/", "Leaflet")}; phông chữ EB Garamond, Texturina, Pinyon Script, Charm từ ${link("https://fonts.google.com/", "Google Fonts")}.</li>
    </ul>
    <h2 class="src-title">Đọc khi không có mạng</h2>
    <p>Sau lần mở đầu tiên, chữ của mọi chuyện đã nằm sẵn trên máy. Ảnh thì chỉ những ảnh bạn đã xem. Muốn mang cả cuốn nhật ký vào bảo tàng hay lên máy bay, hãy tải hết ảnh về. Gói ảnh nặng vài chục MB, nên dùng Wi-Fi. Bản đồ nền vẫn cần mạng.</p>
    <p><button class="chip" type="button" data-offline>Tải hết ảnh về máy</button> <span class="offline-state" aria-live="polite"></span></p>
    <h2 class="src-title">Riêng tư</h2>
    <p>Trang không có tài khoản, không quảng cáo, không theo dõi. Con dấu, chuỗi ngày và lựa chọn của bạn chỉ lưu trong trình duyệt trên máy này. Xóa dữ liệu trang web là xóa hết.</p>
  </section>`);
  setupOffline(app.querySelector("[data-offline]"), app.querySelector(".offline-state"));
}

// Every story image goes into its own cache, which sw.js keeps across versions and serves when the network is gone.
async function setupOffline(btn, out) {
  if (!("caches" in window) || !navigator.serviceWorker?.controller) { btn.hidden = true; out.textContent = "Trình duyệt này chưa lưu được ảnh để đọc offline. Hãy mở lại trang một lần nữa."; return; }
  const urls = [...new Set(cards.flatMap(c => [...c.images, ...(c.compare ? [c.compare.before, c.compare.after] : [])])
    .filter(im => im.img).flatMap(im => [`img/${im.img}.webp`, `img/${im.img}-s.webp`]))];
  const cache = await caches.open("nhatky-offline");
  const keep = new Set((await cache.keys()).map(r => new URL(r.url).pathname.split("/").pop()));
  const todo = urls.filter(u => !keep.has(u.slice(4)));
  const show = () => { out.textContent = todo.length ? `Đã có ${urls.length - todo.length}/${urls.length} ảnh trên máy.` : `Đã tải đủ ${urls.length} ảnh, đọc được khi không có mạng.`; };
  show();
  btn.onclick = async () => {
    btn.disabled = true; navigator.storage?.persist?.(); // ask the browser not to clear it when space runs low
    let mb = 0, failed = 0;
    const queue = [...todo];
    const worker = async () => { for (let u; (u = queue.shift());) {
      try { const r = await fetch(u, { cache: "no-store" }); if (!r.ok) throw r.status; const b = await r.blob(); mb += b.size / 1e6; await cache.put(u, new Response(b, { headers: { "content-type": "image/webp" } })); todo.splice(todo.indexOf(u), 1); }
      catch { failed++; }
      out.textContent = `Đang tải ${urls.length - todo.length}/${urls.length} ảnh, ${mb.toFixed(1)} MB...`;
    } };
    await Promise.all([1, 2, 3, 4].map(worker));
    show(); if (failed) out.textContent += ` ${failed} ảnh chưa tải được, bấm lại để thử tiếp.`;
    btn.disabled = !todo.length;
  };
  btn.disabled = !todo.length;
}

function route() {
  if (trekMap) { trekMap.remove(); trekMap = null; }
  if (locMap) { locMap.remove(); locMap = null; }
  if (routeMap) { routeMap.remove(); routeMap = null; }
  stopAmbient();
  reading = null; progress.hidden = true; progress.style.transform = "scaleX(0)";
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  narration?.pause(); narration = null;
  endObs?.disconnect(); hiLite(null); document.body.classList.remove("focus");
  const id = decodeURIComponent(location.hash.split("/c/")[1] || "");
  const card = cards.find(c => c.id === id);
  const trek = location.hash.match(/^#\/hanh-trinh\/(\d+)$/), ji = trek && +trek[1];
  const view = card ? "story" : trek && JOURNEYS[ji] ? "journey" : location.hash === "#/dong-thoi-gian" ? "timeline" : location.hash === "#/nhat-ky" ? "feed" : location.hash === "#/ho-chieu" ? "passport" : location.hash === "#/gioi-thieu" ? "about" : location.hash === "#/do" ? "quiz" : "map";
  document.querySelectorAll(".tabs a").forEach(a => a.toggleAttribute("aria-current", a.dataset.view === view));
  if (view === "map") { lastView = "#/"; document.title = "Nhật Ký Thám Hiểm"; return showMap(); }
  mapView.hidden = true; app.hidden = false;
  if (card) { renderStory(card); document.title = `${card.title} · Nhật Ký Thám Hiểm`; window.scrollTo(0, 0); }
  else if (view === "timeline") { lastView = "#/dong-thoi-gian"; renderTimeline(); document.title = "Dòng thời gian · Nhật Ký Thám Hiểm"; }
  else if (view === "journey") { lastView = location.hash; renderJourney(ji); document.title = `${JOURNEYS[ji].name} · Nhật Ký Thám Hiểm`; window.scrollTo(0, 0); }
  else if (view === "quiz") { lastView = "#/do"; renderQuiz(); document.title = "Đố năm · Nhật Ký Thám Hiểm"; }
  else if (view === "about") { lastView = "#/gioi-thieu"; renderAbout(); document.title = "Giới thiệu · Nhật Ký Thám Hiểm"; window.scrollTo(0, 0); }
  else if (view === "passport") { lastView = "#/ho-chieu"; renderPassport(); document.title = "Hộ chiếu · Nhật Ký Thám Hiểm"; }
  else { lastView = "#/nhat-ky"; renderFeed(); document.title = "Nhật ký · Nhật Ký Thám Hiểm"; }
  app.focus({ preventScroll: true });
}

document.getElementById("random").onclick = goRandom;

// Reader-chosen text size; everything is sized in rem so scaling the root scales the page.
const SIZE_KEY = "nhatky-co-chu", SIZES = [87.5, 100, 112.5, 125, 140];
let sizeIx = (() => { try { const i = SIZES.indexOf(Number(localStorage.getItem(SIZE_KEY))); return i < 0 ? 1 : i; } catch { return 1; } })();
const applySize = () => { document.documentElement.style.fontSize = `${SIZES[sizeIx]}%`; map?.invalidateSize(); stackNotes(); };
document.querySelectorAll(".fontsize button").forEach(b => b.onclick = () => {
  sizeIx = Math.min(SIZES.length - 1, Math.max(0, sizeIx + Number(b.dataset.step)));
  applySize();
  try { localStorage.setItem(SIZE_KEY, SIZES[sizeIx]); } catch {}
});
const soundBtn = document.getElementById("sound-toggle");
const showSound = () => { soundBtn.setAttribute("aria-pressed", soundOn); soundBtn.title = soundOn ? "Tắt âm thanh" : "Bật âm thanh"; soundBtn.setAttribute("aria-label", soundBtn.title); };
soundBtn.onclick = () => { soundOn = !soundOn; try { localStorage.setItem(SOUND_KEY, soundOn ? "1" : "0"); } catch {} showSound(); sfx("page"); };
showSound();
// Candlelight (dark) mode: chosen once here, applied early by the inline script in index.html.
const THEME_KEY = "nhatky-giao-dien", themeBtn = document.getElementById("theme-toggle");
const showTheme = () => { const dark = document.documentElement.dataset.theme === "dark"; themeBtn.setAttribute("aria-pressed", dark); themeBtn.title = dark ? "Đọc trên giấy sáng" : "Đọc dưới ánh nến"; themeBtn.setAttribute("aria-label", themeBtn.title); };
themeBtn.onclick = () => { const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; try { localStorage.setItem(THEME_KEY, t); } catch {} showTheme(); };
showTheme();
applySize();
window.addEventListener("hashchange", route);

const glossary = fetch("glossary.json").then(r => (r.ok ? r.json() : {})).then(g => { GLOSS = g; }).catch(() => {}); // optional: stories work without notes
Promise.all([fetch("cards.json").then(r => r.json()), glossary])
  .then(([data]) => {
    // shuffle once per visit so the journal opens on a different page each time
    cards = data.map(c => [Math.random(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    route();
  })
  .catch(() => { app.innerHTML = `<p class="loading">Không mở được nhật ký. Hãy chạy qua một web server (xem README).</p>`; });

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
