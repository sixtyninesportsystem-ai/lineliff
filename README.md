# ระบบบันทึกเวลาเข้า-ออกงานผ่าน LINE LIFF + เช็ก GPS (โรงงานปูคา)

ระบบลงเวลาเข้า-ออกงานผ่าน LINE LIFF แยกสิทธิ์ผู้ใช้งาน (`Admin`, `HR`, `ผู้ใช้ทั่วไป`) พร้อมตรวจสอบพิกัด GPS 2 รอบ และบันทึกข้อมูลลง Google Sheets โดยตรงผ่าน Google Apps Script (ใช้งานฟรี)

---

## โครงสร้างไฟล์

```text
├── gas/
│   └── Code.gs          # โค้ดหลังบ้าน Google Apps Script เชื่อม Google Sheets
├── public/
│   ├── index.html       # หน้าเว็บ LINE LIFF (Mobile-First)
│   ├── styles.css       # สไตล์หน้าเว็บ
│   ├── config.js        # ไฟล์ตั้งค่า LIFF_ID, GAS_API_URL และโหมดทดสอบ
│   └── app.js           # โค้ดการทำงาน (LIFF Auth, GPS 2 รอบ, แยกสิทธิ์, รายงาน)
└── README.md            # คู่มือการติดตั้งและใช้งาน
```

---

## สิทธิ์การใช้งานแต่ละบทบาท

| บทบาท | ป้าย Tag | ลงเวลาเข้า-ออก | เช็ก GPS <= 100 ม. | ดูประวัติ/ส่งออก CSV | จัดการพนักงาน & พิกัด GPS |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **ผู้ใช้ทั่วไป** (`User`) | `สถานะ: ผู้ใช้ทั่วไป` | ✅ | ✅ บังคับอยู่ในพื้นที่ | ของตนเอง (วันนี้) | ❌ |
| **HR** (`HR`) | `สถานะ: HR` | ✅ | ยกเว้น (ลงนอกพื้นที่ได้) | ✅ ดูทุกคน + CSV | ❌ |
| **Admin** (`Admin`) | `สถานะ: Admin` | ✅ | ยกเว้น (ลงนอกพื้นที่ได้) | ✅ ดูทุกคน + CSV | ✅ อนุมัติ/เปลี่ยนสิทธิ์/ตั้งพิกัด |

---

## ขั้นตอนการติดตั้งใช้งานจริง

### 1. ตั้งค่า Google Sheets และ Google Apps Script
1. สร้างไฟล์ **Google Sheets** ใหม่ใน Google Drive
2. ไปที่เมนู **ส่วนขยาย (Extensions)** > **Apps Script**
3. ลบโค้ดเดิมใน `Code.gs` แล้วคัดลอกโค้ดทั้งหมดจากไฟล์ `gas/Code.gs` ไปวาง แล้วกด **บันทึก (Ctrl+S)**
4. เลือกฟังก์ชัน `setupSheets` ด้านบน แล้วกด **เรียกใช้ (Run)** 1 ครั้ง (กดอนุญาตสิทธิ์เมื่อ Google ถาม)
   - ระบบจะสร้างชีต 3 หน้าอัตโนมัติ:
     - `บันทึกเวลา` (คอลัมน์หลัก: `timeStamp`, `ชื่อ`, `ประเภท`, พร้อมคอลัมน์เสริม)
     - `พนักงาน` (เก็บ LINE User ID, ชื่อ, สิทธิ์, สถานะ)
     - `ตั้งค่า` (เก็บชื่อสถานที่, ละติจูด, ลองจิจูด, รัศมี 100 เมตร)
5. กดปุ่ม **ทำให้ใช้งานได้ (Deploy)** > **การทำให้ใช้งานได้รายการใหม่ (New deployment)**
   - เลือกประเภท: **เว็บแอป (Web app)**
   - ดำเนินการในฐานะ (Execute as): **ฉัน (Me)**
   - ผู้ที่มีสิทธิ์เข้าถึง (Who has access): **ทุกคน (Anyone)**
   - กด **ทำให้ใช้งานได้ (Deploy)** แล้วคัดลอก **Web App URL** (ลงท้ายด้วย `/exec`) เก็บไว้

> **หมายเหตุ:** ทุกครั้งที่แก้ไขโค้ดใน `Code.gs` ต้องกด Deploy > จัดการการทำให้ใช้งานได้ > เลือก **เวอร์ชันใหม่ (New version)** เพื่อให้ API อัปเดต

---

### 2. นำหน้าเว็บขึ้น GitHub Pages (HTTPS ฟรี)
โปรเจกต์นี้ตั้งค่า GitHub Actions (`.github/workflows/deploy-pages.yml`) ไว้ให้แล้ว เพื่อ Deploy เฉพาะโฟลเดอร์ `public/` ขึ้น GitHub Pages อัตโนมัติ

1. สร้าง Repository ใหม่บน [GitHub](https://github.com/new) (เลือกเป็น **Public** เพื่อให้ใช้ GitHub Pages ฟรี)
2. อัปโหลดไฟล์ทั้งหมดในโปรเจกต์นี้ขึ้น branch `main` (รวมถึงโฟลเดอร์ `.github/`, `public/`, `gas/`):
   - **วิธีที่ 1 (ผ่านหน้าเว็บ GitHub)**: กด **uploading an existing file** แล้วลากไฟล์/โฟลเดอร์ขึ้นไป จากนั้นกด **Commit changes**
   - **วิธีที่ 2 (ผ่าน Git CLI)**:
     ```bash
     git init
     git add .
     git commit -m "Initial LINE LIFF Time Attendance"
     git branch -M main
     git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
     git push -u origin main
     ```
3. ไปที่หน้า Repo บน GitHub > เมนู **Settings** > **Pages** (แถบซ้าย)
4. ตรง **Build and deployment > Source** เลือกเป็น **GitHub Actions**
5. ไปที่แท็บ **Actions** > เลือก Workflow **Deploy LINE LIFF Attendance to GitHub Pages** (หากยังไม่รันอัตโนมัติ ให้กด **Run workflow**)
6. เมื่อขึ้นเครื่องหมายสีเขียว จะได้ URL HTTPS ของหน้าเว็บในรูปแบบ:
   `https://<USERNAME>.github.io/<REPO_NAME>/`

> สามารถนำ URL นี้ไปใส่ในช่อง **Endpoint URL** ของ LINE LIFF ในขั้นตอนที่ 3 ได้เลยครับ

---

### 3. สร้าง LINE LIFF ใน LINE Developers Console
1. เข้า [LINE Developers Console](https://developers.line.biz/console/) เลือก Provider และ **LINE Login Channel** ของคุณ (เชื่อมกับ LINE OA ที่ต้องการ)
2. ไปที่แท็บ **LIFF** > กด **Add**
3. ตั้งค่าดังนี้:
   - **LIFF app name**: `ลงเวลาเข้า-ออกงาน`
   - **Size**: `Full`
   - **Endpoint URL**: ใส่ URL เว็บ HTTPS จากขั้นตอนที่ 2
   - **Scopes**: ติ๊กเลือก `profile` และ `openid`
4. กด **Add** แล้วคัดลอก **LIFF ID** (เช่น `2001234567-AbCdEfGh`) และ **LIFF URL** (`https://liff.line.me/...`) ไปผูกกับ Rich Menu ของ LINE OA

---

### 4. เชื่อมต่อค่าใน `public/config.js`
เปิดไฟล์ `public/config.js` แล้วแก้ไข 3 บรรทัดนี้:

```js
window.APP_CONFIG = {
  LIFF_ID: '2001234567-AbCdEfGh',          // ใส่ LIFF ID จริง
  GAS_API_URL: 'https://script.google.com/macros/s/xxxx/exec', // ใส่ Web App URL จริง
  DEMO_MODE: false,                        // ปิดโหมดทดสอบ
  ...
};
```
จากนั้นอัปโหลด/Deploy โฟลเดอร์ `public/` ขึ้นโฮสต์อีกครั้ง

---

### 5. เริ่มต้นใช้งานครั้งแรก
1. **ผู้ดูแลระบบ (Admin) เปิดลิงก์ LIFF เป็นคนแรก**: เมื่อกรอกชื่อลงทะเบียน ระบบจะตั้งให้คนแรกเป็น **Admin** และอนุมัติอัตโนมัติ
2. เข้าแท็บ **จัดการระบบ** > **ตั้งค่าพิกัด GPS**: เดินไปที่จุดศูนย์กลางของ **โรงงานปูคา** แล้วกดปุ่ม **"ดึงพิกัด GPS ปัจจุบันของฉันมาใส่"** แล้วกดบันทึก (หรือกรอก Lat/Lng จาก Google Maps เองก็ได้)
3. **พนักงานคนอื่นๆ เปิดลิงก์ LIFF**: กรอกชื่อ-แผนกเพื่อลงทะเบียน -> สถานะจะเป็น `รออนุมัติ` -> Admin เข้าแท็บ **จัดการระบบ** เพื่อกดอนุมัติและเลือกสิทธิ์ (`ผู้ใช้ทั่วไป`, `HR`, `Admin`)

---

## การทดสอบในเครื่อง (Demo Mode)
หากยังไม่ได้เชื่อมต่อ LINE LIFF หรือ Google Sheets สามารถเปิดไฟล์ `public/index.html` ผ่านเซิร์ฟเวอร์ในเครื่องได้ทันที โดยแถบ **Demo Mode** ด้านบนจะให้สลับบทบาท (`ผู้ใช้ทั่วไป`, `HR`, `Admin`, `รออนุมัติ`, `พนักงานใหม่`) และจำลองพิกัด GPS (`อยู่ในพื้นที่` / `อยู่นอกพื้นที่`) ได้ครบทุกขั้นตอนตาม Flowchart
