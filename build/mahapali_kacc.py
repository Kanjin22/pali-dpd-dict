# -*- coding: utf-8 -*-
"""Thai translation of the Kaccayana suttas from the PDF "Mahapali-suttapatha.pdf" (กัจจายนสุตตปาฐะ, mahapali.com):
{ "<Kaccayana sutta>": { "r": <Rupasiddhi sutta>, "s": "<the sutta>", "t": [<lines: meaning, notes, examples>] } }.

Usage: python3 build/mahapali_kacc.py <Mahapali-suttapatha.pdf> build/thai-books/kacc-mahapali.json   (needs pypdf)

The PDF's fonts give no Unicode: its text is drawn in TIS-620 bytes (0x80 ฐ and 0x90 ญ without the tail, 0x92 a sandhi
mark, 0x93/0x94 quotes), read here from the page's drawing commands. A jump to the right on the same line is a tab (the
columns of an example: word = parts, meaning). The second half of the book is the translation, each sutta headed
"kacc:rupa.sutta"; page heads, section titles and wrapped lines are dropped or joined.
"""
import json,re,sys,logging
logging.disable(logging.CRITICAL)
import pypdf
SPECIAL={0x80:'ฐ',0x90:'ญ',0x92:'',0x93:'“',0x94:'”'}
def ch(b):
    if b in SPECIAL: return SPECIAL[b]
    if b<0x80: return chr(b)
    if 0xA1<=b<=0xFB: return chr(b-0xA0+0x0E00)
    return ''
def unesc(s):
    out=bytearray();i=0
    while i<len(s):
        c=s[i]
        if c=='\\':
            n=s[i+1]
            if n in '01234567':
                j=i+1;k=j
                while k<len(s) and k<j+3 and s[k] in '01234567': k+=1
                out.append(int(s[j:k],8)&255);i=k;continue
            out.append(ord({'n':'\n','r':'\r','t':'\t','b':'\b','f':'\f'}.get(n,n))&255);i+=2;continue
        out.append(ord(c)&255);i+=1
    return ''.join(ch(b) for b in out)
TOK=re.compile(r'\((?:\\.|[^\\)])*\)|\[[^\]]*\]|[-+]?\d*\.?\d+|/[^\s/\[\]()]+|[A-Za-z\'"*]+',re.S)
def page_lines(data):
    lines=[];cur='';stack=[]
    def nl():
        nonlocal cur
        lines.append(cur);cur=''
    for m in TOK.finditer(data):
        t=m.group(0)
        if t[0]=='(' : stack.append(unesc(t[1:-1]));continue
        if t[0]=='[' :
            parts=re.findall(r'\((?:\\.|[^\\)])*\)|[-+]?\d*\.?\d+',t)
            s=''
            for p in parts:
                if p[0]=='(': s+=unesc(p[1:-1])
                elif float(p)<-250: s+=' '
            stack.append(s);continue
        if re.match(r'[-+]?\d*\.?\d+$',t) or t[0]=='/': stack.append(t);continue
        op=t
        if op in('Tj','TJ'): cur+=stack[-1] if stack else ''
        elif op=="'": nl(); cur+=stack[-1] if stack else ''
        elif op in('Td','TD'):
            dx,dy=float(stack[-2]),float(stack[-1])
            if abs(dy)>1: nl()
            elif dx>60 and cur.strip(): cur+='\t'
        elif op=='T*': nl()
        elif op=='Tm': nl()
        elif op=='BT': pass
        elif op=='ET': nl()
        stack=[]
    nl()
    return [l.rstrip() for l in lines if l.strip()]
p=[page_lines(pg.get_contents().get_data().decode('latin1')) for pg in pypdf.PdfReader(sys.argv[1]).pages]
D='๐๑๒๓๔๕๖๗๘๙'; num=lambda s:int(''.join(str(D.index(c)) for c in s))
HEAD=re.compile(r'^([๐-๙]+)\.?\s*:\s*([๐-๙]+)\.?\s*(.*)$')
RUN=re.compile(r'^(กัจจายนสูตรแปล|[๐-๙]\.\S*กัณฑ์\t[๐-๙]+$|กัจจายนสุตตปาฐะ)')
SECT=re.compile(r'^([๐-๙.]+\s*-\s|อิติ\s|ะัะั|-{5,}|คำแปลสูตร)')
start=next(i for i,pg in enumerate(p) if i>5 and any(l.startswith('๑:๑.') for l in pg))
out={};cur=None
for pg in p[start:]:
    if any(l.startswith('สารบัญ') for l in pg[:2]): break
    for l in pg:
        if RUN.match(l) or SECT.match(l): 
            if SECT.match(l): cur=None if l.startswith(('อิติ','-')) else cur
            continue
        m=HEAD.match(l)
        if m:
            k=num(m.group(1)); cur={'r':num(m.group(2)),'s':m.group(3).strip(),'t':[]}; out[k]=cur; continue
        if cur is None: continue
        l=re.sub(r'^เช่น(?=\S)','เช่น ',l)
        t=cur['t']
        # the sutta wrapped to a second line: Pali, before any Thai
        if not t and not re.search(r'[่้๊๋ัืใไศษฝฟฮซ์]',l) and len(l)<40: cur['s']+=' '+l.strip(); continue
        prose=lambda x:'\t' not in x and not x.startswith(('เช่น','(','*'))
        if t and prose(l) and prose(t[-1]) and not re.match(r'^[๐-๙]+[.)]',l) and len(t[-1])>45: t[-1]+=' '+l.strip()
        else: t.append(l)
json.dump(out,open(sys.argv[2],'w',encoding='utf-8'),ensure_ascii=False,indent=0)
print(len(out),'suttas', sum(1 for v in out.values() if v['t']),'with Thai', min(out), max(out))
missing=[k for k in range(1,674) if k not in out];print('missing',missing[:30],len(missing))
