// ══════════ עוזר הקטלוג ══════════
// עונה על שאלות בעברית ובאנגלית מתוך נתוני הקטלוג שכבר נטענו בדפדפן: בלי שירות חיצוני, בלי מכסה, בלי עלות ובלי להמציא מידע.
// זה לא מודל שפה אלא מומחה-כללים שמכיר את כל הדגמים והחלקים:
//  • מזהה כוונה (מק"ט, חלק, דגם, השוואה, "באיזה דגמים", רשימות, "הופסק", שרטוטים, ספירות)
//  • מבין חצאי דגמים ("gmv-160", "160wl", "pls") ואם התשובה תלויה בדגם מציע לבחור דגם, ואז עונה
//  • מתאים מילים (קידומות עבריות, רבים, כינויים שהמנהל מגדיר, שגיאות כתיב קטנות)
//  • מציג תמיד את שורות הקטלוג עצמן, ואם אין תשובה אומר שלא מצא

const AS_PREF = 'הובלמשכ';
const AS_STOP = new Set(('מה איזה איזו אילו איך האם יש לי לך של את עם על אני רוצה צריך צריכה בבקשה תן תני תראה תראי הראה הראי מצא מצאי חפש חפשי לגבי זה זו הוא היא אם או גם כל כמה איפה מי שלו שלה שלהם שלהן בדגם לדגם הדגם דגם חלק חלקים מקט מספר קטלוגי קטלוג מהו מהי קיים קיימים נמצא נמצאים באיזה באיזו שם באנגלית בעברית ומה ואיזה אפשר תוכל תוכלי עבור בשביל כזה כזו אלו אלה הזה הזו זהו וגם אבל רק עוד ממש בערך בין לבין לעומת הבדל ההבדל ההבדלים the a an of in for is are what which how many do you have find show me part parts number model models pn sku and or between vs').split(' '));
const AS_KEY = {
  discontinued:/הופסק|הופסקו|לא מיוצר|לא מיוצרים|discontinued|obsolete/, drawings:/שרטוט|שרטוטים|תרשים|פיצוץ|drawing|diagram/,
  models:/דגמים|models/, brands:/מותגים|brands/, count:/כמה|how many/, help:/מה אתה (יודע|יכול)|עזרה|דוגמאות|איך (זה )?עובד|help/,
  back:/שלו|שלה|שלהם|שלהן|באותו|באותם|בו\b|בה\b|שם\b|its\b/,
  compare:/הבדל|שונה|שונים|השוואה|להשוות|השווה|לעומת|compare|difference|\bvs\b/, whichModels:/באיזה דגמ|אילו דגמ|בכמה דגמ|איזה דגמ|which models/,
  listParts:/אילו חלקים|איזה חלקים|רשימת חלקים|תראה (לי )?(את )?החלקים|חלקים של|חלקים ב|מה יש ב|what parts|list parts/,
};
const AS_SYN = [
  ['מדחס','קומפרסור','קמפרסור','compressor'], ['מאוורר','מאורר','ונטילטור','מפוח','fan','blower'], ['מנוע','מוטור','motor'],
  ['לוח','בקר','כרטיס','pcb','board','controller'], ['חיישן','סנסור','טרמיסטור','sensor','thermistor'], ['שסתום','וסת','valve'],
  ['מסנן','פילטר','filter'], ['שלט','רחוק','remote'], ['צינור','pipe','tube'], ['קבל','קבלים','capacitor'], ['מאייד','evaporator'],
  ['מעבה','condenser'], ['תריס','כנף','לובר','louver','flap'], ['משאבה','משאבת','pump'], ['ניקוז','drain'], ['גוף','שלד','body'], ['נתיך','fuse'],
  ['שנאי','transformer'], ['ממסר','רילאי','relay'], ['מצמד','coupling'], ['מכסה','כיסוי','cover','panel'], ['מתג','מפסק','switch'], ['מד','גלאי','detector'],
];

const asNorm = s => String(s == null ? '' : s).toLowerCase().replace(/[\u0591-\u05C7]/g, '').replace(/["'״׳`´]/g, '').replace(/[^\p{L}\p{N}\-\/\._\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const asCmp  = s => asNorm(s).replace(/[\s\-\/\._]/g, '');
const asStem = t => { t = String(t); if (/^[א-ת]+$/.test(t) && t.length > 4) t = t.replace(/(ים|ות)$/, ''); else if (/^[a-z]+$/.test(t) && t.length > 4) t = t.replace(/s$/, ''); return t; };
const asTokens = s => asNorm(s).split(' ').filter(Boolean).map(asStem);
function asMakeSyn(extra){
  const m = new Map();
  const lst = g => (Array.isArray(g) ? g : String(g == null ? '' : g).split(/[,،;\n|]+/));
  AS_SYN.concat(Array.isArray(extra) ? extra.map(lst) : []).forEach(g => { const st = (g || []).map(x => asStem(asNorm(x))).filter(Boolean); if (st.length < 2) return; st.forEach(x => { m.set(x, [...new Set([...(m.get(x) || []), ...st])]); }); });
  return m;
}
function asLev(a, b){
  if (a === b) return 0; if (Math.abs(a.length - b.length) > 2) return 3;
  const dp = Array.from({length: a.length + 1}, (_, i) => [i]); for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = Math.min(dp[i-1][j] + 1, dp[i][j-1] + 1, dp[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
  return dp[a.length][b.length];
}
function asWordMatch(a, w){
  if (a === w) return true;
  if (a.length >= 3 && w.length >= 3 && (w.startsWith(a) || (a.startsWith(w) && w.length >= 4))) return true;
  return a.length >= 5 && w.length >= 5 && asLev(a, w) <= (a.length >= 8 ? 2 : 1);
}
// חלופות של מילת שאלה: בלי קידומת עברית (ה/ו/ב/ל/מ/ש/כ), כולל כינויים נרדפים (מובנים + שהמנהל הגדיר)
function asAlts(tok, syn){
  const base = new Set([asStem(tok)]);
  if (/^[א-ת]/.test(tok) && tok.length >= 4 && AS_PREF.includes(tok[0])) { base.add(asStem(tok.slice(1))); if (tok.length >= 5 && AS_PREF.includes(tok[1])) base.add(asStem(tok.slice(2))); }
  const out = new Set(); base.forEach(b => { out.add(b); (syn.get(b) || []).forEach(x => out.add(x)); });
  return [...out];
}

function asBuildIndex(data, seeHidden){
  const models = [], parts = [], pnSet = new Set();
  syncAllModels(data).forEach(({b, c, sc, m}) => {
    if (!seeHidden && (b.hidden || m.hidden)) return;
    const al = (m.synonyms || []).map(String);
    const mi = {bid:b.id, cid:c.id, mid:m.id, brand:b.name || '', cat:c.name || '', sub:sc ? sc.name : '', name:m.name || '', cmp:asCmp(m.name), keys:[asCmp(m.name), ...al.map(asCmp)].filter(k => k.length >= 3), images:(m.images || []).length, total:0, disc:0};
    (m.parts || []).forEach(p => {
      if (!seeHidden && p.hidden) return;
      const v = p.values || {};
      const rec = {bid:b.id, cid:c.id, mid:m.id, pid:p.id, brand:mi.brand, cat:mi.cat, sub:mi.sub, model:mi.name, nameHe:String(v.nameHe || ''), nameEn:String(v.nameEn || ''), tadPn:String(v.tadPn || '').trim(), mfgPn:String(v.mfgPn || '').trim(), disc:!!p.discontinued};
      rec.words = new Set(asTokens(rec.nameHe + ' ' + rec.nameEn + ' ' + (p.tags || '') + ' ' + al.join(' ')));
      rec.words2 = new Set(asTokens(Object.keys(v).filter(k => !['nameHe', 'nameEn', 'tadPn', 'mfgPn'].includes(k)).map(k => v[k]).join(' ')));
      rec.pn = [asCmp(rec.tadPn), asCmp(rec.mfgPn)].filter(Boolean); rec.pn.forEach(x => pnSet.add(x));
      mi.total++; if (rec.disc) mi.disc++;
      parts.push(rec);
    });
    models.push(mi);
  });
  const brands = []; models.forEach(m => { let b = brands.find(x => x.id === m.bid); if (!b) brands.push(b = {id:m.bid, name:m.brand, cmp:asCmp(m.brand), models:0}); b.models++; });
  return {models, parts, brands, pnSet, syn:asMakeSyn(data.assistantSyn)};
}

function asExamples(ix){
  const ex = []; const m = ix.models.find(x => x.total > 0), p = m && ix.parts.find(x => x.mid === m.mid && x.nameHe && x.tadPn);
  if (m && p) { ex.push('מה המק"ט של ' + p.nameHe + ' בדגם ' + m.name + '?'); ex.push('באיזה דגמים יש את המק"ט ' + p.tadPn + '?'); }
  if (m) { const half = m.name.replace(/[^A-Za-z0-9]*[A-Za-z]*$/, ''); if (half && half.length >= 4 && half !== m.name && ix.models.filter(x => asCmp(x.name).startsWith(asCmp(half))).length > 1) ex.push('מה המק"ט של ' + (p ? p.nameHe : 'מנוע') + ' ב-' + half + '?'); }
  if (m) { ex.push('אילו חלקים הופסקו ב-' + m.name + '?'); ex.push('שרטוטים של ' + m.name); }
  ex.push('כמה דגמים וחלקים יש בקטלוג?');
  return ex.slice(0, 5);
}

const asRow = r => ({models:r.models, bid:r.bid, cid:r.cid, mid:r.mid, pid:r.pid, brand:r.brand, cat:r.cat, sub:r.sub, model:r.model, nameHe:r.nameHe, nameEn:r.nameEn, tadPn:r.tadPn, mfgPn:r.mfgPn, disc:r.disc});
const asPick = (arr, n) => ({rows:arr.slice(0, n), more:Math.max(0, arr.length - n)});
// חלק זהה בכמה דגמים מוצג פעם אחת עם רשימת הדגמים; הבדלים בין דגמים נשארים שורות נפרדות
function asGroup(rows){
  const g = new Map();
  rows.forEach(r => { const k = [r.nameHe, r.nameEn, r.tadPn, r.mfgPn, r.disc].join('|'); if (!g.has(k)) g.set(k, {...r, models:[r.model]}); else if (!g.get(k).models.includes(r.model)) g.get(k).models.push(r.model); });
  return [...g.values()];
}
function asCands(toks){
  const c = new Map(); const add = (k, idx) => { if (k.length >= 3 && !c.has(k)) c.set(k, idx); };
  toks.forEach((t, i) => { add(asCmp(t), [i]); if (toks[i+1]) add(asCmp(t + toks[i+1]), [i, i+1]); if (toks[i+2]) add(asCmp(t + toks[i+1] + toks[i+2]), [i, i+1, i+2]); });
  return c;
}
// זיהוי דגם בתוך השאלה, גם חלקי: מדויק > תחילית (gmv-160 ← GMV-160WL) > הכלה (160wl) > קרוב לפי כתיב
function asResolve(toks, raw, ix, used, multi){
  const cands = asCands(toks), shortQ = raw.length <= 5, found = [];
  cands.forEach((idxs, c) => {
    if (idxs.some(i => used.has(i))) return;
    if (idxs.length === 1 && (AS_STOP.has(toks[idxs[0]]) || AS_STOP.has(toks[idxs[0]].slice(1)))) return;
    const latin = /^[a-z0-9]+$/.test(c);                     // שמות דגמים לטיניים; כינוי בעברית (שדה synonyms של הדגם) נתמך בהתאמה מדויקת
    const digit = /\d/.test(c);
    let tier = 0, ms = ix.models.filter(m => m.keys.includes(c));
    if (ms.length) tier = 4;
    if (!tier && latin && !ix.pnSet.has(c)) {
      if (digit ? c.length >= 4 : (shortQ && c.length >= 3 && !ix.syn.has(asStem(c)))) { ms = ix.models.filter(m => m.keys.some(k => k.startsWith(c))); if (ms.length) tier = 3; }
      if (!tier && ((digit && c.length >= 4) || /^\d{3,}$/.test(c))) { ms = ix.models.filter(m => m.keys.some(k => k.includes(c))); if (ms.length && ms.length <= 40) tier = 2; }
      if (!tier && digit && c.length >= 6) { ms = ix.models.filter(m => m.keys.some(k => asLev(k, c) <= 1)); if (ms.length) tier = 1; }
    }
    if (tier) found.push({c, idxs, tier, ms});
  });
  const cmp = (a, b) => b.tier - a.tier || b.c.length - a.c.length || b.idxs.length - a.idxs.length;
  found.sort(cmp);
  if (!found.length) return null;
  const best = found[0]; best.key = best.idxs.map(i => toks[i]).join(' ').toUpperCase();
  if (multi) {   // השוואה: שני דגמים נפרדים
    const second = found.find(f => f !== best && f.tier >= 3 && !f.idxs.some(i => best.idxs.includes(i)) && f.ms[0] !== best.ms[0]);
    if (second && best.tier >= 3) { second.key = second.idxs.map(i => toks[i]).join(' ').toUpperCase(); best.pair = second; }
  }
  return best;
}
function asCompare(A, B, ix){
  const nm = r => asNorm(r.nameHe || r.nameEn), pa = ix.parts.filter(r => r.mid === A.mid), pb = ix.parts.filter(r => r.mid === B.mid);
  const ka = new Map(pa.map(r => [nm(r), r])), kb = new Map(pb.map(r => [nm(r), r]));
  let same = 0; const diff = [], onlyA = [], onlyB = [];
  ka.forEach((r, k) => { const o = kb.get(k); if (!o) onlyA.push(r.nameHe || r.nameEn); else if (asCmp(r.tadPn) === asCmp(o.tadPn) && asCmp(r.mfgPn) === asCmp(o.mfgPn)) same++; else diff.push((r.nameHe || r.nameEn) + ': ' + A.name + ' = ' + (r.tadPn || r.mfgPn || '—') + ' · ' + B.name + ' = ' + (o.tadPn || o.mfgPn || '—')); });
  kb.forEach((r, k) => { if (!ka.has(k)) onlyB.push(r.nameHe || r.nameEn); });
  const list = (a, n) => a.slice(0, n).join(', ') + (a.length > n ? ' ועוד ' + (a.length - n) : '');
  const parts = ['השוואה בין ' + A.name + ' (' + A.total + ' חלקים) ל-' + B.name + ' (' + B.total + ' חלקים):', same + ' חלקים זהים (שם ומק"ט).'];
  if (diff.length) parts.push('אותו חלק עם מק"ט שונה (' + diff.length + '): ' + list(diff, 5) + '.');
  if (onlyA.length) parts.push('רק ב-' + A.name + ' (' + onlyA.length + '): ' + list(onlyA, 6) + '.');
  if (onlyB.length) parts.push('רק ב-' + B.name + ' (' + onlyB.length + '): ' + list(onlyB, 6) + '.');
  if (!diff.length && !onlyA.length && !onlyB.length) parts.push('אין הבדלים ברשימת החלקים.');
  return parts.join(' ');
}

// ═════ המנוע: שאלה ← תשובה מובנית ═════
// ctx: {model, scope} שאלות המשך · {page} הדגם הפתוח · {force:[models]} בחירת המשתמש מתוך הצעה
function asAnswer(question, ix, ctx){
  ctx = ctx || {};
  const q = asNorm(question), raw = q.split(' ').filter(Boolean), ex = asExamples(ix);
  const none = (text, extra) => ({found:false, text, rows:[], more:0, actions:[], chips:ex.slice(0, 3), ...extra});
  if (!q) return none('כתבו שאלה, למשל: ' + (ex[0] || 'מה המק"ט של מנוע מאוורר?'));
  if (AS_KEY.help.test(q) && raw.length <= 6) return {found:true, help:true, text:'אני מכיר את כל הדגמים והחלקים בקטלוג ועונה על: מק"טים, חלקים, דגמים (גם חלקיים, למשל "gmv-160" או "160wl"), השוואה בין דגמים, באיזה דגמים יש חלק, חלקים שהופסקו, שרטוטים ורשימות. אם התשובה תלויה בדגם אציע לבחור. אני לא ממציא מידע, וליד כל תשובה מוצגת שורת הקטלוג עצמה. דוגמאות:', rows:[], more:0, actions:[], chips:ex};

  const toks = raw.map(t => t.replace(/^[א-ת]+-?(?=[a-z0-9])/, ''));                   // "בGMV-160" / "ב-GMV-160" ← "GMV-160"
  const used = new Set();
  const brand = ix.brands.find(b => b.cmp.length >= 3 && toks.some(t => asCmp(t) === b.cmp));
  if (brand) toks.forEach((t, i) => { if (asCmp(t) === brand.cmp) used.add(i); });
  const cands = asCands(toks);

  // מק"ט מדויק (גם קודים בלי ספרות כמו PLS-K-T, וגם כשנכתבו כמה מילים)
  let pnHits = [], pnTexts = [];
  if (!ctx.force) {
    cands.forEach((idxs, c) => { if (idxs.some(i => used.has(i)) || !ix.pnSet.has(c) || ix.models.some(m => m.keys.includes(c))) return; pnHits = pnHits.concat(ix.parts.filter(r => r.pn.includes(c))); idxs.forEach(i => used.add(i)); pnTexts.push(idxs.map(i => toks[i]).join(' ').toUpperCase()); });
    if (!pnHits.length) toks.forEach((t, i) => { if (used.has(i) || !/^[a-z0-9][a-z0-9\-\/\._]{4,}$/.test(t) || !/\d/.test(t)) return; const c = asCmp(t); if (ix.models.some(m => m.keys.some(k => k.startsWith(c)))) return; const hs = ix.parts.filter(r => r.pn.some(p => p.includes(c))); if (hs.length) { pnHits = pnHits.concat(hs); used.add(i); pnTexts.push(t.toUpperCase()); } });
  }
  // דגם: מדויק / חלקי (משפחה) / קרוב לפי כתיב
  const R = ctx.force && ctx.force.length ? {tier:5, ms:ctx.force, c:'', idxs:[], forced:true, key:''} : asResolve(toks, raw, ix, used, AS_KEY.compare.test(q));
  if (ctx.force && ctx.force.length) { const R0 = asResolve(toks, raw, ix, used, false); if (R0) R0.idxs.forEach(i => used.add(i)); }
  let models = [], others = [], family = [], fuzzy = [];
  if (R && !R.forced) R.idxs.forEach(i => used.add(i));
  if (R) {
    if (R.tier >= 4) { models = R.ms; if (!R.forced && /\d/.test(R.c)) others = ix.models.filter(m => !models.includes(m) && m.keys.some(k => k.startsWith(R.c))); }
    else if (R.tier >= 2) { if (R.ms.length === 1) models = R.ms; else family = R.ms; }
    else fuzzy = R.ms;
  }
  const famKey = R && R.key ? R.key : '';
  const catHit = ix.models.map(m => m.cat).filter((c, i, a) => c && a.indexOf(c) === i).find(c => asCmp(q).includes(asCmp(c)) && asCmp(c).length >= 4);
  const followScope = ctx.scope && ctx.scope.length ? ctx.scope : (ctx.model ? [ctx.model] : []);
  const globalQ = AS_KEY.whichModels.test(q) || AS_KEY.models.test(q) || AS_KEY.count.test(q) || AS_KEY.brands.test(q);   // שאלות כלליות לא נשארות בהקשר הדגם הקודם
  const follow = !models.length && !family.length && !pnHits.length && !globalQ && followScope.length && (AS_KEY.back.test(q) || raw.length <= 5) ? followScope : null;
  const scopeModels = models.length ? models : (family.length ? family : (follow || []));
  const inScope = r => (!scopeModels.length || scopeModels.some(m => m.mid === r.mid)) && (!brand || r.bid === brand.id) && (!catHit || r.cat === catHit);
  const label = scopeModels.length === 1 ? 'בדגם ' + scopeModels[0].name : scopeModels.length > 1 ? 'ב-' + scopeModels.length + ' דגמים' + (famKey ? ' שמתחילים ב-' + famKey : '') : brand ? 'ב-' + brand.name : '';
  const openActs = (ms, n) => ms.slice(0, n || 8).map(m => ({label:'פתח את ' + m.name, nav:[m.bid, m.cid, m.mid, '']}));
  const mk = (found, text, rs, extra) => {
    if (scopeModels.length > 1) rs = asGroup(rs);
    const pk = asPick(rs, 8);
    let acts = [];
    if (!scopeModels.length && found) { const cnt = new Map(); rs.forEach(r => { const mm = ix.models.find(m => m.mid === r.mid); if (mm) cnt.set(mm, (cnt.get(mm) || 0) + 1); }); if (cnt.size > 3) acts = [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([m]) => ({label:'רק ב-' + m.name, ask:question + ' ב-' + m.name})); }
    return {found, text:text + (others.length && found ? ' (יש גם ' + others.length + ' ' + (others.length === 1 ? 'דגם נוסף' : 'דגמים נוספים') + ' שמתחילים ב-' + (models[0] ? models[0].name : famKey) + ': ' + others.slice(0, 6).map(m => m.name).join(', ') + (others.length > 6 ? ' ועוד' : '') + '. לצמצום כתבו את שם הדגם המלא.)' : ''),
      rows:pk.rows.map(asRow), more:pk.more, actions:acts, chips:[], model:scopeModels.length === 1 ? scopeModels[0] : (scopeModels.length > 1 ? null : (ctx.model || null)), scope:scopeModels, ...extra};
  };
  // הצעה לבחור דגם (כשהתשובה תלויה בדגם)
  const choose = (text, ms, hintFn) => ({found:true, text, rows:[], more:0, actions:[], chips:[], scope:ms, model:null, redo:question,
    choose:{options:ms.slice(0, 12).map(m => ({mid:m.mid, label:m.name, sub:(hintFn ? hintFn(m) : '') || (m.brand + ' › ' + m.cat + ' · ' + m.total + ' חלקים')})), more:Math.max(0, ms.length - 12), all:ms.length > 1 ? {label:'הצג את כולם (' + ms.length + ')'} : null}});

  // ── השוואה בין שני דגמים ──
  if (R && R.pair) { const A = R.ms[0], B = R.pair.ms[0]; return {found:true, text:asCompare(A, B, ix), rows:[], more:0, chips:[], model:null, scope:[A, B], actions:openActs([A, B])}; }
  // ── רשימות וספירות ──
  if (AS_KEY.brands.test(q) && !brand) return {found:true, text:'המותגים בקטלוג: ' + ix.brands.map(b => b.name + ' (' + b.models + ' דגמים)').join(', ') + '.', rows:[], more:0, actions:[], chips:[]};
  if (AS_KEY.count.test(q) && /דגמים|חלקים|מותגים|שרטוטים|models|parts/.test(q) && !scopeModels.length) {
    const ms = ix.models.filter(m => (!brand || m.bid === brand.id) && (!catHit || m.cat === catHit));
    return {found:true, text:(brand ? 'ב-' + brand.name : 'בקטלוג') + (catHit ? ' (' + catHit + ')' : '') + ': ' + ms.length + ' דגמים, ' + ms.reduce((a, m) => a + m.total, 0).toLocaleString() + ' חלקים ו-' + ms.reduce((a, m) => a + m.images, 0) + ' שרטוטים.', rows:[], more:0, actions:[], chips:[]};
  }
  // ── מק"ט ──
  if (pnHits.length) {
    let hits = pnHits.filter((r, i, a) => a.findIndex(x => x.pid === r.pid && x.mid === r.mid) === i).filter(r => !brand || r.bid === brand.id);
    const pnT = pnTexts.join(', ');
    if (scopeModels.length) {
      const inS = hits.filter(r => scopeModels.some(m => m.mid === r.mid));
      if (!inS.length && hits.length) { const ms = new Set(hits.map(r => r.mid)); return mk(true, 'המק"ט ' + pnT + ' לא נמצא ' + label + ', אבל הוא קיים ב-' + ms.size + ' ' + (ms.size === 1 ? 'דגם אחר' : 'דגמים אחרים') + ':', hits); }
      hits = inS;
    }
    const mset = new Set(hits.map(r => r.mid));
    const pnKeys = [...cands.keys()].filter(c => ix.pnSet.has(c)), sib = ix.models.filter(m => pnKeys.some(c => m.keys.some(k => k.startsWith(c) && k !== c)));
    if (sib.length && !scopeModels.length) { const pk = mk(hits.length > 0, 'המק"ט ' + pnT + ' נמצא ב-' + mset.size + ' ' + (mset.size === 1 ? 'דגם' : 'דגמים') + '. יש גם ' + sib.length + ' ' + (sib.length === 1 ? 'דגם' : 'דגמים') + ' ששמם מתחיל כך: ' + sib.slice(0, 6).map(m => m.name).join(', ') + (sib.length > 6 ? ' ועוד' : '') + '.', hits); pk.actions = openActs(sib, 6).concat(pk.actions); return pk; }
    return mk(hits.length > 0, 'המק"ט ' + pnT + (label ? ' ' + label : '') + ' נמצא ב-' + mset.size + ' ' + (mset.size === 1 ? 'דגם' : 'דגמים') + ':', hits);
  }
  // ── הופסק ──
  if (AS_KEY.discontinued.test(q)) {
    const rs = ix.parts.filter(r => r.disc && inScope(r));
    return mk(rs.length > 0, rs.length ? 'חלקים שסומנו "הופסק" ' + (label || 'בקטלוג') + ': ' + rs.length + (rs.length > 8 ? ' (מוצגים הראשונים)' : '') + '.' : 'לא נמצאו חלקים שסומנו "הופסק" ' + (label || 'בקטלוג') + '.', rs);
  }
  // ── שרטוטים ──
  if (AS_KEY.drawings.test(q) && scopeModels.length) {
    return {found:true, text:scopeModels.slice(0, 12).map(m => 'לדגם ' + m.name + ' (' + m.brand + ') ' + (m.images ? 'יש ' + m.images + ' שרטוטים.' : 'אין שרטוטים מצורפים.')).join(' '), rows:[], more:0, chips:[], actions:openActs(scopeModels, 4), model:scopeModels.length === 1 ? scopeModels[0] : null, scope:scopeModels};
  }
  const catToks = catHit ? new Set(asTokens(catHit)) : null;
  const qt = []; toks.forEach((t, i) => { if (used.has(i)) return; const w = asStem(t); const t2 = /^[א-ת]/.test(t) && AS_PREF.includes(t[0]) ? t.slice(1) : t; if (w.length < 2 || AS_STOP.has(t) || AS_STOP.has(w) || AS_STOP.has(t2)) return; if (Object.values(AS_KEY).some(r => r.test(t))) return; if (/^\d+$/.test(t)) return; if (catHit && asCmp(catHit).includes(asCmp(t))) return; const al = asAlts(t, ix.syn); if (catToks && al.some(a => catToks.has(a))) return; qt.push(al); });
  // ── רשימת דגמים (מותג / קטגוריה) ──
  if ((AS_KEY.models.test(q) || /אילו דגם|איזה דגם/.test(q)) && !scopeModels.length && !(AS_KEY.whichModels.test(q) && qt.length)) {
    const ms = ix.models.filter(m => (!brand || m.bid === brand.id) && (!catHit || m.cat === catHit));
    if (ms.length) return {found:true, text:'הדגמים ' + (brand ? 'ב-' + brand.name : 'בקטלוג') + (catHit ? ' (' + catHit + ')' : '') + ' (' + ms.length + '): ' + ms.slice(0, 40).map(m => m.name).join(', ') + (ms.length > 40 ? ' ועוד ' + (ms.length - 40) : '') + '.', rows:[], more:0, chips:[], actions:openActs(ms, 4)};
  }
  // ── לא הבנתי איזה דגם: הצעת התאמה לפי כתיב ──
  if (fuzzy.length && !qt.length) return choose('לא מצאתי דגם בשם "' + famKey + '". אולי התכוונת לאחד מאלה?', fuzzy);

  // ── חיפוש חלק לפי שם: בדגם / במשפחה / בדגם הפתוח / בכל הקטלוג ──
  if (qt.length) {
    const need = qt.length <= 2 ? qt.length : qt.length - 1;
    const joinedQ = toks.filter((t, i) => !used.has(i) && !AS_STOP.has(t) && /[a-z0-9]/.test(t)).map(asCmp).join('');
    const run = okFn => {
      const scored = [];
      ix.parts.forEach(r => {
        if (!okFn(r)) return;
        let hit = 0, sc = 0;
        qt.forEach(alts => { let best = 0; alts.forEach(a => { r.words.forEach(w => { if (asWordMatch(a, w)) best = Math.max(best, a === w ? 4 : 3); }); if (!best) r.words2.forEach(w => { if (asWordMatch(a, w)) best = Math.max(best, 1); }); const ac = a.replace(/[^a-z0-9]/g, ''); if (ac.length >= 3 && r.pn.some(p => p.includes(ac))) best = Math.max(best, 3); }); if (best) { hit++; sc += best; } });
        if (hit < need && joinedQ.length >= 3 && r.pn.some(p => p.includes(joinedQ))) { hit = need; sc += 6; }
        if (hit >= need) scored.push({r, sc:sc + (r.disc ? -0.5 : 0)});
      });
      scored.sort((a, b) => b.sc - a.sc || (a.r.model > b.r.model ? 1 : -1));
      return scored.map(x => x.r);
    };
    // "באיזה דגמים יש <חלק>"
    if (AS_KEY.whichModels.test(q) && !scopeModels.length) {
      const rs = run(inScope), ms = [...new Set(rs.map(r => r.mid))].map(id => ix.models.find(m => m.mid === id)).filter(Boolean);
      if (!ms.length) return none('לא מצאתי דגמים שכוללים חלק כזה.', {actions:[{label:'חפש בקטלוג', search:question}]});
      return {found:true, text:'החלק נמצא ב-' + ms.length + ' ' + (ms.length === 1 ? 'דגם' : 'דגמים') + ': ' + ms.slice(0, 30).map(m => m.name).join(', ') + (ms.length > 30 ? ' ועוד ' + (ms.length - 30) : '') + '.', rows:[], more:0, chips:[], actions:openActs(ms, 6), model:null, scope:ms.slice(0, 40)};
    }
    // חצי דגם: אם התשובה שונה בין הדגמים, מציעים לבחור (ואם זהה, עונים ישר)
    if (family.length > 1 && !R.forced) {
      const rs = run(r => family.some(m => m.mid === r.mid) && (!brand || r.bid === brand.id));
      if (!rs.length) return none('בדגמים שמתחילים ב-' + famKey + ' לא מצאתי חלק כזה.', {actions:[{label:'חפש בכל הקטלוג', search:question}], scope:family});
      const g = asGroup(rs), allSame = g.length === 1 && g[0].models.length === family.length, mset = new Set(rs.map(r => r.mid));
      if (mset.size === 1) return mk(true, 'מתוך ' + family.length + ' הדגמים שמתחילים ב-' + famKey + ', החלק נמצא רק ב-' + family.find(m => m.mid === rs[0].mid).name + ':', rs);
      if (allSame || g.every(x => x.models.length === family.length)) return mk(true, 'נמצאו ' + family.length + ' דגמים שמתחילים ב-' + famKey + ', והחלק זהה בכולם:', rs);
      const hint = m => { const mine = rs.filter(r => r.mid === m.mid).slice(0, 2); return mine.length ? mine.map(r => (r.nameHe || r.nameEn) + ' · מק"ט ' + (r.tadPn || r.mfgPn || '—')).join(' | ') : 'אין חלק כזה בדגם'; };
      return choose('נמצאו ' + family.length + ' דגמים שמתחילים ב-' + famKey + ', והתשובה משתנה ביניהם. לאיזה דגם התכוונת?', family, hint);
    }
    // יש דגם מדויק וגם סיומות: אם בדגם המדויק אין, נבדוק את המשפחה
    let rs = run(inScope);
    let pageNote = '';
    const page = ctx.page && !scopeModels.length && !brand && !catHit ? ctx.page : null;
    if (page) {
      const inPage = run(r => r.mid === page.mid);
      if (inPage.length) { scopeModels.push(page); return mk(true, 'בדגם הנוכחי (' + page.name + ') מצאתי ' + inPage.length + ' ' + (inPage.length === 1 ? 'חלק שמתאים' : 'חלקים שמתאימים') + ':', inPage, {actions:[{label:'חפש בכל הקטלוג', search:question}]}); }
      if (rs.length) pageNote = 'בדגם הנוכחי (' + page.name + ') לא נמצא, אבל ';
    }
    if (!rs.length && others.length && models.length) {
      const fam = [...models, ...others];
      rs = run(r => fam.some(m => m.mid === r.mid) && (!brand || r.bid === brand.id));
      if (rs.length) { const keep = others; others = []; scopeModels.length = 0; fam.forEach(m => scopeModels.push(m)); return mk(true, 'ב-' + models[0].name + ' עצמו אין חלק כזה, אבל נמצאו ' + rs.length + ' ' + (rs.length === 1 ? 'חלק' : 'חלקים') + ' בדגמים באותה משפחה:', rs, {_k:keep}); }
    }
    if (rs.length) return mk(true, pageNote + (pageNote ? 'בקטלוג ' : '') + 'מצאתי ' + rs.length + ' ' + (rs.length === 1 ? 'חלק שמתאים' : 'חלקים שמתאימים') + ' ' + (label ? label + ' ' : '') + 'לשאלה' + (rs.length > 8 ? ' (מוצגים הראשונים)' : '') + ':', rs);
    return none('לא מצאתי חלק שמתאים' + (label ? ' ' + label : '') + '. אפשר לנסות שם אחר, שם באנגלית, או את המק"ט.', {model:scopeModels.length === 1 ? scopeModels[0] : null, actions:[{label:'חפש בכל הקטלוג', search:question}]});
  }
  // ── אין מילות חלק: רשימת חלקים של דגם / סיכום דגם / בחירה בין דגמים ──
  if (scopeModels.length === 1 && AS_KEY.listParts.test(q)) {
    const m = scopeModels[0], rs = ix.parts.filter(r => r.mid === m.mid);
    return mk(rs.length > 0, rs.length ? 'חלקים ' + label + ' (' + rs.length + (rs.length > 8 ? ', מוצגים הראשונים' : '') + '):' : 'בדגם ' + m.name + ' אין חלקים ברשימה.', rs, {actions:openActs([m], 1)});
  }
  if (scopeModels.length > 1 && !(R && R.forced)) {
    const ans = choose('נמצאו ' + scopeModels.length + ' דגמים' + (famKey ? ' שמתחילים ב-' + famKey : '') + '. בחרו דגם לפרטים:', scopeModels);
    const px = ix.parts.filter(r => r.pn.some(p => R && R.c && p.startsWith(R.c)) && !scopeModels.some(m => m.mid === r.mid));
    if (px.length) { const pk = asPick(asGroup(px), 5); ans.rows = pk.rows.map(asRow); ans.more = pk.more; ans.text += ' מצאתי גם חלקים שהמק"ט שלהם מתחיל ב-' + famKey + ':'; }
    return ans;
  }
  if (scopeModels.length) {
    const m = scopeModels[0];
    return {found:true, text:'הדגם ' + m.name + ' (' + m.brand + ' › ' + m.cat + (m.sub ? ' › ' + m.sub : '') + '): ' + m.total + ' חלקים' + (m.disc ? ', מתוכם ' + m.disc + ' הופסקו' : '') + ', ' + (m.images ? m.images + ' שרטוטים' : 'בלי שרטוטים') + '.' + (others.length ? ' (יש גם ' + others.length + ' דגמים נוספים שמתחילים ב-' + m.name + ': ' + others.slice(0, 6).map(x => x.name).join(', ') + (others.length > 6 ? ' ועוד' : '') + '.)' : ''), rows:[], more:0, model:m, scope:scopeModels,
      actions:openActs(scopeModels, 3), chips:['אילו חלקים הופסקו ב-' + m.name + '?', 'שרטוטים של ' + m.name, 'אילו חלקים יש ב-' + m.name + '?']};
  }
  return none('לא הבנתי את השאלה, או שאין לה תשובה בקטלוג. אפשר לשאול על שם חלק, מק"ט או שם דגם (גם חלקי).', {actions:[{label:'חפש בקטלוג', search:question}]});
}

// ═════ הממשק ═════
let AS_HIST = [];     // השיחה נשמרת עד רענון הדף
function AssistantPanel({data, canSeeHidden, role, init, pageMid, onOpen, onSearch, onClose}){
  const ix = useMemo(() => asBuildIndex(data, canSeeHidden), [data, canSeeHidden]);
  const [msgs, setMsgs] = useState(AS_HIST);
  const [text, setText] = useState('');
  const ctx = useRef({model:null});
  const pageModel = useMemo(() => (pageMid && ix.models.find(m => m.mid === pageMid)) || null, [ix, pageMid]);
  const [useP, setUseP] = useState(true);
  ctx.current.page = pageModel && useP ? pageModel : null;
  const box = useRef(null);
  const ask = (qs, opts) => {
    const qq = String(qs || '').trim(); if (!qq) return;
    const force = opts && opts.force ? opts.force.map(id => ix.models.find(m => m.mid === id)).filter(Boolean) : null;
    const a = asAnswer(qq, ix, {...ctx.current, force});
    if (a.model) ctx.current.model = a.model;
    if (a.scope && a.scope.length) ctx.current.scope = a.scope;
    if (!a.found && role === 'viewer') { try { fbTrackMiss(qq); } catch(e) {} }
    setMsgs(m => { const n = [...m, {u:(opts && opts.label) || qq}, {a}].slice(-40); AS_HIST = n; return n; });
    setText('');
  };
  useEffect(() => { if (init) ask(init); }, []);
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [msgs]);
  const copy = pn => { try { navigator.clipboard.writeText(pn).then(() => window.toast && window.toast('✅ המק"ט הועתק')); } catch(e) {} };
  const go = act => { if (act.nav) onOpen(...act.nav); else if (act.search) onSearch(act.search); else if (act.ask) ask(act.ask); };
  const Row = ({r}) => (
    <div className="as-row">
      <div style={{flex:1, minWidth:0}}>
        <b style={{display:'block', overflowWrap:'anywhere'}}>{r.nameHe || r.nameEn || '(ללא שם)'}{r.disc && <span className="badge" style={{marginInlineStart:6, background:'var(--red-bg)', color:'var(--red)'}}>הופסק</span>}</b>
        {r.nameHe && r.nameEn && <span className="tc-meta" style={{display:'block', direction:'ltr', textAlign:'right'}}>{r.nameEn}</span>}
        <div className="as-pns">
          {r.tadPn && <button className="as-pn" onClick={() => copy(r.tadPn)} title="העתק מק&quot;ט"><i>תדיראן</i>{r.tadPn}</button>}
          {r.mfgPn && <button className="as-pn" onClick={() => copy(r.mfgPn)} title="העתק מק&quot;ט"><i>יצרן</i>{r.mfgPn}</button>}
        </div>
        <span className="tc-meta">{r.models && r.models.length > 1 ? 'מתאים ל-' + r.models.length + ' דגמים: ' + r.models.slice(0, 5).join(', ') + (r.models.length > 5 ? ' ועוד' : '') : r.model} · {r.brand} › {r.cat}{r.sub ? ' › ' + r.sub : ''}</span>
      </div>
      <button className="btn btn-secondary btn-sm" onClick={() => onOpen(r.bid, r.cid, r.mid, r.nameHe || r.tadPn)}>פתח דגם</button>
    </div>
  );
  const first = msgs.length === 0;
  return (
    <Modal wide onClose={onClose} title="💬 עוזר הקטלוג">
      <div className="as-chat" ref={box}>
        {first && <div className="as-b"><div>שלום! אני מכיר את כל הדגמים והחלקים בקטלוג. אפשר לשאול בעברית או באנגלית, גם בלי שם דגם מלא (למשל "gmv-160"), ואם צריך אציע לבחור דגם. אני עונה רק מתוך הקטלוג.</div>
          <div className="as-chips">{asExamples(ix).map(c => <button key={c} className="as-chip" onClick={() => ask(c)}>{c}</button>)}</div></div>}
        {msgs.map((m, i) => m.u !== undefined
          ? <div key={i} className="as-u">{m.u}</div>
          : <div key={i} className="as-b">
              <div>{m.a.text}</div>
              {m.a.choose && <div className="as-opts">
                {m.a.choose.options.map(o => <button key={o.mid} className="as-opt" onClick={() => ask(m.a.redo, {force:[o.mid], label:'בחרתי: ' + o.label})}><b>{o.label}</b><span>{o.sub}</span></button>)}
                {m.a.choose.more > 0 && <div className="tc-meta">ועוד {m.a.choose.more} דגמים. כתבו עוד חלק מהשם כדי לצמצם.</div>}
                {m.a.choose.all && <button className="as-chip act" onClick={() => ask(m.a.redo, {force:m.a.scope.map(x => x.mid), label:'הצג את כולם'})}>{m.a.choose.all.label}</button>}
              </div>}
              {m.a.rows.map((r, k) => <Row key={k} r={r}/>)}
              {m.a.more > 0 && <div className="tc-meta">ועוד {m.a.more} תוצאות. {m.a.model ? '' : 'אפשר לצמצם בשם דגם.'}</div>}
              {(m.a.actions || []).length > 0 && <div className="as-chips">{m.a.actions.map((x, k) => <button key={k} className="as-chip act" onClick={() => go(x)}>{x.label}</button>)}</div>}
              {(m.a.chips || []).length > 0 && <div className="as-chips">{m.a.chips.map(c => <button key={c} className="as-chip" onClick={() => ask(c)}>{c}</button>)}</div>}
            </div>)}
      </div>
      {pageModel && <div className="tc-meta" style={{marginTop:6}}>{useP ? 'מחפש קודם בדגם ' + pageModel.name + '. ' : 'מחפש בכל הקטלוג. '}<button className="as-chip" onClick={() => setUseP(v => !v)}>{useP ? 'חפש בכל הקטלוג' : 'חפש קודם בדגם ' + pageModel.name}</button></div>}
      <div className="as-input">
        <input value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') ask(text); }} placeholder="שאלו: למשל, מה המק&quot;ט של מנוע מאוורר ב-GMV-160?" aria-label="שאלה לעוזר הקטלוג" autoFocus/>
        <button className="btn btn-primary" onClick={() => ask(text)} disabled={!text.trim()}>שלח</button>
      </div>
      <div style={{display:'flex', gap:10, alignItems:'flex-start', marginTop:8}}>
        <div className="tc-meta" style={{lineHeight:1.6, flex:1}}>העוזר עונה רק על סמך הקטלוג ואינו ממציא מידע. לפני הזמנה תמיד כדאי לוודא את המק"ט מול הדגם והשרטוט.</div>
        <button className="btn btn-secondary btn-sm" onClick={onClose}>סגור</button>
      </div>
    </Modal>
  );
}

// ═════ ניהול העוזר (מנהל): כינויי מילים, בדיקת שאלות, שאלות שלא נענו ═════
function AssistantAdminModal({data, onSave, onClose}){
  const toList = g => (Array.isArray(g) ? g : String(g == null ? '' : g).split(/[,،;\n|]+/)).map(x => x.trim()).filter(Boolean);
  const [groups, setGroups] = useState(() => (data.assistantSyn || []).map(g => toList(g).join(', ')));
  const [draft, setDraft] = useState('');
  const [tq, setTq] = useState('');
  const [misses, setMisses] = useState(null);
  useEffect(() => { fbMissList().then(setMisses).catch(() => setMisses([])); }, []);
  const clean = gs => gs.map(toList).filter(x => x.length >= 2).map(x => x.join(', '));
  const withDraft = () => { const d = toList(draft); return d.length >= 2 ? [...groups, d.join(', ')] : groups; };
  const test = useMemo(() => { if (!tq.trim()) return null; try { return asAnswer(tq, asBuildIndex({...data, assistantSyn:clean(groups)}, true), {}); } catch(e) { return null; } }, [tq, groups, data]);
  const addDraft = () => { const d = toList(draft); if (d.length < 2) { alert('כתבו לפחות שתי מילים מופרדות בפסיק, למשל: קומפרסור, מדחס'); return; } setGroups(g => [...g, d.join(', ')]); setDraft(''); };
  const inp = {padding:'9px 12px', borderRadius:12, border:'1px solid var(--border2)', background:'var(--card)', color:'var(--text)', fontFamily:'inherit', fontSize:14};
  return (
    <Modal wide onClose={onClose} title="🧠 ניהול העוזר">
      <p className="tc-meta" style={{marginBottom:12, lineHeight:1.65}}>
        הוסיפו כינויים: מילים שהעוזר יתייחס אליהן כאותו דבר, כשטכנאים אומרים משהו אחר ממה שכתוב בקטלוג (למשל "קומפרסור, מדחס, compressor"). השינוי פועל מיד אחרי שמירה. כינוי לדגם מוסיפים בשדה "כינויים" של הדגם.
      </p>
      <div style={{fontWeight:800, marginBottom:6}}>הכינויים שלכם</div>
      {groups.length === 0 && <div className="tc-meta" style={{marginBottom:8}}>עדיין לא הוגדרו כינויים.</div>}
      <div style={{display:'flex', flexDirection:'column', gap:6, marginBottom:10}}>
        {groups.map((g, i) => (
          <div key={i} style={{display:'flex', gap:8}}>
            <input style={{...inp, flex:1, minWidth:0}} value={g} onChange={e => setGroups(gs => gs.map((x, k) => k === i ? e.target.value : x))} aria-label={'קבוצת כינויים ' + (i + 1)}/>
            <button className="btn btn-secondary btn-sm" onClick={() => setGroups(gs => gs.filter((_, k) => k !== i))}>הסר</button>
          </div>
        ))}
      </div>
      <div style={{display:'flex', gap:8, marginBottom:14}}>
        <input style={{...inp, flex:1, minWidth:0}} value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addDraft(); }} placeholder="מילים מופרדות בפסיק: קומפרסור, מדחס, compressor" aria-label="כינויים חדשים"/>
        <button className="btn btn-primary btn-sm" onClick={addDraft}>הוסף</button>
      </div>
      <div style={{fontWeight:800, marginBottom:6}}>בדיקת שאלה (לפני שמירה)</div>
      <input style={{...inp, width:'100%', marginBottom:6}} value={tq} onChange={e => setTq(e.target.value)} placeholder="נסו שאלה, למשל: מה המק&quot;ט של הקומפרסור?" aria-label="בדיקת שאלה"/>
      {test && <div className="as-b" style={{marginBottom:12}}><div>{test.text}</div>{(test.rows || []).slice(0, 3).map((r, i) => <div key={i} className="tc-meta">{r.nameHe || r.nameEn} · {r.tadPn || r.mfgPn} · {r.model}</div>)}</div>}
      <div style={{fontWeight:800, margin:'6px 0'}}>שאלות של צופים שלא נענו</div>
      {misses === null ? <div className="tc-meta">טוען…</div> : misses.length === 0 ? <div className="tc-meta" style={{marginBottom:10}}>אין שאלות שלא נענו.</div> :
        <div style={{display:'flex', flexDirection:'column', gap:6, marginBottom:12, maxHeight:'22vh', overflowY:'auto'}}>
          {misses.slice(0, 20).map(m => (
            <div key={m.id} style={{display:'flex', gap:8, alignItems:'center', padding:'7px 10px', borderRadius:12, border:'1px solid var(--border)', background:'var(--card2)'}}>
              <span className="badge" style={{background:'var(--orange-bg)', color:'var(--orange)'}}>{m.n || 1}</span>
              <span style={{flex:1, minWidth:0, direction:'auto', overflowWrap:'anywhere'}}>{m.q}</span>
              <button className="btn btn-secondary btn-sm" onClick={() => setDraft(m.q + ', ')}>הוסף כינוי</button>
            </div>
          ))}
        </div>}
      <details style={{marginBottom:14}}><summary className="tc-meta" style={{cursor:'pointer'}}>כינויים מובנים ({AS_SYN.length} קבוצות)</summary>
        <div className="tc-meta" style={{lineHeight:1.8, marginTop:6}}>{AS_SYN.map(g => g.join(' = ')).join(' · ')}</div></details>
      <div style={{display:'flex', justifyContent:'space-between', gap:10}}>
        <button className="btn btn-secondary" onClick={onClose}>ביטול</button>
        <button className="btn btn-primary" onClick={() => { onSave(clean(withDraft())); }}>שמור</button>
      </div>
    </Modal>
  );
}
