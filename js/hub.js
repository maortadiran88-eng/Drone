// ══════════ מרכז ניהול — המקום היחיד לכל כלי הניהול והעריכה, מסודר לפי מה שרוצים לעשות ══════════
function ManagementHub({role, data, saving, localMode, editing, canUndo, canRedo, counts, onOpen, onClose}){
  const admin = role === 'admin';
  const stats = useMemo(() => backupStats(data), [data]);
  const issues = useMemo(() => admin ? qualityScan(data).length : 0, [data, admin]);
  const [trashN, setTrashN] = useState(null);
  const [gapsN, setGapsN] = useState(null);
  const [q, setQ] = useState('');
  useEffect(() => { if (admin && !localMode) { trashList().then(l => setTrashN(l.length)).catch(() => {}); fbMissList().then(l => setGapsN(l.length)).catch(() => {}); } }, []);
  const last = Number((() => { try { return localStorage.getItem('ac_last_backup') || 0; } catch(e) { return 0; } })());
  const backupDays = last ? Math.floor((Date.now() - last) / 864e5) : null;

  // פעולות מהירות: מה שמשתמשים בו כל הזמן
  const quick = [
    {k:'edit-toggle', icon: editing ? '✓' : '✏️', title: editing ? 'סיום מצב עריכה' : 'כניסה למצב עריכה', on: editing},
    {k:'undo', icon:'↶', title:'ביטול', dis: !canUndo},
    {k:'redo', icon:'↷', title:'ביצוע מחדש', dis: !canRedo},
    {k:'findreplace', icon:'🔎', title:'חיפוש והחלפה'},
    ...(admin ? [{k:'backup', icon:'💾', title:'גיבוי'}, {k:'trash', icon:'🗑️', title:'סל מחזור'}] : []),
  ];

  const groups = [
    {title:'עריכת תוכן', hint:'להוסיף, לשנות ולסדר דגמים וחלקים', items:[
      {k:'brands-edit', icon:'📁', title:'סרגל המותגים', desc:'הוספה, שינוי שם, הזזה (▲▼) ומחיקה של מותגים, קטגוריות ודגמים', kw:'עריכה סידור הזזה קטגוריה דגם מחיקה', admin:true},
      {k:'findreplace', icon:'🔎', title:'חיפוש והחלפה', desc:'תיקון טקסט או מק"ט בכל הקטלוג בבת אחת, עם תצוגה מקדימה', kw:'החלפה תיקון מק"ט טקסט שם'},
      {k:'xls', icon:'📥', title:'ייבוא חלקים מ-Excel', desc:'הוספת חלקים לדגם מקובץ אקסל', kw:'ייבוא אקסל excel הוספה'},
      {k:'bulkmove', icon:'🔀', title:'העברת דגמים (מרובה)', desc:'העברת כמה דגמים לקטגוריה או למותג אחר', kw:'העברה הזזה דגמים', admin:true},
      {k:'bulkdel', icon:'🧹', title:'מחיקת דגמים (מרובה)', desc:'מעביר כמה דגמים לסל המחזור', kw:'מחיקה דגמים', admin:true},
      {k:'brandmgr', icon:'🏷️', title:'ניהול מותגים', desc:'הוספת מותג, שם, צבע והסתרה מצופים', kw:'מותג צבע לוגו הסתרה', admin:true},
    ]},
    {title:'בטיחות ושחזור', hint:'כל שינוי הפיך', items:[
      {k:'undo', icon:'↶', title:'ביטול פעולה אחרונה', desc:'מבטל כל שינוי אחרון (גם Ctrl+Z). ביצוע מחדש: Ctrl+Y', kw:'ביטול undo חזרה', dis:!canUndo},
      {k:'trash', icon:'🗑️', title:'סל מחזור', desc:'שחזור דגמים וקטגוריות שנמחקו (30 יום)', kw:'מחיקה שחזור סל', admin:true, badge: trashN},
      {k:'history', icon:'🕐', title:'היסטוריה / גרסאות', desc:'שחזור הקטלוג למצב קודם', kw:'גרסאות שחזור היסטוריה', admin:true},
      {k:'backup', icon:'💾', title:'גיבוי ועבודה במחשב', desc:'הורדת גיבוי מלא (ZIP) ועבודה גם כשהשרת לא זמין', kw:'גיבוי zip הורדה שחזור מחשב מקומי', admin:true,
        note: backupDays === null ? 'עדיין לא נעשה גיבוי' : backupDays > 14 ? 'לפני ' + backupDays + ' ימים' : '', warn: backupDays === null || backupDays > 14},
      {k:'xlsxall', icon:'📊', title:'ייצוא כל הקטלוג ל-Excel', desc:'קובץ אקסל עם כל הדגמים והחלקים', kw:'ייצוא אקסל excel', admin:true},
      {k:'legacyimport', icon:'♻️', title:'שחזור קובץ JSON לשרת (מתקדם)', desc:'מחליף את הקטלוג בשרת בקובץ גיבוי. נשמרת גרסה לפני כן. מומלץ במקום זה: גיבוי ועבודה במחשב ← פתח קובץ גיבוי', kw:'שחזור json ייבוא גיבוי', admin:true},
      {k:'quality', icon:'🧪', title:'בדיקת איכות נתונים', desc:'דגמים בלי חלקים או שרטוטים, מק"טים חסרים או כפולים', kw:'איכות בדיקה כפילויות חסר', admin:true, badge: issues, warn: issues > 0},
      {k:'makat', icon:'✅', title:'בדיקת מק"טים', desc:'אישור ובדיקת שינויי מק"טים', kw:'מקט מק"ט אישור', admin:true},
    ]},
    {title:'משתמשים', hint:'מי נכנס ומה הוא יכול לעשות', items:[
      {k:'users', icon:'👥', title:'ניהול משתמשים', desc:'הוספת משתמשים, תפקידים (צופה / עורך / מנהל) ושינוי סיסמאות', kw:'משתמשים סיסמה סיסמאות שינוי סיסמה תפקיד מנהל צופה', admin:true},
    ]},
    {title:'תוכן האתר והודעות', hint:'מה שהצופים רואים', items:[
      {k:'settings', icon:'⚙️', title:'הגדרות האתר', desc:'ברכות לפי שעה, מסך כניסה, הצהרת אחריות, טיפים וברירות מחדל לוואטסאפ', kw:'הגדרות ברכה ברכות כניסה הצהרה אחריות וואטסאפ טיפים טקסטים כותרת', admin:true},
      {k:'news', icon:'📰', title:'שורת חדשות', desc:'הטקסט הרץ בראש האתר', kw:'חדשות', admin:true},
      {k:'broadcast', icon:'📢', title:'הודעת מערכת', desc:'הודעה שתוצג לכל המשתמשים', kw:'הודעה', admin:true},
      {k:'tips', icon:'💡', title:'טיפים', desc:'הטיפים שמוצגים בדף הבית', kw:'טיפים', admin:true},
      {k:'notif', icon:'🔔', title:'התראות ובקשות', desc:'דיווחי שגיאות מצופים ובקשות להוספת דגמים', kw:'התראות דיווח בקשות', badge: counts.open, warn: counts.open > 0},
    ]},
    {title:'בקרה ותובנות', hint:'מה קורה באתר', items:[
      {k:'activity', icon:'📋', title:'יומן פעילות', desc:'מי שינה מה ומתי (מחיקות, הוספות, החלפות, משתמשים, גיבויים)', kw:'יומן פעילות היסטוריה מי שינה', admin:true},
      {k:'insights', icon:'🔭', title:'חיפושים שלא נמצאו', desc:'מה צופים מחפשים ואין בקטלוג: מקור לדגמים ומק"טים להוספה', kw:'חיפוש חסר תובנות', admin:true, badge: gapsN, warn: gapsN > 0},
      {k:'assistant', icon:'🧠', title:'ניהול העוזר', desc:'כינויי מילים (קומפרסור = מדחס), בדיקת שאלות והשאלות שלא נענו', kw:'עוזר כינויים אימון שאלות synonyms', admin:true},
      {k:'dashboard', icon:'📊', title:'דשבורד', desc:'סטטיסטיקות שימוש בקטלוג', kw:'סטטיסטיקה צפיות', admin:true},
    ]},
  ];
  const needle = q.trim().toLowerCase();
  const vis = groups.map(g => ({...g, items: g.items.filter(it => (admin || !it.admin) && (!needle || (it.title + ' ' + it.desc + ' ' + (it.kw || '')).toLowerCase().includes(needle)))})).filter(g => g.items.length);
  const go = it => { if (it.dis) return; onClose(); onOpen(it.k); };

  return (
    <Modal wide onClose={onClose} title="🧭 מרכז ניהול">
      <div style={{display:'flex', gap:8, flexWrap:'wrap', marginBottom:12}}>
        <span className="badge" style={{background:'var(--primary-light)', color:'var(--primary)'}}>{stats.brands} מותגים · {stats.models} דגמים · {stats.parts.toLocaleString()} חלקים · {stats.images} שרטוטים</span>
        <span className="badge" style={{background: localMode ? 'var(--orange-bg)' : 'var(--primary-light)', color: localMode ? 'var(--orange)' : 'var(--primary)'}}>{localMode ? '🖥️ מצב עבודה מקומית' : '☁️ מחובר לשרת'}</span>
        <span className="badge" style={{background:'var(--primary-light)', color:'var(--primary)'}}>{saving === 'saving' ? 'שומר…' : saving === 'error' ? 'שגיאת שמירה' : saving === 'dirty' ? 'שינויים ממתינים לשמירה' : '✓ הכול שמור'}</span>
      </div>
      <div className="hub-quick">
        {quick.map(it => (
          <button key={it.k + it.title} className={'hub-q' + (it.on ? ' on' : '')} disabled={it.dis} onClick={() => go(it)}><span>{it.icon}</span>{it.title}</button>
        ))}
      </div>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="חפש כלי… (למשל: גיבוי, סיסמה, מחיקה)" aria-label="חיפוש כלי ניהול"
        style={{width:'100%', padding:'10px 14px', borderRadius:14, border:'1px solid var(--border2)', background:'var(--card)', color:'var(--text)', fontFamily:'inherit', fontSize:14, margin:'4px 0 16px'}}/>
      {vis.length === 0 && <div className="empty-state"><div className="icon">🤷</div>לא נמצא כלי מתאים</div>}
      {vis.map(g => (
        <div key={g.title} style={{marginBottom:16}}>
          <div style={{display:'flex', alignItems:'baseline', gap:8, marginBottom:8}}>
            <span style={{fontWeight:800, fontSize:13.5, color:'var(--text)'}}>{g.title}</span>
            <span className="tc-meta">{g.hint}</span>
          </div>
          <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(230px,1fr))', gap:10}}>
            {g.items.map(it => (
              <button key={it.k} disabled={it.dis} onClick={() => go(it)}
                style={{textAlign:'right', display:'flex', gap:10, alignItems:'flex-start', padding:'12px 14px', borderRadius:16, border:'1px solid ' + (it.warn ? 'var(--orange)' : 'var(--border)'), background:'var(--card2)', color:'var(--text)', cursor: it.dis ? 'default' : 'pointer', opacity: it.dis ? .5 : 1, fontFamily:'inherit', minHeight:76}}>
                <span style={{fontSize:22, lineHeight:1.1, flexShrink:0}}>{it.icon}</span>
                <span style={{flex:1, minWidth:0}}>
                  <b style={{display:'block', fontSize:14}}>{it.title}{it.badge ? <span className="badge" style={{marginInlineStart:8, background: it.warn ? 'var(--orange-bg)' : 'var(--primary-light)', color: it.warn ? 'var(--orange)' : 'var(--primary)'}}>{it.badge}</span> : null}</b>
                  <span className="tc-meta" style={{display:'block', lineHeight:1.5, marginTop:2}}>{it.desc}</span>
                  {it.note ? <span className="tc-meta" style={{display:'block', color:'var(--orange)', marginTop:2}}>{it.note}</span> : null}
                </span>
              </button>
            ))}
          </div>
        </div>
      ))}
      <div style={{textAlign:'left'}}><button className="btn btn-secondary" onClick={onClose}>סגור</button></div>
    </Modal>
  );
}
