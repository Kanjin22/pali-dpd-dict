# -*- coding: utf-8 -*-
"""พจนานุกรม ไทย-บาลี (วัดสวนดอก): the text of its 379 pages -> entries JSON [{h: Thai word, pg: page of the file, p: the Pali}].

  python3 build/sd_extract.py thai-pali-suandok.json /tmp/sd.json
  node build/make_sd.js /tmp/sd.json          # -> data/sd-thai.json, data/th-sd.json

thai-pali-suandok.json is the list of the pages' text that SlideShare keeps in its page of the file
(https://www.slideshare.net/slideshow/pdf-252804114/252804114, __NEXT_DATA__ -> props.pageProps.slideshow.transcript).
One entry is "Thai word  Pali(tag) Pali(tag) …", the Pali often going on over the next lines, a word cut at the line's end:
a line that starts with a Pali word (one with ฺ or ํ, or one with its tag) goes on the entry before. The text writes สระอำ as ํา,
puts a space after a tall letter (เป็ น) and on some lines spaces out every letter (ก า ลํ ก โ ร ติ): mended in norm.
Pages 1-4 are the preface and the abbreviations, page 379 the bibliography.
"""
import json, re, sys
TAGS = r'(?:กิตก์|คุณ\.?|ตัทธิต|นปุํ\.?|นิปาต|ปุํ\.?|อิตฺ\.?|สมาส|สังข\.|สํานวน|สำนวน|อพฺยย\.|อุป\.|อาข\.|อิตฺ\.|ตติยา|[^()\s]{1,8}\.)'
TAG = re.compile(r'\(\s*' + TAGS + r'\s*\)')
THO = re.compile('[ศษซฝฟฮฦฤะัื็่้๊๋์แใไๆ]')
def norm(s):
    s = re.sub(r'([\u0e48-\u0e4b])([\u0e31\u0e34-\u0e3a\u0e47])', r'\2\1', s)          # ผู้ -> ผู้: the vowel goes before the tone mark
    s = re.sub(r'ํ([่้๊๋]?)า', lambda m: m.group(1) + 'ำ', s)
    s = re.sub(r'(?:(?<=\s)|^)(?:[^\s]{1,3} ){3,}[^\s]{1,3}(?=\s|$)', lambda m: m.group(0).replace(' ', ''), s)   # ก า ลํ ก โ ร ติ: letters spaced out
    s = re.sub(r'(?<=[ก-ฮ]) (?=[ะ-ฺ็-์]|\()', '', s) if re.search(r'(?:\S ){5,}', s) else s
    s = re.sub(r'([ปฝฟฬ][ิีึื็่้๊๋์]+) (?=[ก-ฮ])', r'\1', s)          # เป็ น, ปิ ฏก: a space the PDF put after a tall letter
    s = re.sub(r'\(\s*([^()]*?)\s*\)', lambda m: '(' + m.group(1).replace(' ', '') + ')' if TAG.fullmatch('(' + m.group(1).replace(' ', '') + ')') else m.group(0), s)
    return s
def palish(tok):
    core = TAG.sub('', tok)
    return bool(TAG.search(tok)) or 'ฺ' in core or 'ํ' in core or (core and not THO.search(core) and not re.fullmatch(r'[๐-๙,()]+', core))
def entries(T):
  lines = []
  for pi, page in enumerate(T):
      if pi < 4 or pi >= 378: continue
      ls = page.split('\n')[1:]
      for l in ls:
          l = norm(l.strip())
          if l and l != 'Ye': lines.append((pi + 1, l))
  ents, cur = [], None
  for pg, l in lines:
      first = l.split(' ')[0]
      core = first.split('(')[0]
      cont = cur is not None and bool(l.startswith('(') or re.match(r'^[^\s(]*\)', l) or core and not THO.search(core) and (TAG.match(first[len(core):]) or re.search('[\u0e3a\u0e4d]', core)))
      if cont:
          glue = '' if cur['p'] and (not re.search(r'\)$', cur['p']) or re.match(r'^[^\s(]*\)', l)) else ' '
          cur['p'] = (cur['p'] + glue + l).strip(); continue
      # a new entry: Thai headword, then the Pali
      toks = l.split(' ')
      i = len(toks)
      while i > 1 and palish(toks[i - 1]): i -= 1
      if i == len(toks):                                          # no Pali after a space: perhaps glued, อาวุธพระอินทร์อสนิ(ปุํ.)
          m = re.match(r'^(.*[ศษซฝฟฮฦฤะัื็่้๊๋์แใไๆ)])([^ศษซฝฟฮฦฤะัื็่้๊๋์แใไๆ)\s]+\(.*)$', l)
          h, p = (m.group(1), m.group(2)) if m else (l, '')
      else:
          h, p = ' '.join(toks[:i]), ' '.join(toks[i:])
          m = re.match(r'^(.*[ศษซฝฟฮฦฤะัื็่้๊๋์แใไๆ)])([^ศษซฝฟฮฦฤะัื็่้๊๋์แใไๆ)\s]+\(\S*)$', h)
          if m and TAG.search(m.group(2)): h, p = m.group(1), m.group(2) + ' ' + p
      cur = {'h': h.strip(), 'pg': pg, 'p': p.strip()}; ents.append(cur)
  for e in ents:
    e['p'] = re.sub(r'\)(?=[^\s()])', ') ', e['p'])          # ปจฺจุฏฺฐาย(กิตก์)วุฏฺฐาย
  return [e for e in ents if e['p'] and re.search('[ก-ฮ]', e['h'])]


if __name__ == '__main__':
    E = entries(json.load(open(sys.argv[1], encoding='utf-8')))
    json.dump(E, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False)
    print(len(E), 'Thai words')
