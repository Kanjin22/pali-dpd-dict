// Thai root meanings from the dhatu app's Firebase backup, keyed by Thai root form without final phinthu (ผุส)
const fs=require('fs'), P=require(require('path').join(__dirname,'..','pali.js'));
let t=fs.readFileSync((process.argv[2]||'../pali-dhatu-app')+'/src/data/raw/backup/vocab-roots-firebase.js','utf8');
t=t.replace(/^const vocabRoots = /,'').replace(/;?\s*(export default vocabRoots;?)?\s*$/,'');
const R=JSON.parse(t), out={};
for (const [k,arr] of Object.entries(R)) {
  const key=k.trim().replace(/ฺ$/,'');
  out[key]=arr.filter(e=>e.meaning_thai).map(e=>[(e.group||'').replace(/\s*\(.*\)/,'').trim(), (e.meaning_pali||'').trim(), e.meaning_thai.trim().replace(/[.\s]+$/,''), e.source||'']);
}
fs.writeFileSync(require('path').join(__dirname,'..','data')+'/th-roots.json', JSON.stringify(out));
const core=JSON.parse(fs.readFileSync(require('path').join(__dirname,'..','data')+'/dpd-core.json','utf8'));
let hit=0,miss=[];for(const rk of Object.keys(core.roots)){const th=P.romanToThai(rk.replace(/^√/,'').replace(/\s+\d+$/,'')).replace(/ฺ$/,'');out[th]?hit++:miss.push(rk+'='+th)}
console.log('roots file',(fs.statSync(require('path').join(__dirname,'..','data')+'/th-roots.json').size/1e3|0)+'KB','DPD roots matched',hit,'/',Object.keys(core.roots).length);console.log(miss.slice(0,25).join('  '));
