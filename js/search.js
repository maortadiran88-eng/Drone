// ══════════ מנוע החיפוש בקטלוג: מילים בסדר חופשי, שפת שטח, דירוג ותוצאות קרובות ══════════
// קוד טהור (בלי React ובלי כתיבה לנתונים). כניסה: acBuildIndex(data), acSearch(index, query, canSeeHidden)

const AC_SEP = /[\s\-_\/\\.,'"`׳״’“”()\[\]:;+|־–—]+/g;
const acNorm = s => String(s == null ? '' : s).toLowerCase().replace(AC_SEP, '');
// כמו acNorm, אבל שומר גבול בין שני מספרים ("120-2" לא ייחשב "1202")
const acNormB = s => acNorm(String(s == null ? '' : s).toLowerCase().replace(/(\d)[\s\-_\/\\.]+(?=\d)/g, '$1~'));

// ── מילון שפת השטח. ביטוי עם רווח = כל המילים שלו צריכות להופיע באותו חלק/דגם ──
const AC_SYN = {
  'דרייבר': ['כרטיס מדחס','driver','compressor board','inverter board','ipdu'],
  'driver': ['דרייבר','כרטיס מדחס','compressor board','inverter board','ipdu'],
  'פיקוד':  ['כרטיס','board','pcb','לוח אלקטרוני'],
  'כרטיס':  ['board','pcb','card','לוח אלקטרוני'],
  'כרטיסים':['כרטיס','board','pcb','card','לוח אלקטרוני'],
  'מצוף':   ['liquid level switch','float switch'],
  'משאבה':  ['משאבת','water pump','drain pump'],
  'משאבת':  ['משאבה','water pump','drain pump'],
  'מים':    ['water'],
  'מאייד':  ['מאדה','indoor','evaporator'],
  'מאדה':   ['מאייד','indoor','evaporator'],
  'מעבה':   ['יחידה חיצונית','outdoor','condenser'],
  'רגש':    ['חיישן','sensor'],
  'חיישן':  ['רגש','sensor'],
  'מנוע':   ['motor'],
  'מאוורר': ['fan'],
  'שסתום':  ['valve'],
  'מדחס':   ['compressor'],
  'שלט':    ['remote controller','בקר'],
  'בקר':    ['controller','שלט'],
  'טושיבה': ['toshiba'],
  'גרי':    ['gree'],
  'תדיראן': ['tadiran'],
  'פריים':  ['prime'],
};

// ── "פיקוד קירי" ──
const AC_WIRED_STRONG = /(בקר|פיקוד|שלט)\s*(חוטי\s*)?קירי|wired\s*(remote|controller)|טרמוסטט|thermostat/;
const AC_WIRED_REMOTE = /remote\s*control/;
const AC_NOT_WIRED = /אלחוטי|wireless|infra|אינפרא|receiver|מקלט|כרטיס|board|pcb|לוח אלקטרוני|כבל|cable|harness|צמה|כיסוי|cover|תושבת/;
const acIsWired = text => !AC_NOT_WIRED.test(text) && (AC_WIRED_STRONG.test(text) || AC_WIRED_REMOTE.test(text));

// ── סוג הכרטיס, לדירוג בתוך דגם ──
function acCardKind(t){
  if (!/כרטיס|לוח אלקטרוני|board|pcb|card|ipdu|דרייבר/.test(t)) return 'none';
  if (/פילטר|מסנן|filter/.test(t)) return 'filter';
  if (/מאוורר|\bfan\b/.test(t)) return 'other';
  if (/מדחס|compressor|inverter|אינוורטר|ipdu|driv|דרייבר/.test(t)) return 'comp';
  if (/ראשי|main|mother/.test(t)) return 'main';
  return 'other';
}
const AC_RANK_CARD   = {main:0, comp:1, other:2, none:3, filter:4};
const AC_RANK_DRIVER = {comp:0, other:1, none:2, main:3, filter:4};

// ── אינדקס: נבנה פעם אחת. דגם שלא השתנה נלקח מהמטמון, כך שגם עריכה לא בונה הכול מחדש ──
const acModelCache = new WeakMap();

function acIndexModel(m){
  let hit = acModelCache.get(m);
  if (hit) return hit;
  const cols = m.columns || [];
  const pnIds = new Set(['tadPn','mfgPn']);
  cols.forEach(c => { if (/מק["״'׳]*ט|tadpn|mfgpn|part\s*n(o|umber)/i.test(c.name || '')) pnIds.add(c.id); });
  const words = new Set();
  const addWords = s => String(s).toLowerCase().split(AC_SEP).forEach(w => { if (w.length > 2 && !/\d/.test(w)) words.add(w); });
  const names = [m.name, ...(m.synonyms || [])].filter(Boolean);
  names.forEach(addWords);
  const parts = (m.parts || []).map(p => {
    const texts = [], pns = [];
    let ref = '';
    Object.entries(p.values || {}).forEach(([k, v]) => {
      if (v == null || v === '') return;
      if (pnIds.has(k)) pns.push(String(v));
      else if (k === 'ref') ref = acNorm(v);
      else texts.push(String(v));
    });
    if (p.tags) texts.push(String(p.tags));
    texts.forEach(addWords);
    const raw = texts.join(' ¦ ').toLowerCase();
    const exact = new Set();
    pns.forEach(v => [v, ...v.split(/[,;|\n]|\s+/)].forEach(x => { const n = acNorm(x); if (n.length > 4) exact.add(n); }));
    return {p, raw, text: texts.map(acNorm).join('¦'), textB: texts.map(acNormB).join('¦'),
            pn: pns.map(acNorm).join('¦'), exact, ref, kind: acCardKind(raw)};
  });
  hit = {parts, words, names: names.map(acNorm), namesB: names.map(acNormB).join('¦'), rawNames: names.join(' ¦ ').toLowerCase()};
  acModelCache.set(m, hit);
  return hit;
}

function acBuildIndex(data){
  const entries = [], words = new Set(), seen = new Set();
  const add = s => String(s || '').toLowerCase().split(AC_SEP).forEach(w => { if (w.length > 2 && !/\d/.test(w)) words.add(w); });
  ((data && data.brands) || []).forEach(b => {
    add(b.name);
    (b.categories || []).forEach(c => {
      add(c.name);
      const groups = [{sc: null, models: c.models || []}, ...(c.subCategories || []).map(sc => ({sc, models: sc.models || []}))];
      groups.forEach(({sc, models}) => models.forEach(m => {
        if (seen.has(m.id)) return;
        seen.add(m.id);
        const x = acIndexModel(m);
        x.words.forEach(w => words.add(w));
        if (sc) add(sc.name);
        const group = [b.name, c.name, sc ? sc.name : ''];
        entries.push({b, c, m, x,
          group: group.map(acNorm).join('¦'), groupRaw: group.join(' ¦ ').toLowerCase(),
          review: /לבדיקה/.test(group.join(' ') + ' ' + m.name), order: entries.length});
      }));
    });
  });
  Object.keys(AC_SYN).forEach(k => words.add(k));
  return {entries, words: [...words]};
}

// ── התאמת מילה ──
// מספר קצר (עד 4 ספרות) בתוך שם: "45" לא יתאים ל-"450", ו-"140" לא ל-"1400"
function acHasNumber(hay, n){
  for (let i = hay.indexOf(n); i >= 0; i = hay.indexOf(n, i + 1)) {
    const a = hay.charAt(i - 1), z = hay.charAt(i + n.length);
    if (!(a >= '0' && a <= '9') && !(z >= '0' && z <= '9')) return true;
  }
  return false;
}
const acAltIn = (alt, hay) => alt.every(w => hay.indexOf(w) >= 0);

// "gmv140" לא יתאים לדגם GMV-1400
const acHasModelCode = (names, code) => names.some(n => {
  for (let i = n.indexOf(code); i >= 0; i = n.indexOf(code, i + 1))
    if (!/\d/.test(n.charAt(i + code.length))) return true;
  return false;
});

function acModelHas(term, e, single){
  if (term.wired) return acIsWired(e.x.rawNames);
  if (term.num && !single) return acHasNumber(e.x.namesB, term.n);
  const names = e.x.names.join('¦');
  if (term.bound) return acHasModelCode(e.x.names, term.n);
  return term.alts.some(a => acAltIn(a, names + '¦' + e.group));
}
function acPartHas(term, ip, single){
  if (term.wired) return acIsWired(ip.raw);
  if (term.num && !single) return acHasNumber(ip.textB, term.n) || (term.n.length > 4 && ip.pn.indexOf(term.n) >= 0);
  if (term.alts.some(a => acAltIn(a, ip.text))) return true;
  const n = term.n;
  // מק"ט (גם חלקי): מילה עם 4 תווים ומעלה שיש בה ספרה, או חיפוש של מילה בודדת
  if ((single || (n.length > 3 && /\d/.test(n))) && ip.pn.indexOf(n) >= 0) return true;
  return single && ip.ref === n;
}

// ── שגיאת כתיב קלה: אות חסרה / מיותרת / מוחלפת / שתי אותיות בסדר הפוך ──
function acNear(a, b){
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length)
    return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i+1] && a[i+1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

function acTerms(index, query){
  let raw = String(query || '').toLowerCase().trim().split(/\s+/).filter(w => acNorm(w));
  if (!raw.length) return null;
  // מק"ט שהוקלד עם רווחים
  if (raw.length > 1 && raw.every(w => /^[\d\-\/.]+$/.test(w)) && acNorm(raw.join('')).length > 6) raw = [raw.join('')];
  // "פיקוד קירי" הופך למושג אחד
  let wired = false;
  const isKiri = w => /^ה?קירי(ת)?$/.test(acNorm(w)) || acNorm(w) === 'wired';
  const isCtl  = w => /^ה?(פיקוד|בקר|שלט)$|^(controller|remote)$/.test(acNorm(w));
  if (raw.some(isKiri) && raw.some(isCtl)) { wired = true; raw = raw.filter(w => !isKiri(w) && !isCtl(w)); }
  // "GMV 140" → "gmv140" כשקיים דגם כזה
  const merged = [];
  for (let i = 0; i < raw.length; i++) {
    const a = acNorm(raw[i]), b = i + 1 < raw.length ? acNorm(raw[i+1]) : '';
    if (/^[a-z]+$/.test(a) && /^\d/.test(b)) {
      const j = a + b;
      const found = index.entries.some(e => e.x.names.some(n => {
        const k = n.indexOf(j); return k >= 0 && !(/\d$/.test(j) && /\d/.test(n.charAt(k + j.length)));
      }));
      if (found) { merged.push(j); i++; continue; }
    }
    merged.push(a);
  }
  let corrected = false, all = null;
  const terms = merged.map(n => {
    let word = n;
    if (word.length > 3 && !/\d/.test(word) && !AC_SYN[word]) {
      if (all === null) all = index.words.join('¦');
      if (all.indexOf(word) < 0) {
        const near = index.words.filter(w => acNear(word, w));
        const best = near.find(w => AC_SYN[w]) || near[0];
        if (best) { word = best; corrected = true; }
      }
    }
    const alts = [word, ...(AC_SYN[word] || [])].map(s => s.split(' ').map(acNorm));
    // קוד דגם שלם (אותיות + מספר) שקיים בקטלוג: לא להרחיב למספר ארוך יותר
    const bound = /^[a-z]+\d+$/.test(word) && index.entries.some(e => acHasModelCode(e.x.names, word));
    return {n: word, alts, num: /^\d{1,}$/.test(word), bound};
  });
  if (wired) terms.push({wired: true, n: 'קירי', alts: []});
  return {terms, corrected, wired, full: acNorm(raw.join(''))};
}

function acSearch(index, query, canSeeHidden){
  const q = acTerms(index, query);
  if (!q) return [];
  const {terms, full} = q;
  const total = terms.length, need = Math.ceil(total / 2), single = total === 1;
  const has = w => terms.some(t => t.n === w);
  const driver = has('דרייבר') || has('driver') || has('ipdu') || (has('כרטיס') && has('מדחס'));
  const card = has('כרטיס') || has('כרטיסים') || has('פיקוד') || has('board') || has('pcb') || has('card');
  const rankOf = driver ? AC_RANK_DRIVER : card ? AC_RANK_CARD : null;
  const exactKeys = new Set([full, ...terms.map(t => t.n)].filter(k => k.length > 4));

  const rows = [];
  index.entries.forEach(e => {
    if (!canSeeHidden && (e.b.hidden || e.m.hidden)) return;
    const inModel = terms.map(t => acModelHas(t, e, single));
    const modelCount = inModel.filter(Boolean).length;
    let best = modelCount, exactPn = false;
    const found = [];
    for (const ip of e.x.parts) {
      let exact = false;
      for (const k of exactKeys) if (ip.exact.has(k)) { exact = true; break; }
      let count = 0, own = 0;
      for (let i = 0; i < total; i++) {
        const mine = acPartHas(terms[i], ip, single);
        if (mine) own++;
        if (mine || inModel[i]) count++;
      }
      if (exact) { count = total; exactPn = true; }
      else if (!own) continue;
      // בחיפוש "קירי" מוצגים רק חלקים שהם בקר קירי, או חלקים של דגם שהוא עצמו בקר קירי
      if (q.wired && !exact && !acIsWired(ip.raw)) continue;
      if (count > best) best = count;
      found.push({ip, count, exact});
    }
    if (q.wired && !found.length && !inModel[total - 1]) return;
    if (!best || best < need) return;
    const hits = found.filter(f => f.count === best)
      .sort((a, b) => (b.exact - a.exact) || (rankOf ? rankOf[a.ip.kind] - rankOf[b.ip.kind] : 0));
    rows.push({
      e, count: best, exactPn,
      nameExact: e.x.names.indexOf(full) >= 0 || terms.some(t => e.x.names.indexOf(t.n) >= 0),
      partRank: rankOf ? (hits.length ? rankOf[hits[0].ip.kind] : 9) : 0,
      hits,
    });
  });

  const anyFull = rows.some(r => r.count === total);
  const kept = anyFull ? rows.filter(r => r.count === total) : rows;
  kept.sort((a, b) =>
    (b.exactPn - a.exactPn) ||
    (a.e.review - b.e.review) ||
    (b.count - a.count) ||
    (b.nameExact - a.nameExact) ||
    (a.partRank - b.partRank) ||
    (a.e.order - b.e.order));

  const results = (anyFull ? kept : kept.slice(0, 40)).map(r => {
    const syn = r.e.m.synonyms && r.e.m.synonyms.find(s => terms.some(t => !t.wired && !t.num && acNorm(s).indexOf(t.n) >= 0));
    return {b: r.e.b, c: r.e.c, m: r.e.m, ph: r.hits.map(h => h.ip.p), ms: syn || null};
  });
  results.partial = results.length > 0 && (!anyFull || q.corrected) && !results.some((_, i) => kept[i].exactPn);
  return results;
}
