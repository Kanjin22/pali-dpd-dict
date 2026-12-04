// Build compact Thai dictionaries keyed by roman Pali, from the user's pali-dhatu-app data.
const P=require(require('path').join(__dirname,'..','pali.js'));const {fixRows}=require('./thai_fix.js');const fs=require('fs');
const SRC=(process.argv[2]||'../pali-dhatu-app')+'/public/data/';
const dicts=[['insan14','vocab-insan-pr9.json'],['insan58','vocab-insan-pr9-5-8.json'],['bhumibalo','vocab-bhumibalo.json'],['jina','vocab-jinakalamalini.json'],['general','vocab-general.json']];
const norm=k=>k.replace(/\(.*?\)/g,' ').split(/\s+และ\s+|,|\//).map(s=>s.replace(/[\d๐-๙\-\*\s.]+$/,'').replace(/^[\-\*\s]+/,'').trim()).filter(Boolean);
const stats={};
for (const [id,f] of dicts) {
  const o=JSON.parse(fs.readFileSync(SRC+f,'utf8'));const rows=[];let skip=0;
  for (const [k,v] of Object.entries(o)) {
    if (!v || k==='1' && v==='Mean') { skip++; continue; }
    const keys=[...new Set(norm(k).map(x=>P.thaiToRoman(x).toLowerCase()).filter(r=>r && !/[฀-๿]/.test(r)))];
    if (!keys.length) { skip++; continue; }
    rows.push([keys.join('|'),k,String(v)]);
  }
  const fixed=fixRows(id,rows).rows;      // broken headwords of the Dhammapada dictionaries: build/thai_fix.js
  fs.writeFileSync(require('path').join(__dirname,'..','data')+`/th-${id}.json`,JSON.stringify(fixed));
  stats[id]=[rows.length,skip,(fs.statSync(require('path').join(__dirname,'..','data')+`/th-${id}.json`).size/1e6).toFixed(1)+'MB'];
}
console.log(stats);
