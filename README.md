# พจนานุกรมบาลี (DPD + ไทย)

เว็บแอปพจนานุกรมบาลี พิมพ์บาลีอักษรไทยหรือโรมัน ค้นได้ทั้งคำตั้ง รูปที่แจกวิภัตติแล้ว และค้นจากคำไทย/อังกฤษกลับไปหาบาลี
ติดตั้งลงมือถือและใช้ออฟไลน์ได้

## ขึ้น GitHub Pages
1. สร้าง repo ใหม่ (Public) เช่น `pali-dpd-dict`
2. อัปโหลดไฟล์ทั้งหมดในโฟลเดอร์นี้ รวมโฟลเดอร์ `.github` และไฟล์ `.nojekyll`
   (ใช้ GitHub Desktop สะดวกที่สุด เพราะหน้าเว็บ GitHub ซ่อนไฟล์ที่ขึ้นต้นด้วยจุด)
3. Settings → Pages → Build and deployment → Source เลือก **GitHub Actions**
4. แท็บ Actions → รอ "Deploy" เป็นสีเขียว → ได้ลิงก์ `https://<ชื่อผู้ใช้>.github.io/pali-dpd-dict/`

## นักเรียนติดตั้งลงมือถือ
- iPhone / iPad: เปิดด้วย Safari → ปุ่มแชร์ → "เพิ่มไปยังหน้าจอโฮม"
- Android: เปิดด้วย Chrome → เมนู ⋮ → "ติดตั้งแอป"
- เปิดครั้งแรกควรใช้ Wi-Fi หลังจากนั้นใช้ออฟไลน์ได้

## อัปเดต
- **DPD**: อัตโนมัติทุกวันที่ 1 ของเดือน (หรือกด Actions → Deploy → Run workflow)
- **แก้หน้าเว็บเอง**: แก้ไฟล์ เปลี่ยนค่า `VERSION` ใน `sw.js` แล้ว push — เครื่องนักเรียนจะได้เวอร์ชันใหม่เมื่อเปิดแอปขณะต่อเน็ต
- **พจนานุกรมไทย** (จาก repo pali-dhatu-app ซึ่งเป็น private) สร้างด้วยมือบนเครื่องคุณ:
  ```
  node build/make_thai.js   ../pali-dhatu-app
  node build/make_roots.js  ../pali-dhatu-app
  python3 build/make_reverse.py ../pali-dhatu-app
  ```

## ไฟล์
- `index.html`, `pali.js` — ตัวแอป (แปลงอักษรไทย↔โรมัน, ค้นหา, แจกวิภัตติ)
- `data/dpd-*.json` — ข้อมูลจาก Digital Pāḷi Dictionary (`build/build_dpd.py`)
- `data/th-*.json` — พจนานุกรมบาลี–ไทย 5 เล่ม คำแปลธาตุ และดัชนีคำไทย (จากฐานข้อมูล Pali Dhatu App)
- `sw.js`, `manifest.webmanifest`, `icon*` — ติดตั้งเป็นแอปและใช้ออฟไลน์

## สัญญาอนุญาต
ข้อมูลบาลี–อังกฤษจาก [Digital Pāḷi Dictionary](https://www.dpdict.net) เผยแพร่ภายใต้ CC BY-NC-SA 4.0
— ใช้ได้ฟรี ไม่ใช้เชิงพาณิชย์ ระบุที่มา และเผยแพร่ต่อด้วยเงื่อนไขเดียวกัน
