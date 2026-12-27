// הרצה: node tests/search-tests.js catalog-backup.json
const fs = require('fs'), path = require('path');
const code = fs.readFileSync(path.join(__dirname, '../js/search.js'), 'utf8');
const {acBuildIndex, acSearch} = new Function(code + ';return {acBuildIndex, acSearch};')();
const data = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const index = acBuildIndex(data);
const queries = ['דרייבר GMV 160','GMV 140 כרטיס','כרטיס GMV 140','פיקוד GMV 160','פיקוד קירי','מצוף 45',
  'משאבת מים GMV-ND45PLS/K-T','52001014143','GMV140','דריבר GMV 160'];
for (const q of queries) {
  const t = process.hrtime.bigint(), r = acSearch(index, q, false);
  const ms = Number(process.hrtime.bigint() - t) / 1e6;
  console.log(`\n▶ ${q}  (${r.length} דגמים, ${ms.toFixed(1)}ms)${r.partial ? '  [תוצאות קרובות]' : ''}`);
  r.slice(0, 3).forEach((x, i) => {
    console.log(`  ${i + 1}. ${x.b.name} | ${x.m.name}`);
    x.ph.slice(0, 4).forEach(p => console.log(`       - ${p.values.nameHe || ''} | ${p.values.nameEn || ''} | תדיראן ${p.values.tadPn || '—'} | יצרן ${p.values.mfgPn || '—'}`));
  });
}
