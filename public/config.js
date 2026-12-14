/**
 * ============================================================================
 * ไฟล์ตั้งค่าระบบ (Configuration)
 * ============================================================================
 * เมื่อพร้อมใช้งานจริง ให้เปลี่ยนค่า LIFF_ID และ GAS_API_URL ด้านล่าง
 * แล้วตั้งค่า DEMO_MODE เป็น false
 */
window.APP_CONFIG = {
  // ใส่ LIFF ID จาก LINE Developers Console (เช่น '2001234567-AbCdEfGh')
  LIFF_ID: '2013163780-mr8nFxl1',

  // ใส่ Web App URL จากการ Deploy Google Apps Script (ลงท้ายด้วย /exec)
  GAS_API_URL: 'https://script.google.com/macros/s/AKfycbxxwo18WptntczOBQXJahnxiPeD1oluytyG6vBzFw3_CB2RHNiRGgk_Tg4nIaIUclYarw/exec',

  // โหมดทดสอบ (true = ทดสอบได้ทันทีโดยไม่ต้องเชื่อมต่อ LINE/Google Sheets)
  // ระบบจะเปิดโหมดทดสอบอัตโนมัติหากยังไม่ได้ใส่ LIFF_ID หรือ GAS_API_URL
  DEMO_MODE: false,

  // ค่าพิกัดเริ่มต้นของโรงงานปูคา (ใช้เป็นค่า fallback และในโหมดทดสอบ)
  // สามารถแก้ไขค่าจริงได้ในชีต "ตั้งค่า" หรือหน้าจัดการของ Admin
    DEFAULT_FACTORY: {
    locationName: 'โรงงานปูคา',
    latitude: 18.7695104,
    longitude: 99.1100928,
    radiusMeters: 100
  }
};
