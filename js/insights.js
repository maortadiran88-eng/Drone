// ══════════ תובנות חיפוש: מה צופים מחפשים ולא מוצאים ══════════
// כל חיפוש של צופה שלא החזיר תוצאות נספר (טקסט החיפוש בלבד, בלי זהות המשתמש), כדי שהמנהלים יידעו מה חסר בקטלוג.
const _missSeen = new Set();
const missKey = q => String(q).trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 60);
function fbTrackMiss(q){
  try {
    const k = missKey(q); if (k.length < 3 || _missSeen.has(k) || window.__LOCAL_MODE__) return;
    _missSeen.add(k);
    db.collection('searchMiss').doc(pwHash(k)).set({q:k, n:firebase.firestore.FieldValue.increment(1), last:Date.now()}, {merge:true}).catch(() => {});
  } catch(e) {}
}
async function fbMissList(){
  const s = await db.collection('searchMiss').get();
  return s.docs.map(d => ({id:d.id, ...d.data()})).sort((a, b) => (b.n || 0) - (a.n || 0) || (b.last || 0) - (a.last || 0)).slice(0, 80);
}
const fbMissRemove = id => db.collection('searchMiss').doc(id).delete();

function SearchGapsModal({onClose}){
  const [items, setItems] = useState(null);
  const [err, setErr] = useState('');
  const load = () => fbMissList().then(l => { setItems(l); setErr(''); }).catch(() => { setItems([]); setErr('לא ניתן לטעון (בדוק חיבור לאינטרנט)'); });
  useEffect(() => { load(); }, []);
  const remove = async it => { try { await fbMissRemove(it.id); setItems(l => l.filter(x => x.id !== it.id)); } catch(e) { alert('המחיקה נכשלה'); } };
  const clearAll = async () => { if (!items || !items.length || !confirm('לנקות את כל הרשימה?')) return; for (const it of items) { try { await fbMissRemove(it.id); } catch(e) {} } load(); };
  const when = t => t ? new Date(t).toLocaleDateString('he-IL') : '';
  return (
    <Modal wide onClose={onClose} title="🔭 חיפושים שלא נמצאו">
      <p className="tc-meta" style={{marginBottom:12, lineHeight:1.65}}>
        חיפושים של צופים שלא החזירו שום תוצאה, לפי מספר הפעמים. אם מק"ט או דגם חוזרים הרבה, כנראה שהם חסרים בקטלוג (או נכתבים אחרת, ואז כדאי להוסיף כינוי לדגם). רק טקסט החיפוש נשמר, בלי שם המשתמש.
      </p>
      {err && <div className="tc-meta" style={{color:'var(--red)', marginBottom:8}}>{err}</div>}
      {items === null ? <div className="empty-state">טוען…</div> :
       items.length === 0 ? <div className="empty-state"><div className="icon">✅</div>אין חיפושים שלא נמצאו</div> :
       <div style={{display:'flex', flexDirection:'column', gap:6}}>
        {items.map(it => (
          <div key={it.id} style={{display:'flex', gap:10, alignItems:'center', padding:'9px 12px', borderRadius:12, border:'1px solid var(--border)', background:'var(--card2)'}}>
            <span className="badge" style={{background:'var(--orange-bg)', color:'var(--orange)', minWidth:34, textAlign:'center'}}>{it.n || 1}</span>
            <div style={{flex:1, minWidth:0}}><b style={{direction:'auto', overflowWrap:'anywhere'}}>{it.q}</b><div className="tc-meta">אחרון: {when(it.last)}</div></div>
            <button className="btn btn-secondary btn-sm" onClick={() => remove(it)}>טופל</button>
          </div>
        ))}
       </div>}
      <div style={{display:'flex', justifyContent:'space-between', gap:10, marginTop:16, flexWrap:'wrap'}}>
        <button className="btn btn-secondary" disabled={!items || !items.length} onClick={clearAll}>נקה הכל</button>
        <button className="btn btn-primary" onClick={onClose}>סגור</button>
      </div>
    </Modal>
  );
}
