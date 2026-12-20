/**
 * Google Apps Script Web App Wrapper (สำหรับเผยแพร่เว็บแอปฟรีผ่านบัญชี Google)
 * วิธีใช้:
 * 1. ไปที่ https://script.google.com → กด "โปรเจกต์ใหม่"
 * 2. วางโค้ดนี้ลงในไฟล์ Code.gs
 * 3. กดเครื่องหมาย + สร้างไฟล์ HTML ชื่อ "Index" แล้ววางเนื้อหาจากไฟล์ ใบรับผู้ป่วย_A4_เว็บแอปเดี่ยว.html
 * 4. กด "ทำให้ใช้งานได้" (Deploy) → "การทำให้ใช้งานได้รายการใหม่" → เลือก "เว็บแอป"
 *    - ผู้มีสิทธิ์เข้าถึง: "ทุกคน" (Anyone)
 * 5. คัดลอกลิงก์ Web App ไปเปิดใช้ได้ทุกเครื่องทันที (ข้อมูล Excel อ่านในเบราว์เซอร์เครื่องผู้ใช้เท่านั้น ปลอดภัยตาม PDPA)
 */
function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('ระบบพิมพ์ใบรับผู้ป่วย (6 ใบ/A4)')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
