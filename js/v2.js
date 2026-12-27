// ══════════ V2 — NEW EXPERIENCE LAYER ══════════
// Home 3D stage · command palette · mobile tab bar · 3D parts wall · drawing viewer · segmented tabs.
// Pure presentation: reads the same data / handlers the app already has, never writes to Firebase.

const allModelsOf = c => [...(c.models||[]), ...((c.subCategories||[]).flatMap(sc=>sc.models||[]))];
const findModelDeep = (data,mid) => {
  for (const b of data.brands) for (const c of b.categories) {
    const m = allModelsOf(c).find(x=>x.id===mid);
    if (m) return {b,c,m};
  }
  return null;
};

// ─── pointer-follow rotation (smooth, eased). `restRef.current` = {y,x} can change at any time; returns a ref whose .current() re-aims ───
function usePointerFollow(ref, ry, rx, restRef){
  const api = useRef(null);
  useEffect(()=>{
    const el = ref.current; if(!el) return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const R = () => restRef.current;
    let ty=R().y, tx=R().x, cy=ty, cx=tx, raf=0;
    const clamp = v => Math.max(-1, Math.min(1, v));
    const apply = () => { el.style.transform = `rotateX(${cx.toFixed(2)}deg) rotateY(${cy.toFixed(2)}deg)`; el.style.setProperty('--ry', cy.toFixed(2)); el.style.setProperty('--rx', cx.toFixed(2)); };
    const loop = () => {
      cy += (ty-cy)*.085; cx += (tx-cx)*.085; apply();
      raf = (Math.abs(ty-cy)>.02 || Math.abs(tx-cx)>.02) ? requestAnimationFrame(loop) : 0;
    };
    const wake = () => { if(!raf) raf = requestAnimationFrame(loop); };
    const onMove = e => {
      const r = el.getBoundingClientRect();
      const nx = clamp((e.clientX-(r.left+r.width/2))/(window.innerWidth*.45));
      const ny = clamp((e.clientY-(r.top+r.height/2))/(window.innerHeight*.45));
      ty = R().y + nx*ry; tx = R().x - ny*rx; wake();
    };
    const onLeave = () => { ty=R().y; tx=R().x; wake(); };
    api.current = () => { ty=R().y; tx=R().x; wake(); };
    apply();
    if (reduce) return;
    window.addEventListener('pointermove', onMove, {passive:true});
    document.documentElement.addEventListener('mouseleave', onLeave);
    return () => { window.removeEventListener('pointermove', onMove); document.documentElement.removeEventListener('mouseleave', onLeave); if(raf) cancelAnimationFrame(raf); };
  }, []);
  return api;
}


// ══════════ PRINTED CATALOGS — three 3D books that open the flip-book catalogs ══════════
const PRINTED_CATALOGS = [
  {id:'g', l1:'TADIRAN', l2:'VRF G', title:'TADIRAN VRF G', url:'https://anyflip.com/uzme/vikq/',                                  c:'#1565c0', d:'#0a2a63'},
  {id:'t', l1:'TOSHIBA', l2:'VRF',   title:'TOSHIBA VRF',   url:'https://anyflip.com/uzme/tjdl/',                                  c:'#d32f2f', d:'#7f1818'},
  {id:'p', l1:'PRIME',   l2:'VRF',   title:'PRIME VRF',     url:'https://online.anyflip.com/uzme/gpsj/mobile/index.html',          c:'#2e7d32', d:'#14471a'},
];
function PrintedCatalogs(){
  // "send via WhatsApp": opens WhatsApp's chooser so you pick who gets the link
  const waLink = k => 'https://wa.me/?text='+encodeURIComponent('קטלוג מודפס '+k.title+':\n'+k.url);
  return(
    <div className="pk-grid">
      {PRINTED_CATALOGS.map((k,i)=>(
        <div key={k.id} className="pk-card" style={{'--bc':k.c,'--bd':k.d,'--i':i}}>
          <a className="pk-main" href={k.url} target="_blank" rel="noopener noreferrer"
            aria-label={'פתח את הקטלוג המודפס של '+k.title+' (נפתח בלשונית חדשה)'}>
            <span className="pk-stage" aria-hidden="true">
              <span className="pk-book">
                <span className="pk-back"/>
                <span className="pk-pages"/>
                <span className="pk-spine"/>
                <span className="pk-cover">
                  <span className="pk-l1">{k.l1}</span>
                  <span className="pk-l2">{k.l2}</span>
                  <span className="pk-lines"><i/><i/><i/></span>
                  <span className="pk-tag">CATALOG</span>
                  <span className="pk-gl"/>
                </span>
              </span>
            </span>
            <span className="pk-title">{k.title}</span>
            <span className="pk-sub">קטלוג מודפס</span>
            <span className="pk-go"><Ic n="arrow" s={17}/></span>
          </a>
          <a className="pk-wa tt" data-tt="שלח את הקישור לקטלוג בוואטסאפ, ותבחר למי" href={waLink(k)} target="_blank" rel="noopener noreferrer"
            aria-label={'שלח את הקישור לקטלוג '+k.title+' בוואטסאפ'}>
            <Ic n="whatsapp" s={18}/><span>שלח בוואטסאפ</span>
          </a>
        </div>
      ))}
    </div>
  );
}

// ══════════ SAVE BADGE — always shows whether the latest changes are on the server ══════════
function SaveBadge({status,savedAt,err,onRetry}){
  const t = savedAt ? savedAt.toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'}) : '';
  let kind='ok', icon='checkc', label=savedAt?('נשמר '+t):'הכול שמור', tip='כל השינויים נשמרו בשרת';
  if (status==='dirty')  { kind='warn'; icon='clock';  label='ממתין לשמירה'; tip='יש שינויים חדשים. הם נשמרים אוטומטית בעוד רגע'; }
  if (status==='saving') { kind='busy'; icon='save';   label='שומר...';      tip='שומר את השינויים בשרת'; }
  if (status==='error')  { kind='err';  icon='warn';   label='לא נשמר';      tip=(err||'שגיאת שמירה')+' (לחץ לניסיון חוזר)'; }
  return(
    <button type="button" className={'sv sv-'+kind+' tt tt-hdr tt-l'} data-tt={tip} aria-live="polite"
      onClick={status==='error'?onRetry:undefined} style={{cursor:status==='error'?'pointer':'default'}}>
      <span className="sv-ic">{kind==='busy'?<span className="sv-spin"/>:<Ic n={icon} s={16} sw={kind==='ok'?2:1.8}/>}</span>
      <span className="sv-l">{label}</span>
    </button>
  );
}

// ══════════ HOW IT WORKS — three steps, easy to grasp ══════════
function HowItWorks(){
  const steps = [
    ['search','חפשו','לפי מק"ט, דגם או שם חלק, בעברית או באנגלית.','hw-a'],
    ['checkc','בחרו','לחצו על שורה כדי לבחור חלקים, או הוסיפו אותם לסל.','hw-b'],
    ['send','שלחו','שליחה בוואטסאפ בלחיצה אחת, או ייצוא ל-Excel ול-PDF.','hw-c'],
  ];
  return(
    <div className="hw-grid">
      {steps.map(([ic,t,d,cls],i)=>(
        <div key={t} className={'hw-card '+cls}>
          <span className="hw-n">{i+1}</span>
          <span className="hw-ic"><Ic n={ic} s={26} sw={1.6}/></span>
          <div className="hw-t">{t}</div>
          <div className="hw-d">{d}</div>
        </div>
      ))}
    </div>
  );
}

// ══════════ SEGMENTED CONTROL (tabs / view switch) with a sliding pill ══════════
function Segmented({value,onChange,options,compact}){
  const idx = Math.max(0, options.findIndex(o=>o.v===value));
  return(
    <div className={'seg'+(compact?' seg-sm':'')} role="tablist" style={{'--n':options.length,'--i':idx}}>
      <span className="seg-pill"/>
      {options.map(o=>(
        <button key={o.v} role="tab" aria-selected={o.v===value} onClick={()=>onChange(o.v)}
          className={'seg-btn'+(o.tt?' tt':'')+(o.v===value?' on':'')} data-tt={o.tt||undefined}>
          {o.icon&&<Ic n={o.icon} s={compact?16:18}/>}
          <span className="seg-l">{o.label}</span>
          {o.count!=null&&<span className="seg-c">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

// ══════════ COMMAND PALETTE — one search for everything (Ctrl/⌘ + K, or "/") ══════════
// הדגשת הטקסט שהוקלד בתוצאות
function Hl({text,q}){
  const t=String(text||''), k=(q||'').trim();
  if(!k) return t;
  const i=t.toLowerCase().indexOf(k.toLowerCase());
  if(i<0) return t;
  return <>{t.slice(0,i)}<mark className="hl">{t.slice(i,i+k.length)}</mark>{t.slice(i+k.length)}</>;
}

function CommandPalette({open,onClose,query,setQuery,results,onSelect,recent,data,canSeeHidden}){
  const inRef = useRef(null);
  const [act,setAct] = useState(0);
  const [brandFilter,setBrandFilter] = useState(null);
  useEffect(()=>{ if(open){ setAct(0); setBrandFilter(null); setTimeout(()=>inRef.current&&inRef.current.focus(),30); } else setBrandFilter(null); },[open]);
  useEffect(()=>{ setAct(0); setBrandFilter(null); },[query]);
  const recents = useMemo(()=>{
    if(!open||query.trim()) return [];
    const out=[];
    (recent||[]).slice(0,6).forEach(rv=>{
      const f=findModelDeep(data,rv.mid); if(!f) return;
      if(!canSeeHidden&&(f.b.hidden||f.m.hidden)) return;
      out.push({b:f.b,c:f.c,m:f.m,ph:[],ms:null});
    });
    return out;
  },[open,query,recent,data,canSeeHidden]);
  const ranked = useMemo(()=>{
    // הדירוג מגיע מ-smartSearchCatalog (מק"ט מדויק, התאמה מלאה, כרטיס ראשי/מדחס לפני פילטר)
    return results.map((r,i)=>({r,i})).sort((a,b)=>
      ((b.r.exact===false?0:1)-(a.r.exact===false?0:1)) ||
      ((b.r.score||0)-(a.r.score||0)) || a.i-b.i).map(x=>x.r);
  },[results,query]);
  // חיפוש של צופה בלי אף תוצאה: נספר כדי שהמנהלים יידעו מה חסר בקטלוג
  useEffect(()=>{
    const q=query.trim(); if(!open||q.length<3||results.length||window.__ROLE__!=='viewer') return;
    const t=setTimeout(()=>{ try{ fbTrackMiss(q); }catch(e){} },1500); return ()=>clearTimeout(t);
  },[query,open,results.length]);
  if(!open) return null;
  const list = query.trim() ? filterResultsByBrand(ranked,brandFilter).slice(0,40) : recents;
  const RQ_KEY='ac_recent_q';
  const readRQ = () => { try{ const a=JSON.parse(localStorage.getItem(RQ_KEY)||'[]'); return Array.isArray(a)?a.filter(x=>typeof x==='string').slice(0,5):[]; }catch(e){ return []; } };
  const pick = r => {
    const q=query.trim();
    if(q.length>=2){ try{ localStorage.setItem(RQ_KEY,JSON.stringify([q,...readRQ().filter(x=>x.toLowerCase()!==q.toLowerCase())].slice(0,5))); }catch(e){} }
    onSelect(r); onClose();
  };
  const recentQs = !query.trim() ? readRQ() : [];
  const onKey = e => {
    if(e.key==='Escape'){ e.preventDefault(); onClose(); }
    else if(e.key==='ArrowDown'){ e.preventDefault(); setAct(a=>Math.min(list.length-1,a+1)); }
    else if(e.key==='ArrowUp'){ e.preventDefault(); setAct(a=>Math.max(0,a-1)); }
    else if(e.key==='Enter'&&list[act]){ e.preventDefault(); pick(list[act]); }
  };
  return(
    <div className="cp-back" onClick={onClose}>
      <div className="cp" role="dialog" aria-label="חיפוש" onClick={e=>e.stopPropagation()} onKeyDown={onKey}>
        <div className="cp-in">
          <span className="cp-ic"><Ic n="search" s={22}/></span>
          <input ref={inRef} value={query} onChange={e=>setQuery(e.target.value)}
            placeholder="חיפוש לפי מק&quot;ט, דגם או שם חלק..." aria-label="חיפוש"/>
          <button className="cp-x" onClick={onClose} aria-label="סגור">Esc</button>
        </div>
        <div className="cp-body">
          {recentQs.length>0&&<div className="cp-chips" aria-label="חיפושים אחרונים">{recentQs.map(q=><button key={q} className="cp-chip" onClick={()=>setQuery(q)}>{q}</button>)}</div>}
          {query.trim()&&ranked.length>0&&<BrandFilterChips results={ranked} value={brandFilter} onChange={k=>{setBrandFilter(k);setAct(0);}}/>}
          {!query.trim()&&<div className="cp-label">{recents.length?'נצפו לאחרונה':'התחילו להקליד כדי לחפש בכל הקטלוג'}</div>}
          {query.trim()&&!list.length&&(
            <div className="cp-empty">
              <div className="cp-empty-ic"><Ic n="search" s={30}/></div>
              <b>לא נמצאו תוצאות עבור "{query}"</b>
              <span>נסו לחפש לפי שם דגם, מק"ט יצרן, מק"ט תדיראן או שם חלק</span>
            </div>
          )}
          {query.trim()&&list.length>0&&list[0].exact===false&&<div className="cp-label">לא נמצאה התאמה מלאה — תוצאות קרובות</div>}
          {list.map((r,i)=>(
            <div key={r.m.id} className={'cp-row'+(i===act?' on':'')} style={{'--bc':r.b.color,'--i':Math.min(i,10)}}
              onMouseEnter={()=>setAct(i)} onClick={()=>pick(r)}>
              <span className="cp-tile" style={{background:r.b.light||(r.b.color+'18'),color:r.b.color}}>{r.b.name.slice(0,2)}</span>
              <span className="cp-main">
                <span className="cp-top">
                  <b className="cp-name"><Hl text={r.m.name} q={query}/></b>
                  {r.ms&&<span className="cp-syn">≡ {r.ms}</span>}
                  <span className="cp-meta">{r.b.name} · {r.c.name}</span>
                  {r.ph&&r.ph.length>0&&<span className="cp-cnt">{r.ph.length} חלקים תואמים</span>}
                </span>
                {r.ph&&r.ph.slice(0,2).map(p=>{
                  const he=(p.values.nameHe||'').trim(),tad=(p.values.tadPn||'').trim(),mfg=(p.values.mfgPn||'').trim();
                  return(<span key={p.id} className="cp-part">{p.discontinued&&<em>הופסק</em>}<Hl text={he} q={query}/>{tad&&<span className="num"><Hl text={tad} q={query}/></span>}{mfg&&<span className="num" style={{opacity:.7}}><Hl text={mfg} q={query}/></span>}</span>);
                })}
              </span>
              <span className="cp-go"><Ic n="arrow" s={17}/></span>
            </div>
          ))}
        </div>
        <div className="cp-foot"><span><kbd>↑</kbd><kbd>↓</kbd> ניווט</span><span><kbd>Enter</kbd> פתיחה</span><span><kbd>Esc</kbd> סגירה</span></div>
      </div>
    </div>
  );
}

// ══════════ MOBILE TAB BAR ══════════
function BottomNav({isHome,onHome,onBrowse,onSearch,onCart,onMenu,cartCount,browseOpen}){
  const items = [
    ['home','בית',onHome,isHome&&!browseOpen],
    ['folder','מותגים',onBrowse,browseOpen],
    ['search','חיפוש',onSearch,false],
    ['cart','סל',onCart,false,cartCount],
    ['dots','עוד',onMenu,false],
  ];
  return(
    <nav className="bn" aria-label="ניווט ראשי">
      {items.map(([ic,l,fn,on,badge])=>(
        <button key={l} className={'bn-b'+(on?' on':'')} onClick={fn} aria-label={l}>
          <span className="bn-ic"><Ic n={ic} s={22}/>{badge>0&&<span className="bn-badge">{badge}</span>}</span>
          <span className="bn-l">{l}</span>
        </button>
      ))}
    </nav>
  );
}

// ══════════ 3D PARTS WALL — the card view of a parts list ══════════
function PartsWall({parts,cols,brand,selRows,toggleRow,isPnCol,copiedId,copyVal,onAddToCart,rowHi,editor}){
  const heCol = cols.find(c=>c.id==='nameHe') || cols.find(c=>!isPnCol(c));
  const enCol = cols.find(c=>c.id==='nameEn');
  const pnCols = cols.filter(isPnCol);
  const other = cols.filter(c=>c!==heCol&&c!==enCol&&!isPnCol(c));
  if(!parts.length) return <div className="pw-empty">אין חלקים תואמים לחיפוש</div>;
  return(
    <div className="pw" style={{'--bc':brand.color}}>
      {parts.map((p,i)=>{
        const sel = selRows.has(p.id);
        const he = heCol ? (p.values[heCol.id]||'').trim() : '';
        const en = enCol ? (p.values[enCol.id]||'').trim() : '';
        return(
          <div key={p.id} className={'pc3'+(sel?' sel':'')+(p.discontinued?' disc':'')+(p.pinned?' pin':'')+(rowHi(p)?' hi':'')}
            style={{'--i':i}} onClick={()=>toggleRow(p.id)}>
            <div className="pc3-top">
              <span className={'pc3-check'+(sel?' on':'')}>{sel&&<Ic n="check" s={14} sw={2.4}/>}</span>
              {p.pinned&&<span className="pc3-b pin"><Ic n="pin" s={12}/>נפוץ</span>}
              {p.discontinued&&<span className="pc3-b disc">הופסק</span>}
              {p.hidden&&<span className="pc3-b hid">מוסתר מלקוחות</span>}
            </div>
            <div className="pc3-he">{he||'—'}</div>
            {en&&<div className="pc3-en en">{en}</div>}
            <div className="pc3-nums">
              {pnCols.map(col=>{
                const v=(p.values[col.id]||'').trim(); if(!v) return null;
                const ck=p.id+'__'+col.id;
                return(
                  <div key={col.id} className="pc3-n">
                    <span className="pc3-nl">{col.name}</span>
                    <span className="pc3-nv">
                      <b className="num" style={{cursor:'copy'}} onClick={e=>{e.stopPropagation();copyVal(v,ck);}}>{v}</b>
                      <button className={'pc3-cp tt'+(copiedId===ck?' ok':'')} data-tt="העתק"
                        onClick={e=>{e.stopPropagation();copyVal(v,ck);}} aria-label={'העתק '+col.name}>
                        <Ic n={copiedId===ck?'check':'copy'} s={15} sw={copiedId===ck?2:1.7}/>
                      </button>
                    </span>
                  </div>
                );
              })}
            </div>
            {other.some(c=>(p.values[c.id]||'').trim())&&(
              <div className="pc3-more">
                {other.map(c=>{const v=(p.values[c.id]||'').trim();return v?<span key={c.id}><i>{c.name}</i>{v}</span>:null;})}
              </div>
            )}
            <div className="pc3-act" onClick={e=>e.stopPropagation()}>
              <button className="pc3-btn tt" data-tt="הוסף את החלק לסל" onClick={()=>onAddToCart(p.id)}><Ic n="cart" s={16}/>הוסף לסל</button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ══════════ DRAWING VIEWER — zoom · pan · swipe · keyboard ══════════
function ImageViewer({imgs,idx,onIdx,onClose}){
  const [z,setZ] = useState(1);
  const [pos,setPos] = useState({x:0,y:0});
  const drag = useRef(null);
  const sw = useRef(null);
  const N = imgs.length;
  const go = d => { const n=idx+d; if(n>=0&&n<N){ onIdx(n); } };
  useEffect(()=>{ setZ(1); setPos({x:0,y:0}); },[idx]);
  useEffect(()=>{
    const h = e => {
      if(e.key==='Escape') onClose();
      else if(e.key==='ArrowLeft') go(1);      // RTL: left = next
      else if(e.key==='ArrowRight') go(-1);
      else if(e.key==='+'||e.key==='=') setZ(v=>Math.min(8,v*1.25));
      else if(e.key==='-') setZ(v=>Math.max(1,v/1.25));
    };
    window.addEventListener('keydown',h);
    return ()=>window.removeEventListener('keydown',h);
  },[idx,N]);
  useEffect(()=>{ if(z<=1) setPos({x:0,y:0}); },[z]);
  const onDown = e => {
    if(z>1){ drag.current={x:e.clientX-pos.x,y:e.clientY-pos.y}; }
    else { sw.current={x:e.clientX}; }
    e.currentTarget.setPointerCapture&&e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = e => { if(drag.current) setPos({x:e.clientX-drag.current.x,y:e.clientY-drag.current.y}); };
  const onUp = e => {
    if(sw.current){ const dx=e.clientX-sw.current.x; if(Math.abs(dx)>70) go(dx<0?1:-1); }
    drag.current=null; sw.current=null;
  };
  const onWheel = e => { setZ(v=>Math.max(1,Math.min(8,v*(e.deltaY<0?1.12:.89)))); };
  const img = imgs[idx];
  return(
    <div className="iv" onClick={onClose}>
      <div className="iv-top" onClick={e=>e.stopPropagation()}>
        <span className="iv-count">{idx+1} / {N}</span>
        <span className="iv-sp"/>
        <button className="iv-b tt tt-hdr" data-tt="הקטנה" onClick={()=>setZ(v=>Math.max(1,v/1.25))} aria-label="הקטנה"><Ic n="minuscirc" s={20}/></button>
        <span className="iv-z">{Math.round(z*100)}%</span>
        <button className="iv-b tt tt-hdr" data-tt="הגדלה" onClick={()=>setZ(v=>Math.min(8,v*1.25))} aria-label="הגדלה"><Ic n="pluscirc" s={20}/></button>
        <button className="iv-b tt tt-hdr" data-tt="איפוס תצוגה" onClick={()=>{setZ(1);setPos({x:0,y:0});}} aria-label="איפוס"><Ic n="history" s={20}/></button>
        <a className="iv-b tt tt-hdr" data-tt="פתח בלשונית חדשה" href={img} target="_blank" rel="noopener noreferrer" aria-label="פתח בלשונית חדשה"><Ic n="export" s={20}/></a>
        <button className="iv-b close tt tt-hdr tt-l" data-tt="סגור (Esc)" onClick={onClose} aria-label="סגור"><Ic n="close" s={20}/></button>
      </div>
      <div className="iv-stage" onClick={e=>e.stopPropagation()} onWheel={onWheel}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        onDoubleClick={()=>{ if(z>1){setZ(1);} else setZ(2.5); }} style={{cursor:z>1?'grab':'default'}}>
        <img key={idx} className="iv-img" src={img} alt={'שרטוט '+(idx+1)} draggable="false"
          style={{transform:`translate(${pos.x}px,${pos.y}px) scale(${z})`}}/>
        {idx>0&&<button className="iv-nav prev" onClick={()=>go(-1)} aria-label="הקודם"><Ic n="back" s={26}/></button>}
        {idx<N-1&&<button className="iv-nav next" onClick={()=>go(1)} aria-label="הבא"><Ic n="back" s={26} style={{transform:'scaleX(-1)'}}/></button>}
      </div>
      {N>1&&(
        <div className="iv-thumbs" onClick={e=>e.stopPropagation()}>
          {imgs.map((s,i)=>(
            <button key={i} className={'iv-th'+(i===idx?' on':'')} onClick={()=>onIdx(i)} aria-label={'שרטוט '+(i+1)}><img src={s} alt="" draggable="false"/></button>
          ))}
        </div>
      )}
    </div>
  );
}
