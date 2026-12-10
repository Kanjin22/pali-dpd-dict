#!/bin/bash
# Update the DPD data on this computer: fetch DPD, rebuild everything that depends on it, run the tests and list the words that change.
# Nothing is committed, pushed or published. If any step fails, data/ and build/report/ are put back as they were.
#   build/update_dpd.sh <folder with the 15 book .txt files> [existing dpd-db folder]
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"; books="${1:-}"; src="${2:-}"
[ -d "$books" ] || { echo "ใช้: build/update_dpd.sh <โฟลเดอร์ที่มีไฟล์ .txt ของหนังสือ 15 เล่ม> [โฟลเดอร์ dpd-db]" >&2; exit 1; }
cd "$root"
if [ -n "$(git status --porcelain -- data build/report)" ]; then echo "หยุด: data/ หรือ build/report/ มีการแก้ที่ยังไม่ commit" >&2; exit 1; fi
all=(); while IFS= read -r -d '' f; do all+=("$f"); done < <(find "$books" -maxdepth 2 -name '*.txt' -size +150k -print0)
# สมนฺต. ๒ comes from build/pali-books/sp2.txt (the old file without the lines it repeats at each page join, made by
# build/dedupe_joins.py), so the old one in the folder is left out
files=(); for f in "${all[@]}"; do case "$f" in *'สมนฺตปาสาทิกา ๒'*) ;; *) files+=("$f");; esac; done
[ "${#files[@]}" -eq 14 ] || { echo "หยุด: ต้องพบไฟล์หนังสือ 14 ไฟล์ (นอกจากสมนฺต. ๒) แต่พบ ${#files[@]}" >&2; exit 1; }
tmp="$(mktemp -d)"; cp -R data "$tmp/data"; cp -R build/report "$tmp/report"; done=0
finish() {
  if [ "$done" != 1 ]; then
    rm -rf data build/report; cp -R "$tmp/data" data; cp -R "$tmp/report" build/report
    echo "ไม่สำเร็จ: คืนข้อมูลเดิมแล้ว" >&2
  fi
  rm -rf "$tmp"
}
trap finish EXIT
trap 'exit 130' INT TERM

if [ -z "$src" ]; then
  echo "1/7 ดาวน์โหลด DPD"; src="$tmp/dpd-db"
  git clone -q --depth 1 --filter=blob:none --sparse https://github.com/digitalpalidictionary/dpd-db.git "$src"
  git -C "$src" sparse-checkout set db/backup_tsv db/inflections shared_data/deconstructor
else src="$(cd "$src" && pwd)"; fi
echo "2/7 สร้างข้อมูลคำศัพท์";      python3 build/build_dpd.py "$src"
echo "3/7 สร้างตารางแจกและกฎสนธิ";  python3 build/build_tables.py "$src"
echo "4/7 สร้างรายชื่อคำไทย";        node build/make_thlemmas.js
echo "5/7 สร้างข้อมูลหนังสือ";       node build/build_books.js "${files[@]}" build/pali-books/*.txt build/cst-books/*.txt build/thai-books/*.pages.json build/thai-books/*.suttas.json
echo "6/7 สร้างดัชนีหน้าพระไตรปิฎก"; node --max-old-space-size=8000 build/tipi_concord.js
echo "7/7 รันเทสต์";                 node --test build/tests/*.js > "$tmp/test.log" 2>&1 || { grep -E '^ *not ok|error:|expected:|actual:' "$tmp/test.log" | head -30; exit 1; }
node build/compare_words.js "$tmp/data" data > build/report/dpd-changes.tsv
head -2 build/report/dpd-changes.tsv
done=1
git -C "$src" log -1 --format='DPD: %h %cd' --date=short 2>/dev/null || true
echo "เสร็จ: ดูคำที่เปลี่ยนใน build/report/dpd-changes.tsv แล้วเปลี่ยน VERSION ก่อน commit"
