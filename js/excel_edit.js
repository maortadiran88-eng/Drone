// ══════════ עריכה מסיבית באקסל — ייצוא לעריכה + עדכון חזרה לאתר ══════════
// עקרונות הבטיחות:
//  • כל חלק ודגם מקבלים בקובץ מזהה קבוע (עמודות 🔒) — העדכון מתבצע לפי המזהה, לא לפי השם/המק"ט.
//  • מה שלא שונה באקסל לא נוגעים בו. שורות שנמחקו מהאקסל — לא נמחקות מהאתר.
//  • תא ריק באקסל לא מוחק ערך קיים (אלא אם סימנת "לאפשר ריקון תאים").
//  • לפני אישור יש תצוגה מקדימה של כל שינוי, ואחרי האישור אפשר ללחוץ "בטל".
//  • עמודה חדשה באקסל (כותרת חדשה) = עמודה חדשה באתר, רק בדגמים שמילאת בהם ערכים.

const EE_DEFAULT_COLS = ['ref','nameHe','nameEn','mfgPn','tadPn'];
const eeTruthy = v => /^(כן|yes|y|true|1|v|✓|✔|x|נפוץ|הופסק|הופסק לייצור|מוסתר)$/i.test(String(v==null?'':v).trim());
const eeStr = v => String(v==null?'':v).trim();

function eeModelList(data, brandId){
  const out=[];
  (data.brands||[]).forEach(b=>{
    if(brandId && b.id!==brandId) return;
    (b.categories||[]).forEach(c=>{
      (c.models||[]).forEach(m=>out.push({b,c,sc:null,m}));
      (c.subCategories||[]).forEach(sc=>(sc.models||[]).forEach(m=>out.push({b,c,sc,m})));
    });
  });
  return out;
}
function eeMapModels(data, fn){
  return {...data,brands:(data.brands||[]).map(b=>({...b,categories:(b.categories||[]).map(c=>({...c,
    models:(c.models||[]).map(fn),
    subCategories:(c.subCategories||[]).map(sc=>({...sc,models:(sc.models||[]).map(fn)}))
  }))}))};
}
function eeRestoreModels(data, oldModels){ return eeMapModels(data, m=>oldModels[m.id]||m); }

// ── Export: returns array-of-arrays. Row 1 = technical keys (hidden), row 2 = headers, rows 3+ = parts ──
function buildEditableAoa(data, brandId){
  const list=eeModelList(data,brandId);
  const names={}; DCOLS().forEach(c=>{names[c.id]=c.name;});
  const present=new Set(), extra=[];
  list.forEach(({m})=>(m.columns||[]).forEach(col=>{
    present.add(col.id);
    if(!(col.id in names)) names[col.id]=col.name;
    if(!EE_DEFAULT_COLS.includes(col.id) && !extra.includes(col.id)) extra.push(col.id);
  }));
  const ids=[...EE_DEFAULT_COLS.filter(id=>present.has(id)), ...extra];
  const keys=['brand','cat','sub','model', ...ids.map(id=>'col:'+id+'||'+names[id]), 'tags','pinned','disc','hidden','mid','pid'];
  const head=['מותג','קטגוריה','תת-קטגוריה','דגם', ...ids.map(id=>names[id]), 'תגיות','נפוץ','הופסק לייצור','מוסתר מלקוחות','🔒 מזהה דגם (לא לשנות)','🔒 מזהה חלק (לא לשנות)'];
  const rows=[keys,head];
  list.forEach(({b,c,sc,m})=>{
    const base=[b.name,c.name,sc?sc.name:'',m.name];
    if(!(m.parts||[]).length){
      rows.push([...base,...ids.map(()=>''),'','','','',m.id,'']);
      return;
    }
    m.parts.forEach(p=>{
      rows.push([...base,...ids.map(id=>(p.values&&p.values[id])||''),p.tags||'',p.pinned?'כן':'',p.discontinued?'כן':'',p.hidden?'כן':'',m.id,p.id]);
    });
  });
  return {rows, partCount:rows.length-2, modelCount:list.length};
}

const EE_HELP = [
  ['איך עורכים את רשימת החלקים באקסל'],
  [''],
  ['1. פתח את הגיליון "חלקים" וערוך את התאים: שמות חלקים, מק"טים, תרגום וכו\'.'],
  ['2. להוספת עמודה חדשה (למשל "תרגום"): כתוב כותרת חדשה בעמודה ריקה בשורת הכותרות (שורה 2) ומלא ערכים. העמודה תיווצר באתר בדגמים שמילאת בהם ערכים.'],
  ['3. להוספת חלק חדש: העתק שורה קיימת של אותו דגם, מחק ממנה את התא "🔒 מזהה חלק" ושנה את הערכים. (דגם בלי חלקים מופיע כשורה אחת ריקה — מלא אותה.)'],
  ['4. לשינוי שם של עמודה: שנה את הכותרת בשורה 2 — השם ישתנה בכל הדגמים.'],
  [''],
  ['חשוב:'],
  ['• אל תשנה ואל תמחק את העמודות 🔒 ואת שורת המפתחות הנסתרת (שורה 1) — לפיהן האתר יודע איזה חלק לעדכן.'],
  ['• אפשר למיין, לסנן ולהעתיק שורות כרצונך — העדכון הוא לפי המזהה ולא לפי המיקום.'],
  ['• שורה שמחקת מהקובץ לא נמחקת מהאתר. למחיקת חלקים השתמש באתר עצמו.'],
  ['• שינוי של שם מותג / קטגוריה / דגם בקובץ לא מתעדכן (העמודות האלה להצגה בלבד). את השמות האלה משנים בסרגל הצד באתר.'],
  ['• נפוץ / הופסק לייצור / מוסתר מלקוחות: "כן" = פעיל, ריק = לא.'],
  ['• נתקעת? אפשר לטעון חזרה את הקובץ המקורי שהורדת — כך מחזירים את המצב כפי שהיה (עם סימון "לאפשר ריקון תאים").']
];

// ── Import: pure function. Returns {ok,error,newData,changedMids,oldModels,stats,changes,warnings} ──
function applyExcelUpdate(data, aoa, opts){
  opts={allowClear:false,addNew:true,rename:true,...(opts||{})};
  const res={ok:false,error:'',newData:data,changedMids:new Set(),oldModels:{},changes:[],warnings:[],
    stats:{rows:0,updatedParts:0,updatedCells:0,newParts:0,newCols:0,renamedCols:0,skippedClear:0,skippedNew:0}};
  if(!aoa||aoa.length<3){res.error='הקובץ ריק או לא תקין.';return res;}
  const keys=(aoa[0]||[]).map(eeStr), head=(aoa[1]||[]).map(eeStr);
  const iMid=keys.indexOf('mid'), iPid=keys.indexOf('pid');
  if(iMid<0||iPid<0){res.error='זה לא קובץ שיוצא מהאתר ("ייצוא לעריכה"), או שנמחקה שורת המפתחות הנסתרת (שורה 1) / עמודות המזהה. הורד קובץ חדש וערוך אותו.';return res;}
  const iTags=keys.indexOf('tags'), iPin=keys.indexOf('pinned'), iDis=keys.indexOf('disc'), iHid=keys.indexOf('hidden');
  const iBrand=keys.indexOf('brand'), iCat=keys.indexOf('cat'), iSub=keys.indexOf('sub'), iModel=keys.indexOf('model');
  const FIXED=new Set(['brand','cat','sub','model','tags','pinned','disc','hidden','mid','pid']);
  // part columns
  const cols=[]; const newIds={}; const renames={};
  keys.forEach((k,i)=>{
    if(k.startsWith('col:')){
      const [id,...r]=k.slice(4).split('||'); const orig=r.join('||');
      cols.push({i,id,name:head[i]||orig,isNew:false});
      if(opts.rename && head[i] && head[i]!==orig) renames[id]=head[i];
    } else if(!FIXED.has(k) && head[i]){
      if(!newIds[head[i]]) newIds[head[i]]={id:gid(),used:false};
      cols.push({i,id:newIds[head[i]].id,name:head[i],isNew:true,hdr:head[i]});
    }
  });
  // lookups
  const list=eeModelList(data,null);
  const byMid={}, byName={};
  list.forEach(e=>{ byMid[e.m.id]=e; byName[[e.b.name,e.c.name,e.sc?e.sc.name:'',e.m.name].join('\u0001')]=e; });
  const work=new Map(); // mid -> {m, pidx, touched}
  const getWork=mid=>{
    let w=work.get(mid);
    if(!w){ const m=byMid[mid].m; w={m:{...m,columns:[...(m.columns||[])],parts:[...(m.parts||[])]},pidx:{},touched:false,orig:m}; w.m.parts.forEach((p,i)=>{w.pidx[p.id]=i;}); work.set(mid,w); }
    return w;
  };
  const touch=w=>{ if(!w.touched){ w.touched=true; } };
  const mname=e=>e.b.name+' › '+e.m.name;
  const seenMids=new Set(); const updatedParts=new Set();
  const addChange=(e,part,field,oldV,newV)=>res.changes.push({model:mname(e),part,field,oldV,newV});
  const partLabel=p=>(p.values&&(p.values.nameHe||p.values.nameEn||p.values.tadPn||p.values.mfgPn))||p.id;
  const ensureCol=(w,c)=>{ if(!w.m.columns.some(x=>x.id===c.id)){ w.m.columns.push({id:c.id,name:c.name}); if(c.isNew) newIds[c.hdr].used=true; return true;} return false; };

  for(let r=2;r<aoa.length;r++){
    const row=aoa[r]||[]; const cell=i=>i>=0?eeStr(row[i]):'';
    if(!row.some(v=>eeStr(v)!=='')) continue;
    res.stats.rows++;
    const mid=cell(iMid), pid=cell(iPid);
    let e=mid?byMid[mid]:byName[[cell(iBrand),cell(iCat),cell(iSub),cell(iModel)].join('\u0001')];
    if(!e){ res.warnings.push(`שורה ${r+1}: הדגם "${cell(iModel)||mid}" לא נמצא באתר — דולג.`); continue; }
    seenMids.add(e.m.id);
    const w=getWork(e.m.id);
    if(pid){
      const idx=w.pidx[pid];
      if(idx===undefined){ res.warnings.push(`שורה ${r+1}: החלק לא נמצא בדגם ${e.m.name} (אולי נמחק באתר) — דולג.`); continue; }
      let p=w.m.parts[idx], np=null;
      const ensureP=()=>{ if(!np){ np={...p,values:{...(p.values||{})}}; } return np; };
      cols.forEach(c=>{
        const nv=cell(c.i), ov=eeStr((p.values||{})[c.id]);
        if(nv===ov) return;
        if(nv===''){ if(!opts.allowClear){ res.stats.skippedClear++; return; } }
        const q=ensureP();
        if(nv!=='') ensureCol(w,c);
        q.values[c.id]=nv;
        res.stats.updatedCells++;
        addChange(e,partLabel(p),c.name,ov,nv);
      });
      const flag=(i,field,label,isBool)=>{
        if(i<0) return;
        if(isBool){ const nv=eeTruthy(cell(i)); if(nv!==!!p[field]){ ensureP()[field]=nv; res.stats.updatedCells++; addChange(e,partLabel(p),label,p[field]?'כן':'',nv?'כן':''); } }
        else { const nv=cell(i); if(nv!==eeStr(p[field])){ ensureP()[field]=nv; res.stats.updatedCells++; addChange(e,partLabel(p),label,eeStr(p[field]),nv); } }
      };
      flag(iTags,'tags','תגיות',false); flag(iPin,'pinned','נפוץ',true); flag(iDis,'discontinued','הופסק לייצור',true); flag(iHid,'hidden','מוסתר מלקוחות',true);
      if(np){ w.m.parts[idx]=np; touch(w); updatedParts.add(e.m.id+'|'+pid); }
    } else {
      // new part (row without a part id)
      const vals=cols.map(c=>({c,v:cell(c.i)})).filter(x=>x.v!=='');
      const hasFlags=[iTags,iPin,iDis,iHid].some(i=>i>=0&&cell(i)!=='');
      if(!vals.length&&!hasFlags) continue;
      if(!opts.addNew){ res.stats.skippedNew++; continue; }
      const np={id:gid(),discontinued:iDis>=0?eeTruthy(cell(iDis)):false,tags:iTags>=0?cell(iTags):'',pinned:iPin>=0?eeTruthy(cell(iPin)):false,hidden:iHid>=0?eeTruthy(cell(iHid)):false,comments:[],values:{}};
      w.m.columns.forEach(c=>{np.values[c.id]='';});
      vals.forEach(({c,v})=>{ ensureCol(w,c); np.values[c.id]=v; });
      w.m.parts.push(np); w.pidx[np.id]=w.m.parts.length-1; touch(w);
      res.stats.newParts++;
      addChange(e,partLabel(np),'חלק חדש','',vals.map(x=>x.v).join(' | '));
    }
  }
  // column renames (only for models that appear in the file)
  const renamedIds=new Set();
  Object.keys(renames).forEach(id=>{
    seenMids.forEach(mid=>{
      const w=getWork(mid); const ci=w.m.columns.findIndex(c=>c.id===id);
      if(ci>=0 && w.m.columns[ci].name!==renames[id]){
        res.changes.push({model:mname(byMid[mid]),part:'(שם עמודה)',field:'שם עמודה',oldV:w.m.columns[ci].name,newV:renames[id]});
        w.m.columns[ci]={...w.m.columns[ci],name:renames[id]}; touch(w); renamedIds.add(id);
      }
    });
  });
  res.stats.renamedCols=renamedIds.size;
  res.stats.newCols=Object.values(newIds).filter(x=>x.used).length;
  res.stats.updatedParts=updatedParts.size;
  const touched=new Map();
  work.forEach((w,mid)=>{ if(w.touched){ touched.set(mid,w.m); res.oldModels[mid]=w.orig; res.changedMids.add(mid); } });
  res.touchedModels=touched.size;
  res.newData=touched.size?eeMapModels(data,m=>touched.get(m.id)||m):data;
  res.ok=true;
  return res;
}

// ── UI ──
function ExcelEditModal({data,onApply,onClose}){
  const [brandId,setBrandId]=useState('');
  const [file,setFile]=useState(null);       // {name, aoa}
  const [err,setErr]=useState('');
  const [opts,setOpts]=useState({allowClear:false,addNew:true,rename:true});
  const [applied,setApplied]=useState(false);
  const [showAll,setShowAll]=useState(false);
  const result=useMemo(()=>file?applyExcelUpdate(data,file.aoa,opts):null,[file,opts,data]);
  const doExport=()=>{
    try{
      const {rows}=buildEditableAoa(data,brandId||null);
      const wb=XLSX.utils.book_new();
      const ws=XLSX.utils.aoa_to_sheet(rows);
      ws['!rows']=[{hidden:true}];
      ws['!cols']=rows[1].map((h,i)=>({wch:i<4?16:(String(h).startsWith('🔒')?14:20)}));
      const ref=XLSX.utils.encode_range?XLSX.utils.encode_range({s:{r:1,c:0},e:{r:Math.max(1,rows.length-1),c:rows[1].length-1}}):null;
      if(ref) ws['!autofilter']={ref};
      XLSX.utils.book_append_sheet(wb,ws,'חלקים');
      XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(EE_HELP),'הוראות');
      wb.Workbook={Views:[{RTL:true}]};
      XLSX.writeFile(wb,`parts-for-editing-${new Date().toISOString().slice(0,10)}.xlsx`);
    }catch(e){ console.error(e); alert('שגיאה בייצוא: '+(e.message||e)); }
  };
  const pickFile=e=>{
    const f=e.target.files[0]; e.target.value=''; if(!f) return;
    setErr(''); setFile(null); setApplied(false);
    const r=new FileReader();
    r.onload=ev=>{
      try{
        const wb=XLSX.read(ev.target.result,{type:'array'});
        const name=wb.SheetNames.includes('חלקים')?'חלקים':wb.SheetNames[0];
        const aoa=XLSX.utils.sheet_to_json(wb.Sheets[name],{header:1,raw:false,defval:''});
        setFile({name:f.name,aoa});
      }catch(ex){ setErr('לא הצלחתי לקרוא את הקובץ: '+(ex.message||ex)); }
    };
    r.readAsArrayBuffer(f);
  };
  const st=result&&result.ok?result.stats:null;
  const nothing=st&&!result.changes.length;
  const brands=data.brands||[];
  const chk=(k,label)=>(
    <label style={{display:'flex',alignItems:'center',gap:8,fontSize:12.5,color:'var(--text)',cursor:'pointer',marginBottom:6}}>
      <input type="checkbox" checked={opts[k]} onChange={e=>setOpts(o=>({...o,[k]:e.target.checked}))}/>{label}
    </label>
  );
  const shown=result&&result.ok?(showAll?result.changes:result.changes.slice(0,60)):[];
  return(
    <Modal onClose={onClose} wide title="📝 עריכה מסיבית באקסל">
      {/* step 1 */}
      <div style={{background:'var(--row2)',border:'1px solid var(--border)',borderRadius:12,padding:'14px 16px',marginBottom:14}}>
        <div style={{fontWeight:800,fontSize:14,marginBottom:6,color:'var(--text)'}}>① הורד את רשימת החלקים לעריכה</div>
        <div style={{fontSize:12.5,color:'var(--sub)',lineHeight:1.7,marginBottom:10}}>
          קובץ Excel עם כל החלקים. ערוך שמות / מק"טים / הוסף עמודת תרגום — ואז טען אותו חזרה בשלב ②. הקובץ מכיל מזהים נסתרים שמבטיחים שהעדכון יגיע בדיוק לחלק הנכון. (הוראות מפורטות בגיליון "הוראות" בתוך הקובץ.)
        </div>
        <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}}>
          <select value={brandId} onChange={e=>setBrandId(e.target.value)} style={{border:'1px solid var(--border)',borderRadius:8,padding:'8px 10px',fontSize:13,color:'var(--inp)',background:'var(--ibg)'}}>
            <option value="">כל המותגים</option>
            {brands.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <button onClick={doExport} style={{...BPr('var(--primary)'),padding:'9px 18px'}}>📥 הורד קובץ לעריכה</button>
        </div>
      </div>
      {/* step 2 */}
      <div style={{background:'var(--row2)',border:'1px solid var(--border)',borderRadius:12,padding:'14px 16px',marginBottom:14}}>
        <div style={{fontWeight:800,fontSize:14,marginBottom:6,color:'var(--text)'}}>② טען את הקובץ שערכת</div>
        <div style={{fontSize:12.5,color:'var(--sub)',lineHeight:1.7,marginBottom:10}}>
          לפני שמשהו משתנה תראה תצוגה מקדימה של כל שינוי. שום דבר לא נמחק, ואחרי האישור אפשר ללחוץ "בטל".
        </div>
        <label className="btn btn-secondary" style={{cursor:'pointer',display:'inline-flex'}}>📂 בחר קובץ Excel
          <input type="file" accept=".xlsx,.xls" onChange={pickFile} style={{display:'none'}}/>
        </label>
        {file&&<span className="tc-meta" style={{marginRight:10}}>{file.name}</span>}
        {err&&<div style={{marginTop:10,color:'var(--red)',fontSize:13,fontWeight:700}}>❌ {err}</div>}
        {result&&!result.ok&&<div style={{marginTop:10,background:'var(--red-bg)',color:'var(--red)',padding:'10px 12px',borderRadius:8,fontSize:13,fontWeight:700}}>❌ {result.error}</div>}
      </div>
      {st&&(
        <div>
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(110px,1fr))',gap:8,marginBottom:12}}>
            {[['✏️','תאים שישתנו',st.updatedCells,'var(--primary)'],['🔩','חלקים שיעודכנו',st.updatedParts,'var(--primary)'],['➕','חלקים חדשים',st.newParts,'var(--green)'],['🆕','עמודות חדשות',st.newCols,'var(--green)'],['🏷️','עמודות ששונה שמן',st.renamedCols,'var(--orange)']].map(([ic,lb,v,col])=>(
              <div key={lb} style={{background:'var(--card)',borderRadius:10,padding:'10px 6px',textAlign:'center',border:`2px solid ${col}33`}}>
                <div style={{fontSize:16}}>{ic}</div><div style={{fontWeight:800,fontSize:19,color:col}}>{v.toLocaleString()}</div><div className="tc-meta">{lb}</div>
              </div>
            ))}
          </div>
          <div style={{background:'var(--card)',border:'1px solid var(--border)',borderRadius:10,padding:'10px 14px',marginBottom:12}}>
            {chk('allowClear','לאפשר ריקון תאים (תא ריק באקסל ימחק את הערך באתר)')}
            {chk('addNew','להוסיף חלקים חדשים (שורות ללא מזהה חלק)')}
            {chk('rename','לעדכן שמות עמודות לפי הכותרות בקובץ')}
            {st.skippedClear>0&&<div style={{fontSize:12,color:'var(--orange)',marginTop:4}}>ℹ️ {st.skippedClear} תאים ריקים באקסל לא ימחקו ערכים קיימים באתר.</div>}
          </div>
          {result.warnings.length>0&&(
            <div style={{background:'var(--orange-bg)',border:'1px solid var(--orange)',borderRadius:10,padding:'10px 14px',marginBottom:12,fontSize:12,color:'var(--orange)',maxHeight:100,overflowY:'auto'}}>
              <div style={{fontWeight:800,marginBottom:4}}>⚠ {result.warnings.length} שורות דולגו:</div>
              {result.warnings.slice(0,15).map((w,i)=><div key={i}>{w}</div>)}
              {result.warnings.length>15&&<div>ועוד {result.warnings.length-15}...</div>}
            </div>
          )}
          {nothing?(
            <div style={{textAlign:'center',padding:20,color:'var(--sub)',background:'var(--row2)',borderRadius:10,marginBottom:12}}>לא נמצאו שינויים — הקובץ זהה למה שבאתר.</div>
          ):(
            <div style={{border:'1px solid var(--border)',borderRadius:10,overflow:'hidden',marginBottom:12}}>
              <div style={{padding:'8px 12px',background:'var(--card2)',fontWeight:700,fontSize:12.5,color:'var(--text)'}}>תצוגה מקדימה של השינויים ({result.changes.length.toLocaleString()})</div>
              <div style={{maxHeight:'30vh',overflow:'auto'}}>
                <table className="tc-table" style={{fontSize:12}}>
                  <thead><tr><th>דגם</th><th>חלק</th><th>שדה</th><th>היה</th><th>יהיה</th></tr></thead>
                  <tbody>
                    {shown.map((c,i)=>(
                      <tr key={i}>
                        <td>{c.model}</td><td>{c.part}</td><td>{c.field}</td>
                        <td style={{color:'var(--red)',textDecoration:c.oldV?'line-through':'none'}}>{c.oldV||'—'}</td>
                        <td style={{color:'var(--green)',fontWeight:700}}>{c.newV||'(ריק)'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {result.changes.length>60&&!showAll&&<button onClick={()=>setShowAll(true)} style={{width:'100%',padding:8,border:'none',borderTop:'1px solid var(--border)',background:'var(--card2)',color:'var(--primary)',cursor:'pointer',fontWeight:700,fontSize:12}}>הצג את כל {result.changes.length.toLocaleString()} השינויים</button>}
            </div>
          )}
        </div>
      )}
      {applied&&<div style={{background:'var(--green-bg)',border:'1px solid var(--green)',borderRadius:10,padding:'10px 14px',marginBottom:12,color:'var(--green)',fontWeight:700,fontSize:13}}>✅ השינויים הוחלו ונשמרים כעת ב-Firebase. אם משהו לא נראה נכון — לחץ "↩ בטל" בתחתית המסך. המתן ל-✓ בראש הדף לפני רענון.</div>}
      <div style={{display:'flex',gap:8}}>
        {st&&!nothing&&!applied&&<button onClick={()=>{onApply(result);setApplied(true);setFile(null);}} style={{flex:1,...BPr('var(--green)')}}>✅ החל {st.updatedCells+st.newParts+st.renamedCols>0?'את השינויים':''}</button>}
        <button onClick={onClose} style={{flex:st&&!nothing&&!applied?undefined:1,...BST,padding:'11px 18px'}}>סגור</button>
      </div>
    </Modal>
  );
}
