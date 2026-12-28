async function compressImg(file) {
  return new Promise(res => {
    const r = new FileReader();
    r.onload = e => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        let w=img.width,h=img.height,M=1200;
        if(w>M||h>M){const ratio=Math.min(M/w,M/h);w=Math.round(w*ratio);h=Math.round(h*ratio);}
        c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);
        res(c.toDataURL('image/jpeg',.72));
      };
      img.src=e.target.result;
    };
    r.readAsDataURL(file);
  });
}

const updBrands=(brands,bid,cid,mid,fn)=>brands.map(b=>b.id!==bid?b:{...b,categories:b.categories.map(c=>{
  if(c.id!==cid)return c;
  const cc={...c,models:c.models.map(m=>m.id!==mid?m:fn(m))};
  // models that live inside a sub-category used to be skipped here — so edits to them never reached the state
  if(c.subCategories)cc.subCategories=c.subCategories.map(sc=>({...sc,models:(sc.models||[]).map(m=>m.id!==mid?m:fn(m))}));
  return cc;
})});


// Copy parts into a model. Columns are matched by id, then by name; columns the target lacks are added so no value is lost.
// With skipDup, parts whose מק"ט תדיראן (or Hebrew name when there is no מק"ט) already exist in the target are skipped.
function copyPartsInto(m, parts, srcCols, skipDup, newId){
  const cols=[...m.columns], map={};
  srcCols.forEach(sc=>{
    let t=cols.find(c=>c.id===sc.id)||cols.find(c=>c.name===sc.name);
    if(!t){t={...sc};cols.push(t);}
    map[sc.id]=t.id;
  });
  const tadCol=cols.find(c=>c.id==='tadPn')||cols.find(c=>(c.name||'').includes('תדיראן'));
  const heCol=cols.find(c=>c.id==='nameHe');
  const keyOf=p=>{const t=tadCol?(p.values[tadCol.id]||'').trim():'';return t?'t:'+t.toLowerCase():(heCol?'h:'+(p.values[heCol.id]||'').trim().toLowerCase():'');};
  const have=new Set(m.parts.map(keyOf).filter(Boolean));
  const add=[];let skipped=0;
  parts.forEach(p=>{
    const values=Object.fromEntries(Object.entries(p.values||{}).map(([k,v])=>[map[k]||k,v]));
    const np={...JSON.parse(JSON.stringify(p)),id:newId(),values};
    const k=keyOf(np);
    if(skipDup&&k&&have.has(k)){skipped++;return;}
    if(k)have.add(k);
    add.push(np);
  });
  return {model:{...m,columns:cols,parts:[...m.parts,...add]},n:add.length,skipped};
}

// ══════════ SMART SEARCH — חיפוש בשפת שטח ══════════
// פיצול למילים (כל מילה יכולה להיות בדגם/בחלק/במק"ט), נרמול מקפים/רווחים/
// לוכסנים/נקודות/גרשיים, מילון נרדפות מהשטח, דירוג, ותוצאות קרובות במקום מסך ריק.
const FIELD_SYNONYMS = {
  'דרייבר':['כרטיס מדחס','driver','compressor board','inverter board','ipdu'],
  'פיקוד':['כרטיס','board','pcb'],
  'כרטיס':['כרטיס','board','pcb','card'],
  'מצוף':['liquid level switch','float switch','מצוף'],
  'משאבה':['water pump','drain pump','משאבת'],
  'משאבת':['water pump','drain pump','משאבה'],
  'מים':['water'],
  'מאייד':['מאדה','indoor','evaporator'],
  'מאדה':['מאייד','indoor','evaporator'],
  'מעבה':['יחידה חיצונית','outdoor','condenser'],
  'רגש':['חיישן','sensor'],
  'חיישן':['רגש','sensor'],
  'מנוע':['motor'],
  'מאוורר':['fan'],
  'שסתום':['valve'],
  'מדחס':['compressor'],
  'שלט':['remote controller','בקר'],
  'בקר':['controller','שלט'],
  'טושיבה':['toshiba'],
  'גרי':['gree'],
  'תדיראן':['tadiran'],
  'פריים':['prime'],
};
// "פיקוד קירי" = הבקר על הקיר בלבד — לא כרטיס בתוך היחידה ולא שלט אלחוטי.
const WALL_TERMS = ['בקר קירי','פיקוד קירי','שלט קירי','wired controller','remote controller','טרמוסטט','thermostat'];

function normalizeCompact(s){
  return String(s==null?'':s).toLowerCase().replace(/[^a-z0-9\u0590-\u05FF]/g,'');
}
function fuzzyMatch(q,text){
  const nq=normalizeCompact(q), nt=normalizeCompact(text);
  if(!nq) return false;
  return nt.includes(nq);
}
function editDist1(a,b){
  // true אם המרחק בין a ל-b הוא בדיוק 1 (החלפה/הוספה/מחיקה אחת)
  if(a===b) return false;
  const la=a.length, lb=b.length;
  if(Math.abs(la-lb)>1) return false;
  let i=0,j=0,diff=0;
  while(i<la&&j<lb){
    if(a[i]===b[j]){i++;j++;continue;}
    if(++diff>1) return false;
    if(la>lb) i++; else if(lb>la) j++; else {i++;j++;}
  }
  if(i<la||j<lb) diff++;
  return diff===1;
}
// מפרק שאילתה למילים + כוונה (דרייבר / כרטיס / בקר קירי)
function parseQuery(q){
  const words=String(q||'').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const wall = words.includes('קירי') && words.some(w=>w==='פיקוד'||w==='בקר'||w==='שלט');
  const driver = words.some(w=>w==='דרייבר'||w==='driver'||(w.length>=4&&editDist1(w,'דרייבר')));
  const card = !wall && words.some(w=>w==='כרטיס'||w==='פיקוד');
  return {words, wall, driver, card, compact:normalizeCompact(q)};
}
// חלופות למילה אחת: [מילה עצמה, ...נרדפות] מנורמלות
function wordAlts(word,wall){
  if(wall&&(word==='פיקוד'||word==='קירי'||word==='בקר'||word==='שלט'))
    return WALL_TERMS.map(normalizeCompact);
  return [word].concat(FIELD_SYNONYMS[word]||[]).map(normalizeCompact);
}
// בודק מילה מול טקסט מנורמל. מחזיר 2=ישיר, 1=נרדפת, 0.5=שגיאת כתיב, 0=אין
function matchWord(word,wall,text,tokens){
  const alts=wordAlts(word,wall);
  if(alts[0]&&text.includes(alts[0])) return 2;
  for(let i=1;i<alts.length;i++) if(alts[i]&&text.includes(alts[i])) return 1;
  // סבילות לשגיאת כתיב קלה: "דריבר" -> "דרייבר" (דרך מפתחות המילון)
  if(word.length>=4){
    for(const k in FIELD_SYNONYMS){
      if(editDist1(word,k)){
        const ka=wordAlts(k,wall);
        for(const a of ka) if(a&&text.includes(a)) return 0.5;
      }
    }
    // וגם מול מילים בטקסט עצמו (שם חלק עם אות חסרה/מיותרת)
    if(tokens) for(const t of tokens){
      if(Math.abs(t.length-word.length)<=1&&editDist1(word,t)) return 0.5;
    }
  }
  return 0;
}
function boardKind(nameText){
  const t=String(nameText||'').toLowerCase();
  if(/פילטר|מסנן|filter|noise|רעש/.test(t)) return 'filter';
  if(/כרטיס מדחס|compressor board|driver|ipdu|inverter board/.test(t)) return 'compressor';
  if(/כרטיס ראשי|main board|mainboard/.test(t)) return 'main';
  return '';
}
function isWallPart(nameText){
  const t=normalizeCompact(nameText);
  if(t.includes('אלחוטי')||t.includes('wireless')) return false;
  return WALL_TERMS.some(w=>t.includes(normalizeCompact(w)));
}
// מטמון טקסט מנורמל לחלק (עם חתימה, כדי שעריכה תתעדכן)
const _partCache=new WeakMap();
function partInfo(p){
  const vals=Object.values(p.values||{});
  const sig=vals.join('\u0001')+'\u0001'+(p.tags||'');
  const hit=_partCache.get(p);
  if(hit&&hit.sig===sig) return hit;
  const raw=vals.join(' ')+' '+(p.tags||'');
  const nameText=((p.values&&p.values.nameHe)||'')+' '+((p.values&&p.values.nameEn)||'')+' '+(p.tags||'');
  const info={
    sig,
    text:normalizeCompact(raw),
    tokens:raw.toLowerCase().split(/[^a-z0-9\u0590-\u05FF]+/).filter(t=>t.length>=4),
    sku:normalizeCompact(((p.values&&p.values.tadPn)||'')+' '+((p.values&&p.values.mfgPn)||'')),
    skuList:[normalizeCompact(p.values&&p.values.tadPn),normalizeCompact(p.values&&p.values.mfgPn)].filter(Boolean),
    board:boardKind(nameText),
    wall:isWallPart(nameText),
  };
  _partCache.set(p,info);
  return info;
}
// ציון חלק מול שאילתה מפורקת, כשהטקסט כולל גם את הדגם (modelText)
function scorePart(pq,info,modelText,modelTokens){
  if(pq.wall&&!info.wall) return null;
  const text=modelText+info.text;
  let matched=0,score=0,partWords=0,typo=false;
  for(const w of pq.words){
    const m=matchWord(w,pq.wall,text,modelTokens.concat(info.tokens));
    if(m>0){
      matched++;
      score+= m===2?10 : m===1?8 : 5;
      if(m===0.5) typo=true;
      if(matchWord(w,pq.wall,info.text,info.tokens)>0) partWords++;
    }
  }
  if(!matched) return null;
  if(matched===pq.words.length) score+=50;
  if(pq.compact.length>=4&&info.sku.includes(pq.compact)) score+=400;
  if(info.skuList.includes(pq.compact)) score+=1000;
  if(pq.driver){
    if(info.board==='compressor') score+=40;
    else if(info.board==='filter') score-=40;
  } else if(pq.card){
    if(info.board==='main') score+=30;
    else if(info.board==='compressor') score+=25;
    else if(info.board==='filter') score-=40;
  }
  return {matched,score,partWords,typo,exact:matched===pq.words.length&&!typo};
}
function partMatches(q,p,cols){
  const pq=parseQuery(q);
  if(!pq.words.length) return false;
  const info=partInfo(p);
  const s=scorePart(pq,info,'',[]);
  return !!s&&s.matched===pq.words.length;
}
function partSearchScore(q,p){
  const pq=parseQuery(q);
  const s=scorePart(pq,partInfo(p),'',[]);
  return s?s.score:-1;
}
// אינדקס קטלוג: נבנה פעם אחת לכל אובייקט data, לא בכל הקלדה
const _indexCache=new WeakMap();
function catalogIndex(data){
  let idx=_indexCache.get(data);
  if(idx) return idx;
  idx=[];
  (data.brands||[]).forEach(b=>{
    (b.categories||[]).forEach(c=>{
      const groups=[{cat:c,sub:null,models:c.models||[]}].concat(
        (c.subCategories||[]).map(sc=>({cat:c,sub:sc,models:sc.models||[]})));
      groups.forEach(g=>{
        g.models.forEach(m=>{
          const modelRaw=[b.name,c.name,g.sub?g.sub.name:'',m.name].concat(m.synonyms||[]).join(' ');
          idx.push({b,c,m,
            modelText:normalizeCompact(modelRaw),
            modelTokens:modelRaw.toLowerCase().split(/[^a-z0-9\u0590-\u05FF]+/).filter(t=>t.length>=4),
            modelCompact:normalizeCompact(m.name),
          });
        });
      });
    });
  });
  _indexCache.set(data,idx);
  return idx;
}
// חיפוש גלובלי: מחזיר [{b,c,m,ph,ms,score,exact}] ממוין לפי דירוג.
// התאמות מלאות קודם; אם אין אף מלאה — תוצאות קרובות (exact=false) במקום ריק.
function smartSearchCatalog(data,query,canSeeHidden){
  const pq=parseQuery(query);
  if(!data||!pq.words.length) return [];
  const n=pq.words.length, needClose=Math.ceil(n/2);
  const exactRes=[], closeRes=[];
  for(const e of catalogIndex(data)){
    if(!canSeeHidden&&(e.b.hidden||e.m.hidden)) continue;
    // התאמת דגם בלבד (כל המילים בשם דגם/כינוי/מותג/קטגוריה)
    let modelMatched=0,modelTypo=false;
    for(const w of pq.words){
      const mm=matchWord(w,pq.wall,e.modelText,e.modelTokens);
      if(mm>0){modelMatched++; if(mm===0.5) modelTypo=true;}
    }
    const scored=[];
    for(const p of (e.m.parts||[])){
      const s=scorePart(pq,partInfo(p),e.modelText,e.modelTokens);
      if(s&&s.partWords>0) scored.push({p,s});
    }
    scored.sort((a,b)=>b.s.score-a.s.score);
    const best=scored[0]?scored[0].s:null;
    const modelExact=modelMatched===n&&!modelTypo&&!pq.wall;
    const partExact=!!best&&best.exact;
    const bestMatched=Math.max(modelMatched,best?best.matched:0);
    const isExact=modelExact||partExact;
    if(!isExact&&bestMatched<needClose) continue;
    // ph: בחיפוש מדויק רק חלקים שהתאימו לכל המילים; בקרוב — לפחות חצי
    const ph=scored.filter(x=>isExact?x.s.matched===n:x.s.matched>=needClose).map(x=>x.p);
    if(pq.wall&&!ph.length) continue;
    let score=best?best.score:0;
    if(modelExact) score=Math.max(score,60);
    if(e.modelCompact===pq.compact) score+=200;
    else if(pq.compact.length>=3&&e.modelCompact.includes(pq.compact)) score+=30;
    if(e.modelCompact.length>=3&&pq.compact.includes(e.modelCompact)) score+=100;
    // קבוצת "לבדיקה" לא מקדימה מותג אמיתי (אלא אם חיפשו אותה במפורש)
    if(normalizeCompact(e.b.name).includes('לבדיקה')&&!pq.words.includes('לבדיקה')) score-=200;
    const ms=(e.m.synonyms||[]).find(s=>pq.words.some(w=>fuzzyMatch(w,s)))||null;
    const r={b:e.b,c:e.c,m:e.m,ph,ms,score,exact:isExact,matchedWords:bestMatched,totalWords:n};
    (isExact?exactRes:closeRes).push(r);
  }
  const byScore=(a,b)=>b.score-a.score||b.matchedWords-a.matchedWords;
  exactRes.sort(byScore); closeRes.sort(byScore);
  return (exactRes.length?exactRes:closeRes).slice(0,100);
}

// Kept as functions/objects with identical shapes so every existing call site
// (bB('#e53935'), style={{...BPr('#1565c0')}}, etc.) keeps working unchanged —
// only the visual values were modernized.
const bB  = bg=>({background:bg,border:'none',color:'#fff',padding:'8px 12px',borderRadius:9,cursor:'pointer',fontSize:13,fontWeight:600,whiteSpace:'nowrap',flexShrink:0,transition:'background .15s,transform .08s'});
const sB  = bg=>({background:bg,border:'none',color:'#fff',padding:'5px 11px',borderRadius:7,cursor:'pointer',fontSize:11.5,fontWeight:600,whiteSpace:'nowrap'});
const BPr = bg=>({background:bg,border:'none',color:'#fff',padding:'11px 0',borderRadius:10,cursor:'pointer',fontWeight:700,fontSize:14,transition:'opacity .15s'});
const BST = {background:'var(--card2)',border:'1px solid var(--border2)',color:'var(--text)',padding:'11px 0',borderRadius:10,cursor:'pointer',fontSize:14,fontWeight:600};
const INS = {width:'100%',padding:'10px 14px',borderRadius:9,border:'1px solid var(--border)',fontSize:14,boxSizing:'border-box',textAlign:'right',color:'var(--inp)',outline:'none',display:'block',background:'var(--ibg)'};

function Modal({children,onClose,wide,title}){
  return(
    <div style={{position:'fixed',inset:0,background:'rgba(15,23,42,.6)',zIndex:800,display:'flex',alignItems:'center',justifyContent:'center',padding:16,backdropFilter:'blur(6px)'}} onClick={onClose}>
      <div style={{background:'var(--card)',borderRadius:24,padding:26,width:'100%',maxWidth:wide?720:390,maxHeight:'92vh',overflowY:'auto',animation:'popIn .2s var(--ease)',border:'1px solid var(--border)',color:'var(--text)',boxShadow:'0 20px 60px rgba(0,0,0,.35)'}} dir="rtl" onClick={e=>e.stopPropagation()}>
        {title&&<div className="disp" style={{fontSize:21,marginBottom:16,borderBottom:'1px solid var(--border)',paddingBottom:14}}>{title}</div>}
        {children}
      </div>
    </div>
  );
}


// ── סינון תוצאות חיפוש לפי מותג ──
// הצ'יפים נבנים רק מהמותגים שמופיעים בתוצאות הנוכחיות, עם מונה לכל מותג.
// מותג יחיד בתוצאות = אין שורת סינון (אין מה לסנן).
function brandKeyOf(r){ return (r&&r.b&&(r.b.id||r.b.name))||''; }
function brandFilterOptions(results){
  const map=new Map();
  (results||[]).forEach(r=>{
    const k=brandKeyOf(r); if(!k) return;
    if(!map.has(k)) map.set(k,{key:k,name:r.b.name,color:r.b.color||'var(--primary)',count:0});
    map.get(k).count++;
  });
  return [...map.values()];
}
function filterResultsByBrand(results,brandKey){
  if(!brandKey) return results||[];
  return (results||[]).filter(r=>brandKeyOf(r)===brandKey);
}
function BrandFilterChips({results,value,onChange}){
  const options=brandFilterOptions(results);
  if(options.length<2) return null;
  const chip=(key,label,count,color)=>{
    const on=(value||null)===(key||null);
    return(
      <button key={key||'__all'} type="button" aria-pressed={on}
        onMouseDown={e=>e.preventDefault()}
        onClick={()=>onChange(key||null)}
        style={{flexShrink:0,minHeight:36,padding:'7px 14px',borderRadius:999,cursor:'pointer',
          fontFamily:'inherit',fontSize:13,fontWeight:700,whiteSpace:'nowrap',
          border:'1px solid '+(on?(color||'var(--primary)'):'var(--border2)'),
          background:on?(color||'var(--primary)'):'var(--card2)',
          color:on?'#fff':'var(--text2)',transition:'background-color .15s,border-color .15s,color .15s'}}>
        {label} <span style={{opacity:.75,fontWeight:600}}>({count})</span>
      </button>
    );
  };
  return(
    <div role="group" aria-label="סינון לפי מותג"
      style={{display:'flex',gap:8,padding:'10px 14px',overflowX:'auto',WebkitOverflowScrolling:'touch',
        borderBottom:'1px solid var(--border)',scrollbarWidth:'thin'}}>
      {chip(null,'הכל',(results||[]).length,'var(--primary)')}
      {options.map(o=>chip(o.key,o.name,o.count,o.color))}
    </div>
  );
}

// ── Search results dropdown — anchored right below whichever search box is
// showing it (rendered inside a position:relative wrapper around the input),
// so it never covers what the user is typing. ──
function SearchResultsPanel({results,query,onClose,onSelect}){
  const [brandFilter,setBrandFilter]=useState(null);
  useEffect(()=>{ setBrandFilter(null); },[query]);
  const shown=filterResultsByBrand(results,brandFilter);
  return(
    <div style={{position:'absolute',top:'calc(100% + 8px)',right:0,left:0,zIndex:300,background:'var(--card)',borderRadius:12,boxShadow:'0 10px 30px var(--shadow2)',border:'1px solid var(--border)',maxHeight:'55vh',overflowY:'auto',animation:'fadeIn .12s'}}>
      <div style={{padding:'8px 14px',borderBottom:'1px solid var(--border)',color:'var(--sub)',fontSize:12,display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <span>{shown.length}{brandFilter?' מתוך '+results.length:''} תוצאות עבור: <strong style={{color:'var(--text)'}}>{query}</strong></span>
        <button onClick={onClose} style={{background:'var(--red)',border:'none',borderRadius:6,color:'#fff',padding:'3px 10px',cursor:'pointer',fontSize:12}}>✕ סגור</button>
      </div>
      <BrandFilterChips results={results} value={brandFilter} onChange={setBrandFilter}/>
      {!results.length&&(
        <div style={{padding:28,textAlign:'center'}}>
          <div style={{fontSize:32,marginBottom:8}}>🔍</div>
          <div style={{color:'var(--sub)',fontSize:14,fontWeight:700}}>לא נמצאו תוצאות עבור "{query}"</div>
          <div style={{color:'var(--sub)',fontSize:12,marginTop:6}}>נסה לחפש לפי שם דגם, מק"ט יצרן, מק"ט תדיראן או שם חלק</div>
        </div>
      )}
      {shown.length>0&&shown[0].exact===false&&(
        <div style={{padding:'8px 14px',background:'var(--orange-bg)',color:'var(--orange)',fontSize:12,fontWeight:700,borderBottom:'1px solid var(--border)'}}>לא נמצאה התאמה מלאה — תוצאות קרובות</div>
      )}
      {shown.map((r,i)=>(
        <div key={i} onClick={()=>onSelect(r)}
          style={{padding:'10px 14px',cursor:'pointer',borderBottom:'1px solid var(--border)',background:'var(--card)'}}
          onMouseEnter={e=>e.currentTarget.style.background='var(--row2)'}
          onMouseLeave={e=>e.currentTarget.style.background='var(--card)'}>
          <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap',marginBottom:4}}>
            <span style={{background:r.b.color,color:'#fff',padding:'2px 8px',borderRadius:4,fontSize:11,fontWeight:700}}>{r.b.name}</span>
            <span style={{fontWeight:700,color:'var(--text)',fontSize:14}}>{r.m.name}</span>
            {r.ms&&<span style={{background:'var(--primary-light)',color:'var(--primary)',padding:'1px 7px',borderRadius:4,fontSize:11,fontWeight:700}}>≡ {r.ms}</span>}
            {r.m.synonyms?.filter(s=>s!==r.ms).map((s,si)=>(
              <span key={si} style={{background:'var(--primary-light)',color:'var(--primary)',padding:'1px 6px',borderRadius:4,fontSize:10}}>{s}</span>
            ))}
            <span style={{color:'var(--sub)',fontSize:11}}>{r.c.name}</span>
            {r.ph.length>0&&<span style={{color:'var(--orange)',fontSize:11,background:'var(--orange-bg)',padding:'1px 6px',borderRadius:4}}>✦ {r.ph.length} חלקים</span>}
          </div>
          {r.ph.slice(0,3).map(p=>{
            const he=(p.values.nameHe||'').trim(),tadPn=(p.values.tadPn||'').trim(),mfgPn=(p.values.mfgPn||'').trim();
            return(
              <div key={p.id} style={{fontSize:11,color:'var(--sub)',paddingRight:8,marginBottom:2,display:'flex',gap:10,alignItems:'center',flexWrap:'wrap'}}>
                {p.discontinued&&<span style={{background:'var(--red)',color:'#fff',borderRadius:4,padding:'1px 6px',fontSize:10,fontWeight:700}}>⛔ הופסק</span>}
                {he&&<span style={{color:'var(--text)',fontWeight:500}}>{he}</span>}
                {tadPn&&<span>מק"ט תדיראן: <strong style={{color:'var(--primary)'}}>{tadPn}</strong></span>}
                {mfgPn&&<span>מק"ט יצרן: <strong>{mfgPn}</strong></span>}
              </div>
            );
          })}
          {r.ph.length>3&&<div style={{fontSize:10,color:'var(--sub)',paddingRight:8}}>ועוד {r.ph.length-3} חלקים...</div>}
        </div>
      ))}
    </div>
  );
}

// ── TiltCard — bento tile with 3D tilt + cursor-tracked cyan glow on hover ──
// Purely presentational wrapper: forwards onClick untouched, adds no state to
// the app, so it never affects data or navigation logic.
function TiltCard({className,style,onClick,children}){
  const ref = useRef(null);
  const onMove = e => {
    const el = ref.current; if(!el) return;
    const r = el.getBoundingClientRect();
    const x = e.clientX-r.left, y = e.clientY-r.top;
    const rx = ((y/r.height)-.5) * -7;
    const ry = ((x/r.width)-.5) * 7;
    el.style.transform = `perspective(800px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`;
    el.style.setProperty('--mx', x+'px');
    el.style.setProperty('--my', y+'px');
  };
  const onLeave = () => { if(ref.current) ref.current.style.transform = ''; };
  return (
    <div ref={ref} className={'bento-tile '+(className||'')} style={style} onClick={onClick} onMouseMove={onMove} onMouseLeave={onLeave}>
      <div className="glow-layer"></div>
      {children}
    </div>
  );
}

// ── Reveal — wraps a section so it fades/slides in once scrolled into view.
// Wrapper only; never alters what's rendered inside it. ──
function Reveal({children,className,style}){
  const ref = useRef(null);
  const [shown,setShown] = useState(false);
  useEffect(() => {
    const el = ref.current; if(!el) return;
    const io = new IntersectionObserver(([entry]) => {
      if(entry.isIntersecting){ setShown(true); io.unobserve(el); }
    }, {threshold:.12});
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={'reveal '+(shown?'show ':'')+(className||'')} style={style}>{children}</div>;
}

// ── AirParticles — decorative cool-air particle canvas for the hero. Reads
// nothing from app state and writes nothing back; safe to mount/unmount freely. ──
function AirParticles(){
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current; if(!canvas) return;
    const ctx = canvas.getContext('2d');
    let raf, W, H, mouseX=0, mouseY=0;
    const resize = () => { W=canvas.width=canvas.offsetWidth; H=canvas.height=canvas.offsetHeight; };
    resize();
    window.addEventListener('resize', resize);
    const move = e => { const r=canvas.getBoundingClientRect(); mouseX=e.clientX-r.left; mouseY=e.clientY-r.top; };
    const parent = canvas.parentElement;
    if(parent) parent.addEventListener('mousemove', move);
    const particles = Array.from({length:window.__LITE__?10:34}, () => ({
      x:Math.random()*W, y:Math.random()*H+H*.2,
      r:Math.random()*2+1, vy:-(Math.random()*.4+.2), vx:(Math.random()-.5)*.25,
      a:Math.random()*.4+.12
    }));
    let last = 0, running = false;
    const tick = (ts) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden) return;
      if (window.__LITE__ && ts - last < 50) return;   // ~20fps במכשירים חלשים
      last = ts;
      ctx.clearRect(0,0,W,H);
      const dark = document.documentElement.classList.contains('dark');
      const color = dark ? '59,217,234' : '10,42,99';
      particles.forEach(p => {
        const dx=(mouseX-p.x)*.0005, dy=(mouseY-p.y)*.0005;
        p.x+=p.vx+dx; p.y+=p.vy+dy;
        if(p.y<-10){ p.y=H+10; p.x=Math.random()*W; }
        if(p.x<-10) p.x=W+10; if(p.x>W+10) p.x=-10;
        ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
        ctx.fillStyle = `rgba(${color},${p.a})`; ctx.fill();
      });
    };
    // רץ רק כשהקנבס נראה על המסך (לא מוסתר, לא מחוץ לתצוגה)
    const start = () => { if (!running) { running = true; raf = requestAnimationFrame(tick); } };
    const stop  = () => { running = false; cancelAnimationFrame(raf); };
    let io = null;
    if ('IntersectionObserver' in window) { io = new IntersectionObserver(es => { es[0] && es[0].isIntersecting ? start() : stop(); }); io.observe(canvas); }
    else start();
    return () => {
      stop(); if (io) io.disconnect();
      window.removeEventListener('resize', resize);
      if(parent) parent.removeEventListener('mousemove', move);
    };
  }, []);
  return <canvas ref={ref} className="air-canvas" aria-hidden="true"/>;
}

function Breadcrumb({items,onHome}){
  // items: [{label, onClick}] — last item renders as the current (non-clickable) page
  return(
    <div className="tc-breadcrumb" dir="rtl">
      <span className="seg" onClick={onHome}><Ic n="home" s={15}/>קטלוג חלקי חילוף</span>
      {items.map((it,i)=>(
        <React.Fragment key={i}>
          <span className="sep">›</span>
          {i===items.length-1||!it.onClick
            ?<span className="seg current">{it.label}</span>
            :<span className="seg" onClick={it.onClick}>{it.label}</span>}
        </React.Fragment>
      ))}
    </div>
  );
}

// ── News Ticker ──
function NewsTicker({items}){
  const[idx,setIdx]=useState(0);
  const[visible,setVisible]=useState(true);
  useEffect(()=>{
    if(!items||items.length<=1)return;
    const t=setInterval(()=>{
      setVisible(false);
      setTimeout(()=>{setIdx(i=>(i+1)%items.length);setVisible(true);},400);
    },10000);
    return()=>clearInterval(t);
  },[items]);
  if(!items||!items.length)return null;
  return(
    <div style={{background:'var(--ticker-bg)',color:'#fff',height:34,overflow:'hidden',display:'flex',alignItems:'center',position:'relative',zIndex:190,boxShadow:'0 1px 4px rgba(0,0,0,.2)'}}>
      <div style={{flexShrink:0,background:'var(--ticker-label)',padding:'0 14px',height:'100%',display:'flex',alignItems:'center',fontWeight:'bold',fontSize:12,whiteSpace:'nowrap',gap:5,letterSpacing:.3}}>
        <Ic n="news" s={15}/><span>עדכון</span>
        {items.length>1&&<span style={{background:'rgba(255,255,255,.2)',borderRadius:10,padding:'1px 7px',fontSize:11}}>{idx+1}/{items.length}</span>}
      </div>
      <div style={{overflow:'hidden',flex:1,padding:'0 16px',display:'flex',alignItems:'center'}}>
        <span style={{fontSize:13,transition:'opacity .4s',opacity:visible?1:0,fontWeight:'500'}}>
          {items[idx]||''}
        </span>
      </div>
      {items.length>1&&(
        <div style={{display:'flex',gap:4,padding:'0 10px',flexShrink:0}}>
          {items.map((_,i)=>(
            <div key={i} onClick={()=>{setVisible(false);setTimeout(()=>{setIdx(i);setVisible(true);},200);}}
              style={{width:6,height:6,borderRadius:'50%',background:i===idx?'#fff':'rgba(255,255,255,.35)',cursor:'pointer',transition:'background .3s'}}/>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Tips Bar — fixed at BOTTOM ──
function TipsBar({tips,canEdit,onEdit}){
  const[idx,setIdx]=useState(0);
  const[visible,setVisible]=useState(true);
  useEffect(()=>{
    if(!tips||!tips.length)return;
    const t=setInterval(()=>{setVisible(false);setTimeout(()=>{setIdx(i=>(i+1)%tips.length);setVisible(true);},400);},20000);
    return()=>clearInterval(t);
  },[tips]);
  if(!tips||!tips.length)return null;
  return(
    <div style={{background:'var(--card2)',borderBottom:'1px solid var(--border)',padding:'6px 14px',fontSize:12.5,color:'var(--text2)',display:'flex',alignItems:'center',gap:8,minHeight:28}}>
      <span style={{flexShrink:0,color:'var(--cyan)',display:'flex'}}><Ic n="bolt" s={15}/></span>
      <span style={{transition:'opacity .4s',opacity:visible?1:0,flex:1}}>{tips[idx]||''}</span>
      {canEdit&&<button onClick={onEdit} style={{background:'none',border:'none',cursor:'pointer',fontSize:13,color:'var(--sub)',flexShrink:0,padding:'0 4px',display:'flex'}} title="ערוך טיפים"><Ic n="edit" s={15}/></button>}
    </div>
  );
}

// ══════════ TIPS EDIT MODAL ══════════
function TipsEditModal({tips,onSave,onClose}){
  const[localTips,setLocalTips]=useState([...tips]);
  const[newTip,setNewTip]=useState('');
  return(
    <Modal onClose={onClose} wide title="💡 עריכת טיפים">
      <div style={{maxHeight:'50vh',overflowY:'auto',marginBottom:12}}>
        {localTips.map((t,i)=>(
          <div key={i} style={{display:'flex',gap:6,alignItems:'center',marginBottom:6}}>
            <input value={t} onChange={e=>setLocalTips(p=>p.map((x,j)=>j===i?e.target.value:x))}
              style={{flex:1,border:'1px solid var(--border)',borderRadius:6,padding:'7px 10px',fontSize:13,color:'var(--inp)',background:'var(--ibg)'}}/>
            <button onClick={()=>setLocalTips(p=>p.filter((_,j)=>j!==i))} style={{background:'none',border:'none',color:'#e53935',cursor:'pointer',fontSize:16,flexShrink:0}}>🗑</button>
          </div>
        ))}
        {!localTips.length&&<div style={{textAlign:'center',color:'var(--sub)',padding:20}}>אין טיפים — הוסף למטה</div>}
      </div>
      <div style={{display:'flex',gap:6,marginBottom:14}}>
        <input value={newTip} onChange={e=>setNewTip(e.target.value)} placeholder="הוסף טיפ חדש..."
          onKeyDown={e=>{if(e.key==='Enter'&&newTip.trim()){setLocalTips(p=>[...p,newTip.trim()]);setNewTip('');}}}
          style={{flex:1,border:'1px solid var(--border)',borderRadius:6,padding:'7px 10px',fontSize:13,color:'var(--inp)',background:'var(--ibg)'}}/>
        <button onClick={()=>{if(newTip.trim()){setLocalTips(p=>[...p,newTip.trim()]);setNewTip('');}}} style={{...sB('#1565c0'),padding:'7px 14px'}}>+ הוסף</button>
      </div>
      <div style={{display:'flex',gap:8}}>
        <button onClick={()=>onSave(localTips)} style={{flex:1,...BPr('#1565c0')}}>✓ שמור</button>
        <button onClick={onClose} style={{flex:1,...BST}}>ביטול</button>
      </div>
    </Modal>
  );
}

// ── Broadcast Banner ──
function BroadcastBanner({msg,onDismiss}){
  if(!msg)return null;
  return(
    <div style={{background:'linear-gradient(135deg,#e65100,#f57c00)',color:'#fff',padding:'10px 16px',display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',zIndex:195,position:'relative'}}>
      <span style={{fontSize:16,flexShrink:0}}>📢</span>
      <span style={{flex:1,fontWeight:'bold',fontSize:13}}>{msg}</span>
      <button onClick={onDismiss} style={{background:'rgba(255,255,255,.25)',border:'none',borderRadius:6,color:'#fff',padding:'4px 12px',cursor:'pointer',fontSize:12,flexShrink:0}}>הבנתי ✓</button>
    </div>
  );
}

// ── Time-based greeting ──
function getGreeting(greetings){
  const h=new Date().getHours();
  if(greetings){
    if(h>=5&&h<12&&greetings.morning)  return greetings.morning;
    if(h>=12&&h<17&&greetings.noon)    return greetings.noon;
    if(h>=17&&h<21&&greetings.evening) return greetings.evening;
    if(greetings.night)                return greetings.night;
  }
  if(h>=5&&h<12)  return'🌅 בוקר טוב!';
  if(h>=12&&h<17) return'☀️ צהריים טובים!';
  if(h>=17&&h<21) return'🌆 ערב טוב!';
  return'🌙 לילה טוב!';
}

// ── Help Modal ──
function HelpModal({role,onClose}){
  const isViewer=role==='viewer',isEditor=role==='editor';
  const common=[
    {icon:'🔍',title:'חיפוש',text:'לחצו על החיפוש בכותרת (או Ctrl+K במחשב) וחפשו לפי מק"ט תדיראן, מק"ט יצרן, שם דגם או שם חלק. התוצאה המדויקת ביותר מופיעה ראשונה.'},
    {icon:'📁',title:'מותגים ודגמים',text:'לחצו על ☰ (במובייל "מותגים" בשורה התחתונה) לפתיחת סרגל המותגים. בחרו מותג, קטגוריה ודגם.'},
    {icon:'✅',title:'בחירת חלקים',text:'לחצו על שורה בטבלה כדי לבחור אותה. אפשר לבחור כמה שורות ולשלוח בוואטסאפ, להעתיק או לייצא PDF.'},
    {icon:'🛒',title:'סל חלקים',text:'הוסיפו חלקים לסל מכמה דגמים, ומשם שלחו בוואטסאפ או ייצאו את כולם יחד.'},
    {icon:'⭐',title:'מועדפים ואחרונים',text:'לחצו על ⭐ ליד דגם לשמירה. הדגמים שנצפו לאחרונה והחיפושים האחרונים מופיעים בחלון החיפוש.'},
    {icon:'↗️',title:'שיתוף דגם',text:'בדף דגם לחצו "שיתוף" לשליחת קישור ישיר לדגם בוואטסאפ או בכל אפליקציה אחרת.'},
    {icon:'🔧',title:'מצב טכנאי',text:'בתפריט ⋮ ← "מצב טכנאי": טקסט וכפתורים גדולים יותר לעבודה בשטח.'},
    {icon:'📶',title:'בלי קליטה',text:'האתר נפתח גם בלי אינטרנט עם העותק האחרון שנשמר במכשיר (לצפייה בלבד). בתפריט ⋮ אפשר גם להתקין אותו כאפליקציה.'},
  ];
  const viewerOnly=[
    {icon:'💬',title:'חסר דגם?',text:'בדף הבית לחצו "חסר לך דגם?" ומלאו את הטופס לבקשת הוספה.'},
    {icon:'⚠️',title:'שגיאה בחלק?',text:'בסרגל הכלים של הדגם לחצו "דווח שגיאה" ופרטו מה לא תקין. הדיווח מגיע למנהלי הקטלוג.'},
  ];
  const editorOnly=[
    {icon:'✏️',title:'מצב עריכה',text:'כברירת מחדל מוצג האתר כמו שהצופים רואים אותו. לחצו על "✏️ עריכה" בכותרת (או ⋮ ← כניסה למצב עריכה) כדי לערוך, ובסיום "סיום עריכה". בזמן עריכה מוצג פס כחול למעלה.'},
    {icon:'🧭',title:'מרכז ניהול',text:'⋮ ← מרכז ניהול: כל כלי הניהול במקום אחד, מסודרים לפי מטרה, עם חיפוש כלי, פעולות מהירות ומונים (בעיות נתונים, התראות, גיבוי אחרון).'},
    {icon:'➕',title:'הוספת דגמים',text:'במצב עריכה, בסרגל המותגים לחצו + ליד קטגוריה. הקלידו שם ובחרו מהרשימה כדי למנוע כפילויות.'},
    {icon:'✏️',title:'עריכת חלקים',text:'במצב עריכה לחצו על תא בטבלה כדי לערוך (השינויים נשמרים אוטומטית). מסמנים כמה חלקים? ⚙ פעולות מאפשר הסתרה, "הופסק", שכפול, העתקה, העברה ומחיקה.'},
    {icon:'📋',title:'הדבקה מ-Excel',text:'לחצו "הדבק" והדביקו נתונים מ-Excel לפי סדר עמודות הטבלה. אפשר גם מרכז ניהול ← ייבוא חלקים מ-Excel.'},
    {icon:'🔎',title:'חיפוש והחלפה',text:'מרכז ניהול ← חיפוש והחלפה: תיקון טקסט או מק"ט בכל הקטלוג, עם תצוגה מקדימה, בחירה פרטנית ואפשרות ביטול.'},
    {icon:'↶',title:'ביטול ושחזור',text:'כל שינוי אפשר לבטל: Ctrl+Z (או ⋮ ← ביטול פעולה אחרונה), וביצוע מחדש עם Ctrl+Y.'},
    {icon:'👁️',title:'הסתרה והופסק',text:'סמנו חלק כ"הופסק" (מופיע באדום) או הסתירו אותו מלקוחות. פריטים מוסתרים מוצגים רק במצב עריכה, ובמצב צפייה רואים בדיוק מה שהצופים רואים.'},
    {icon:'🔔',title:'התראות ומשימות',text:'⋮ ← התראות: דיווחי שגיאות ובקשות מצופים. בדף הבית מופיע לוח משימות.'},
  ];
  const adminOnly=[
    {icon:'📁',title:'סידור ומחיקה',text:'במצב עריכה, בסרגל המותגים: חצי ▲▼ להזזה, שינוי שם ומחיקה. מחיקות נשמרות 30 יום בסל המחזור (מרכז ניהול ← סל מחזור).'},
    {icon:'👥',title:'משתמשים וסיסמאות',text:'מרכז ניהול ← ניהול משתמשים: הוספת משתמשים, תפקידים ושינוי סיסמאות. אחרי החלפת סיסמה המשתמש יתבקש להיכנס מחדש.'},
    {icon:'⚙️',title:'הגדרות האתר',text:'מרכז ניהול ← הגדרות האתר: ברכות לפי שעה, מסך כניסה, הצהרת אחריות, טיפים וברירות מחדל לוואטסאפ.'},
    {icon:'🧪',title:'בדיקת איכות נתונים',text:'מרכז ניהול ← בדיקת איכות נתונים: דגמים בלי חלקים או שרטוטים, מק"טים חסרים או כפולים. לחיצה על שורה פותחת את הדגם.'},
    {icon:'📢',title:'חדשות והודעות',text:'מרכז ניהול ← שורת חדשות (הטקסט הרץ בראש האתר) והודעת מערכת (תוצג לכל המשתמשים).'},
    {icon:'💾',title:'גיבוי ועבודה במחשב',text:'מרכז ניהול ← גיבוי ועבודה במחשב: הורדת גיבוי מלא (ZIP עם כל החלקים והשרטוטים), ומצב עבודה מקומית שממשיך לעבוד גם כשהשרת לא זמין.'},
    {icon:'📋',title:'יומן פעילות ותובנות',text:'מרכז ניהול ← יומן פעילות (מי שינה מה ומתי) וחיפושים שלא נמצאו (מה צופים מחפשים ואין בקטלוג). גרסאות קודמות: מרכז ניהול ← היסטוריה / גרסאות.'},
  ];
  const sections=[...common,...(isViewer?viewerOnly:[...editorOnly,...(isEditor?[]:adminOnly)])];
  return(
    <Modal onClose={onClose} wide title="❓ מדריך שימוש">
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(230px,1fr))',gap:10,marginBottom:16}}>
        {sections.map((s,i)=>(
          <div key={i} style={{background:'var(--card2)',border:'1px solid var(--border)',borderRadius:14,padding:'12px 14px',borderInlineStart:'3px solid var(--cyan)'}}>
            <div style={{fontWeight:800,fontSize:13.5,marginBottom:4,color:'var(--text)'}}>{s.icon} {s.title}</div>
            <div style={{fontSize:12.5,color:'var(--sub)',lineHeight:1.65}}>{s.text}</div>
          </div>
        ))}
      </div>
      <button onClick={onClose} className="btn btn-primary" style={{width:'100%'}}>הבנתי ✓</button>
    </Modal>
  );
}

// ── סל הזמנה: כמות + הודעת וואטסאפ (פונקציות טהורות, בלי React/דפדפן) ──
const cartQtyOf = item => Math.max(1, Math.floor(Number(item && item.qty) || 1));
const cartUnitsOf = cart => (cart || []).reduce((s, i) => s + cartQtyOf(i), 0);
// הוספה לסל: חלק חדש נכנס עם qty=1; חלק שכבר בסל — הכמות שלו גדלה ב-1 (בלי שורה כפולה)
function cartAddItem(cart, item) {
  const list = cart || [];
  const ex = list.find(i => i.mid === item.mid && i.pid === item.pid);
  if (ex) return { cart: list.map(i => i === ex ? { ...i, qty: cartQtyOf(i) + 1 } : i), incremented: true, qty: cartQtyOf(ex) + 1 };
  return { cart: [...list, { ...item, qty: 1 }], incremented: false, qty: 1 };
}
// שינוי כמות לפי מזהה שורה; מינימום 1 (הסרה נשארת בכפתור הפח)
function cartSetQty(cart, id, qty) {
  const q = Math.max(1, Math.floor(Number(qty) || 1));
  return (cart || []).map(i => i.id === id ? { ...i, qty: q } : i);
}
// הודעת וואטסאפ לסל: פרטי טכנאי (אם מולאו) + כל חלק עם כמות, דגם, שם חלק ומק"טים אם קיימים.
// activeCols = העמודות שהמשתמש בחר; שם חלק/מק"ט תדיראן/מק"ט יצרן תמיד נכללים אם יש להם ערך.
function buildCartWAMsg(cart, activeCols, tech, dateStr) {
  const t = tech || {};
  const name = (t.name || '').trim(), phone = (t.phone || '').trim(), branch = (t.branch || '').trim();
  const colName = (item, id, fallback) => ((item.columns || []).find(c => c.id === id) || {}).name || fallback;
  const lines = (cart || []).map((item, i) => {
    const v = id => ((item.values || {})[id] || '').trim();
    const vals = [];
    const partName = v('nameHe') || v('nameEn');
    if (partName) vals.push(`${colName(item, v('nameHe') ? 'nameHe' : 'nameEn', 'שם חלק')}: ${partName}`);
    if (v('tadPn')) vals.push(`${colName(item, 'tadPn', 'מק"ט תדיראן')}: ${v('tadPn')}`);
    if (v('mfgPn')) vals.push(`${colName(item, 'mfgPn', 'מק"ט יצרן')}: ${v('mfgPn')}`);
    (activeCols || []).forEach(c => {
      if (['nameHe', 'nameEn', 'tadPn', 'mfgPn'].includes(c.id)) return;
      if (v(c.id)) vals.push(`${c.name}: ${v(c.id)}`);
    });
    return `*${i + 1}.* [${item.modelName}] ×${cartQtyOf(item)}${vals.length ? '\n' + vals.join(' | ') : ''}`;
  }).join('\n');
  const techLines = [
    name && `👤 טכנאי: ${name}`,
    phone && `📞 טלפון: ${phone}`,
    branch && `🏢 סניף/הערות: ${branch}`,
  ].filter(Boolean).join('\n');
  const hdr = `🛒 *סל חלקים*\n${dateStr || ''}${techLines ? '\n' + techLines : ''}\n${'─'.repeat(28)}`;
  return `${hdr}\n\n${lines}\n\n_סה"כ ${(cart || []).length} פריטים, ${cartUnitsOf(cart)} יחידות_`;
}
