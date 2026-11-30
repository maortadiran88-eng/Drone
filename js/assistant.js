// ══════════ עוזר הקטלוג ══════════
// עונה על שאלות בעברית ובאנגלית ("מה המק"ט של מנוע מאוורר ב-GMV-160?", "באיזה דגמים יש את A100?" ...)
// אך ורק מתוך נתוני הקטלוג שכבר נטענו בדפדפן: בלי שירות חיצוני, בלי מכסה ובלי עלות, ובלי להמציא מידע.
// זה לא מודל שפה: הוא מזהה כוונה (מק"ט / דגם / חלק / רשימה / הופסק / שרטוטים), מתאים מילים (כולל קידומות עבריות, כינויים ושגיאות כתיב קטנות) ומציג את שורות הקטלוג עצמן.

const AS_PREF = 'הובלמשכ';
const AS_STOP = new Set(('מה איזה איזו אילו איך האם יש לי לך של את עם על אני רוצה צריך צריכה בבקשה תן תני תראה תראי הראה הראי מצא מצאי חפש חפשי לגבי זה זו הוא היא אם או גם כל כמה איפה מי שלו שלה בדגם לדגם הדגם דגם חלק חלקים מקט מספר קטלוגי קטלוג מהו מהי קיים קיימים נמצא נמצאים באיזה באיזו שם באנגלית בעברית ומה ואיזה האם אפשר תוכל תוכלי לי עבור בשביל כזה כזו אלו אלה הזה הזו זהו וגם אבל רק עוד ממש בערך the a an of in for is are what which how many do you have find show me part parts number model models pn sku').split(' '));
const AS_KEY = {discontinued:/הופסק|הופסקו|לא מיוצר|לא מיוצרים|discontinued|obsolete/, drawings:/שרטוט|שרטוטים|תרשים|פיצוץ|drawing|diagram/, models:/דגמים|models/, brands:/מותגים|brands/, count:/כמה|how many/, help:/מה אתה (יודע|יכול)|עזרה|דוגמאות|איך (זה )?עובד|help/, back:/שלו|שלה|שלהם|שלהן|באותו|באותם|בו\b|בה\b|שם\b|its\b/};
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
const asSynMap = (() => { const m = new Map(); AS_SYN.forEach(g => { const st = g.map(x => asStem(asNorm(x))); st.forEach(x => m.set(x, st)); }); return m; })();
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
// חלופות של מילת שאלה: בלי קידומת עברית (ה/ו/ב/ל/מ/ש/כ), כולל כינויים נרדפים
function asAlts(tok){
  const base = new Set([asStem(tok)]);
  if (/^[א-ת]/.test(tok) && tok.length >= 4 && AS_PREF.includes(tok[0])) { base.add(asStem(tok.slice(1))); if (tok.length >= 5 && AS_PREF.includes(tok[1])) base.add(asStem(tok.slice(2))); }
  const out = new Set(); base.forEach(b => { out.add(b); (asSynMap.get(b) || []).forEach(x => out.add(x)); });
  return [...out];
}

function asBuildIndex(data, seeHidden){
  const models = [], parts = [];
  syncAllModels(data).forEach(({b, c, sc, m}) => {
    if (!seeHidden && (b.hidden || m.hidden)) return;
    const mi = {bid:b.id, cid:c.id, mid:m.id, brand:b.name || '', cat:c.name || '', sub:sc ? sc.name : '', name:m.name || '', cmp:asCmp(m.name), images:(m.images || []).length, total:0, disc:0};
    (m.parts || []).forEach(p => {
      if (!seeHidden && p.hidden) return;
      const v = p.values || {};
      const rec = {bid:b.id, cid:c.id, mid:m.id, pid:p.id, brand:mi.brand, cat:mi.cat, sub:mi.sub, model:mi.name, nameHe:String(v.nameHe || ''), nameEn:String(v.nameEn || ''), tadPn:String(v.tadPn || '').trim(), mfgPn:String(v.mfgPn || '').trim(), disc:!!p.discontinued};
      rec.words = new Set(asTokens(rec.nameHe + ' ' + rec.nameEn + ' ' + (p.tags || '') + ' ' + (m.synonyms || []).join(' ')));
      rec.words2 = new Set(asTokens(Object.keys(v).filter(k => !['nameHe', 'nameEn', 'tadPn', 'mfgPn'].includes(k)).map(k => v[k]).join(' ')));
      rec.pn = [asCmp(rec.tadPn), asCmp(rec.mfgPn)].filter(Boolean);
      mi.total++; if (rec.disc) mi.disc++;
      parts.push(rec);
    });
    models.push(mi);
  });
  const brands = []; models.forEach(m => { let b = brands.find(x => x.id === m.bid); if (!b) brands.push(b = {id:m.bid, name:m.brand, cmp:asCmp(m.brand), models:0}); b.models++; });
  return {models, parts, brands};
}

function asExamples(ix){
  const ex = []; const m = ix.models.find(x => x.total > 0), p = m && ix.parts.find(x => x.mid === m.mid && x.nameHe && x.tadPn);
  if (m && p) { ex.push('מה המק"ט של ' + p.nameHe + ' בדגם ' + m.name + '?'); ex.push('באיזה דגמים יש את המק"ט ' + p.tadPn + '?'); }
  if (m) { ex.push('אילו חלקים הופסקו ב-' + m.name + '?'); ex.push('שרטוטים של ' + m.name); }
  if (ix.brands[0]) ex.push('אילו דגמים יש ב-' + ix.brands[0].name + '?');
  ex.push('כמה דגמים וחלקים יש בקטלוג?');
  return ex.slice(0, 5);
}

const asRow = r => ({models:r.models, bid:r.bid, cid:r.cid, mid:r.mid, pid:r.pid, brand:r.brand, cat:r.cat, sub:r.sub, model:r.model, nameHe:r.nameHe, nameEn:r.nameEn, tadPn:r.tadPn, mfgPn:r.mfgPn, disc:r.disc});
const asPick = (arr, n) => ({rows: arr.slice(0, n), more: Math.max(0, arr.length - n)});
// כמה דגמים (סיומות שונות): חלק זהה (שם + מק"טים) מוצג פעם אחת עם רשימת הדגמים; הבדלים בין דגמים נראים כשורות נפרדות
function asGroup(rows){
  const g = new Map();
  rows.forEach(r => { const k = [r.nameHe, r.nameEn, r.tadPn, r.mfgPn, r.disc].join('|'); if (!g.has(k)) g.set(k, {...r, models:[r.model], first:r}); else if (!g.get(k).models.includes(r.model)) g.get(k).models.push(r.model); });
  return [...g.values()];
}

// ═════ המנוע: שאלה ← תשובה מובנית ═════
function asAnswer(question, ix, ctx){
  const out = {};
  const res = asAnswerCore(question, ix, ctx || {}, out);
  const fn = out.famNote;
  if (fn && fn.others && fn.others.length && res.found && !res.help) res.text += ' (יש גם ' + fn.others.length + ' ' + (fn.others.length === 1 ? 'דגם נוסף' : 'דגמים נוספים') + ' שמתחילים ב-' + fn.key + ': ' + fn.others.slice(0, 6).map(m => m.name).join(', ') + (fn.others.length > 6 ? ' ועוד' : '') + '. לצמצום כתבו את שם הדגם המלא.)';
  if (fn && fn.family && res.found && !res.help && (res.model === null || res.model === undefined) && res.scope && res.scope.length > 1) res.text += ' לצמצום כתבו את שם הדגם המלא.';
  return res;
}

function asAnswerCore(question, ix, ctx, out){
  const q = asNorm(question), raw = q.split(' ').filter(Boolean);
  const none = (text, extra) => ({found:false, text, rows:[], more:0, actions:[], chips:asExamples(ix).slice(0, 3), ...extra});
  if (!q) return none('כתבו שאלה, למשל: ' + (asExamples(ix)[0] || 'מה המק"ט של מנוע מאוורר?'));
  if (AS_KEY.help.test(q) && raw.length <= 6) return {found:true, help:true, text:'אני עונה על שאלות מתוך הקטלוג: מק"טים, דגמים, חלקים, חלקים שהופסקו, שרטוטים ורשימות. אני לא ממציא מידע, וליד כל תשובה מוצגת שורת הקטלוג עצמה. דוגמאות:', rows:[], more:0, actions:[], chips:asExamples(ix)};

  // זיהוי מותג, דגם ומק"ט בתוך השאלה
  const toks = raw.map(t => t.replace(/^[א-ת]+-?(?=[a-z0-9])/, ''));                   // "בGMV-160" / "ב-GMV-160" ← "GMV-160"
  const cands = new Map(); const addC = (c, idx) => { if (c && !cands.has(c)) cands.set(c, idx); };
  toks.forEach((t, i) => { addC(asCmp(t), [i]); if (toks[i+1]) addC(asCmp(t + toks[i+1]), [i, i+1]); if (toks[i+2]) addC(asCmp(t + toks[i+1] + toks[i+2]), [i, i+1, i+2]); });
  const used = new Set();
  let models = ix.models.filter(m => m.cmp.length >= 3 && cands.has(m.cmp));
  // משפחת דגמים: "GMV-160" כשיש GMV-160WL, GMV-160WM... (אותו דגם בסיומות שונות)
  let famNote = null;
  const famKeys = [...cands.keys()].filter(c => /\d/.test(c) && c.length >= 4);
  if (famKeys.length) {
    const fam = ix.models.filter(m => famKeys.some(c => m.cmp.startsWith(c) && m.cmp !== c));
    if (models.length) { const others = fam.filter(m => !models.includes(m)); if (others.length) famNote = {others, key:models[0].name}; }
    else if (fam.length) { const k = famKeys.find(c => fam.some(m => m.cmp.startsWith(c))); const first = fam[0].name; models = fam; famNote = {family:true, key:first.slice(0, Math.max(first.length - (first.length - (first.toLowerCase().replace(/[\s\-\/\._]/g, '').indexOf(k) + k.length)), 0)) || k.toUpperCase()}; famNote.key = (toks.find((t, i) => (cands.get(k) || []).includes(i)) || k).toUpperCase(); }
  }
  if (famNote) out.famNote = famNote;
  models.forEach(m => { const idxs = cands.get(m.cmp); if (idxs) idxs.forEach(i => used.add(i)); });
  if (famNote && famNote.family) famKeys.forEach(c => { if (models.some(m => m.cmp.startsWith(c))) (cands.get(c) || []).forEach(i => used.add(i)); });
  const brand = ix.brands.find(b => b.cmp.length >= 3 && cands.has(b.cmp));
  if (brand) toks.forEach((t, i) => { if (asCmp(t) === brand.cmp) used.add(i); });
  // מק"ט: אסימון עם ספרה (לא שם דגם)
  const pnToks = []; toks.forEach((t, i) => { if (used.has(i)) return; if (/^[a-z0-9][a-z0-9\-\/\._]{2,}$/.test(t) && /\d/.test(t)) pnToks.push({i, c:asCmp(t), t}); });
  let pnHits = [];
  pnToks.forEach(p => { const ex = ix.parts.filter(r => r.pn.includes(p.c)); const part = ex.length ? ex : (p.c.length >= 5 ? ix.parts.filter(r => r.pn.some(x => x.includes(p.c))) : []); if (part.length) { pnHits = pnHits.concat(part); used.add(p.i); p.hit = true; } });
  // כשאין התאמת מק"ט מדויקת, מספר קצר (למשל "160") יכול להיות חלק משם דגם
  if (!models.length && !pnHits.length) { const num = toks.find(t => /^\d{3,}$/.test(t)); if (num) { const mm = ix.models.filter(m => m.cmp.includes(asCmp(num))); if (mm.length && mm.length <= 5) { models = mm; } } }
  const catHit = ix.models.map(m => m.cat).filter((c, i, a) => c && a.indexOf(c) === i).find(c => asCmp(q).includes(asCmp(c)) && asCmp(c).length >= 4);

  const followScope = ctx.scope && ctx.scope.length ? ctx.scope : (ctx.model ? [ctx.model] : []);
  const follow = !models.length && !pnHits.length && followScope.length && (AS_KEY.back.test(q) || raw.length <= 5) ? followScope : null;
  const scopeModels = models.length ? models : (follow || []);
  const inScope = r => (!scopeModels.length || scopeModels.some(m => m.mid === r.mid)) && (!brand || r.bid === brand.id) && (!catHit || r.cat === catHit);
  const label = scopeModels.length === 1 ? 'בדגם ' + scopeModels[0].name : scopeModels.length > 1 ? 'ב-' + scopeModels.length + ' דגמים' + (famNote && famNote.key ? ' שמתחילים ב-' + famNote.key : '') : brand ? 'ב-' + brand.name : '';
  const mk = (found, text, rs, extra) => { if (scopeModels.length > 1) rs = asGroup(rs); const pk = asPick(rs, 8); return {found, text, rows:pk.rows.map(asRow), more:pk.more, actions:[], chips:[], model: scopeModels.length === 1 ? scopeModels[0] : (scopeModels.length > 1 ? null : (ctx.model || null)), scope: scopeModels, ...extra}; };

  // רשימות וספירות
  if (AS_KEY.brands.test(q) && !brand) return {found:true, text:'המותגים בקטלוג: ' + ix.brands.map(b => b.name + ' (' + b.models + ' דגמים)').join(', ') + '.', rows:[], more:0, actions:[], chips:[]};
  if (AS_KEY.count.test(q) && /דגמים|חלקים|מותגים|שרטוטים|models|parts/.test(q) && !models.length) {
    const ms = ix.models.filter(m => (!brand || m.bid === brand.id) && (!catHit || m.cat === catHit));
    const total = ms.reduce((a, m) => a + m.total, 0), imgs = ms.reduce((a, m) => a + m.images, 0);
    return {found:true, text:(brand ? 'ב-' + brand.name : 'בקטלוג') + (catHit ? ' (' + catHit + ')' : '') + ': ' + ms.length + ' דגמים, ' + total.toLocaleString() + ' חלקים ו-' + imgs + ' שרטוטים.', rows:[], more:0, actions:[], chips:[]};
  }
  if (pnHits.length) {
    const hits = pnHits.filter((r, i, a) => a.findIndex(x => x.pid === r.pid && x.mid === r.mid) === i).filter(r => !brand || r.bid === brand.id);
    const mset = new Set(hits.map(r => r.mid));
    return mk(hits.length > 0, 'המק"ט ' + pnToks.filter(p => p.hit).map(p => p.t.toUpperCase()).join(', ') + ' נמצא ב-' + mset.size + ' ' + (mset.size === 1 ? 'דגם' : 'דגמים') + ':', hits);
  }
  if (AS_KEY.discontinued.test(q)) {
    const rs = ix.parts.filter(r => r.disc && inScope(r));
    return mk(rs.length > 0, rs.length ? 'חלקים שסומנו "הופסק" ' + (label || 'בקטלוג') + ': ' + rs.length + (rs.length > 8 ? ' (מוצגים הראשונים)' : '') + '.' : 'לא נמצאו חלקים שסומנו "הופסק" ' + (label || 'בקטלוג') + '.', rs);
  }
  if (AS_KEY.drawings.test(q) && scopeModels.length) {
    return {found:true, text:scopeModels.map(m => 'לדגם ' + m.name + ' (' + m.brand + ') יש ' + (m.images || 'אין') + (m.images ? ' שרטוטים' : ' שרטוטים מצורפים') + '.').join(' '), rows:[], more:0, chips:[],
      actions:scopeModels.slice(0, 3).map(m => ({label:'פתח את ' + m.name, nav:[m.bid, m.cid, m.mid, '']})), model:scopeModels.length === 1 ? scopeModels[0] : null};
  }
  if ((AS_KEY.models.test(q) || /אילו דגם|איזה דגם/.test(q)) && !scopeModels.length) {
    const ms = ix.models.filter(m => (!brand || m.bid === brand.id) && (!catHit || m.cat === catHit));
    if (ms.length) return {found:true, text:'הדגמים ' + (brand ? 'ב-' + brand.name : 'בקטלוג') + (catHit ? ' (' + catHit + ')' : '') + ' (' + ms.length + '): ' + ms.slice(0, 40).map(m => m.name).join(', ') + (ms.length > 40 ? ' ועוד ' + (ms.length - 40) : '') + '.', rows:[], more:0, chips:[],
      actions:ms.slice(0, 4).map(m => ({label:m.name, nav:[m.bid, m.cid, m.mid, '']}))};
  }

  // חיפוש חלק לפי שם (בתוך דגם / מותג / בכל הקטלוג)
  const qt = []; toks.forEach((t, i) => { if (used.has(i)) return; const w = asStem(t); const t2 = /^[א-ת]/.test(t) && AS_PREF.includes(t[0]) ? t.slice(1) : t; if (w.length < 2 || AS_STOP.has(t) || AS_STOP.has(w) || AS_STOP.has(t2)) return; if (Object.values(AS_KEY).some(r => r.test(t))) return; if (/^\d+$/.test(t)) return; if (catHit && asCmp(catHit).includes(asCmp(t))) return; qt.push(asAlts(t)); });
  if (qt.length) {
    const need = qt.length <= 2 ? qt.length : qt.length - 1;
    const run = okFn => {
      const scored = [];
      ix.parts.forEach(r => {
        if (!okFn(r)) return;
        let hit = 0, sc = 0;
        qt.forEach(alts => { let best = 0; alts.forEach(a => { r.words.forEach(w => { if (asWordMatch(a, w)) best = Math.max(best, a === w ? 4 : 3); }); if (!best) r.words2.forEach(w => { if (asWordMatch(a, w)) best = Math.max(best, 1); }); }); if (best) { hit++; sc += best; } });
        if (hit >= need) scored.push({r, sc: sc + (r.disc ? -0.5 : 0)});
      });
      scored.sort((a, b) => b.sc - a.sc || (a.r.model > b.r.model ? 1 : -1));
      return scored.map(x => x.r);
    };
    let rs = run(inScope);
    // הדגם המדויק לא כולל את החלק, אבל דגמים באותה משפחה (סיומות אחרות) כן
    if (!rs.length && famNote && famNote.others && famNote.others.length && models.length) {
      const fam = [...models, ...famNote.others];
      rs = run(r => fam.some(m => m.mid === r.mid) && (!brand || r.bid === brand.id));
      if (rs.length) { scopeModels.length = 0; fam.forEach(m => scopeModels.push(m)); famNote.family = true; famNote.key = famNote.key || models[0].name; return mk(true, 'ב-' + models[0].name + ' עצמו אין חלק כזה, אבל נמצאו ' + rs.length + ' ' + (rs.length === 1 ? 'חלק' : 'חלקים') + ' בדגמים באותה משפחה (ב-' + famNote.key + '):', rs); }
    }
    if (rs.length) return mk(true, 'מצאתי ' + rs.length + ' ' + (rs.length === 1 ? 'חלק שמתאים' : 'חלקים שמתאימים') + ' ' + (label ? label + ' ' : '') + 'לשאלה' + (rs.length > 8 ? ' (מוצגים הראשונים)' : '') + ':', rs);
    return none('לא מצאתי חלק שמתאים' + (label ? ' ' + label : '') + '. אפשר לנסות שם אחר, שם באנגלית, או את המק"ט.', {model:scopeModels.length === 1 ? scopeModels[0] : null, actions:[{label:'חפש בכל הקטלוג', search:question}]});
  }
  if (scopeModels.length) {   // שם דגם בלבד: סיכום
    const many = scopeModels.length > 1;
    const text = many
      ? 'נמצאו ' + scopeModels.length + ' דגמים' + (famNote && famNote.key ? ' שמתחילים ב-' + famNote.key : '') + ': ' + scopeModels.slice(0, 12).map(m => m.name + ' (' + m.total + ' חלקים' + (m.images ? ', ' + m.images + ' שרטוטים' : '') + ')').join(', ') + (scopeModels.length > 12 ? ' ועוד ' + (scopeModels.length - 12) : '') + '.'
      : scopeModels.map(m => 'הדגם ' + m.name + ' (' + m.brand + ' › ' + m.cat + (m.sub ? ' › ' + m.sub : '') + '): ' + m.total + ' חלקים' + (m.disc ? ', מתוכם ' + m.disc + ' הופסקו' : '') + ', ' + (m.images ? m.images + ' שרטוטים' : 'בלי שרטוטים') + '.').join(' ');
    return {found:true, text, rows:[], more:0, model:many ? null : scopeModels[0], scope:scopeModels,
      actions:scopeModels.slice(0, 8).map(m => ({label:'פתח את ' + m.name, nav:[m.bid, m.cid, m.mid, '']})),
      chips:many ? ['מה המק"ט של מנוע ב-' + scopeModels[0].name + '?'].slice(0, 0) : ['אילו חלקים הופסקו ב-' + scopeModels[0].name + '?', 'שרטוטים של ' + scopeModels[0].name]};
  }
  return none('לא הבנתי את השאלה, או שאין לה תשובה בקטלוג. אפשר לשאול על שם חלק, מק"ט או שם דגם.', {actions:[{label:'חפש בקטלוג', search:question}]});
}

// ═════ הממשק ═════
let AS_HIST = [];     // השיחה נשמרת עד רענון הדף
function AssistantPanel({data, canSeeHidden, role, init, onOpen, onSearch, onClose}){
  const ix = useMemo(() => asBuildIndex(data, canSeeHidden), [data, canSeeHidden]);
  const [msgs, setMsgs] = useState(AS_HIST);
  const [text, setText] = useState('');
  const ctx = useRef({model:null});
  const box = useRef(null);
  const ask = qs => {
    const qq = String(qs || '').trim(); if (!qq) return;
    const a = asAnswer(qq, ix, ctx.current);
    if (a.model) ctx.current.model = a.model;
    if (a.scope && a.scope.length) ctx.current.scope = a.scope;
    if (!a.found && role === 'viewer') { try { fbTrackMiss(qq); } catch(e) {} }
    setMsgs(m => { const n = [...m, {u:qq}, {a}].slice(-40); AS_HIST = n; return n; });
    setText('');
  };
  useEffect(() => { if (init) ask(init); }, []);
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [msgs]);
  const copy = pn => { try { navigator.clipboard.writeText(pn).then(() => window.toast && window.toast('✅ המק"ט הועתק')); } catch(e) {} };
  const go = act => { if (act.nav) onOpen(...act.nav); else if (act.search) onSearch(act.search); };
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
        {first && <div className="as-b"><div>שלום! אפשר לשאול אותי על חלקים, מק"טים ודגמים, בעברית או באנגלית. אני עונה רק מתוך הקטלוג, ואם אין תשובה אגיד שלא מצאתי.</div>
          <div className="as-chips">{asExamples(ix).map(c => <button key={c} className="as-chip" onClick={() => ask(c)}>{c}</button>)}</div></div>}
        {msgs.map((m, i) => m.u !== undefined
          ? <div key={i} className="as-u">{m.u}</div>
          : <div key={i} className="as-b">
              <div>{m.a.text}</div>
              {m.a.rows.map((r, k) => <Row key={k} r={r}/>)}
              {m.a.more > 0 && <div className="tc-meta">ועוד {m.a.more} תוצאות. {m.a.model ? '' : 'אפשר לצמצם בשם דגם.'}</div>}
              {(m.a.actions || []).length > 0 && <div className="as-chips">{m.a.actions.map((x, k) => <button key={k} className="as-chip act" onClick={() => go(x)}>{x.label}</button>)}</div>}
              {(m.a.chips || []).length > 0 && <div className="as-chips">{m.a.chips.map(c => <button key={c} className="as-chip" onClick={() => ask(c)}>{c}</button>)}</div>}
            </div>)}
      </div>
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
