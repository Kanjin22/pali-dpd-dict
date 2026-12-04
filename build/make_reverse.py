import json, re, sys
SRCMAP={'InsanPr9Part1to4':'insan14','InsanPr9Part5to8':'insan58','General':'general','Bhumibalo':'bhumibalo','Jinakalamalini':'jina'}
d=json.load(open((sys.argv[1] if len(sys.argv)>1 else '../pali-dhatu-app')+'/public/data/thai-reverse-index.json'))
out=[];seen=set()
for x in d:
    s=SRCMAP.get(x['source'])
    if not s: continue
    g=re.sub(r'<[^>]+>',' ',x['thai'] or '')
    g=re.sub(r'\s+',' ',g).strip()
    if not g: continue
    if len(g)>160: g=g[:160].rsplit(' ',1)[0]+'…'
    key=(s,x['pali'],g)
    if key in seen: continue
    seen.add(key); out.append([s,x['pali'],x.get('pos',''),g])
s=json.dumps(out,ensure_ascii=False,separators=(',',':'))
s=''.join('ฐิีึื่้๊๋์่้๊๋์ญั ํ็่้๊๋์ฺุู'.replace(' ','')[ord(c)-0xf700] if 0xf700<=ord(c)<=0xf71a else c for c in s)   # font codes to Thai letters, as in build/thai_fix.js
open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..','data')+'/th-reverse.json','w').write(s)
print(len(out), round(len(s)/1e6,1),'MB')
for r in out[:3]: print(r)
