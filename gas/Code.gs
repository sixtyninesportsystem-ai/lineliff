/**
 * ============================================================================
 * ระบบบันทึกเวลาเข้า-ออกงานผ่าน LINE LIFF + GPS (โรงงานปูคา)
 * Google Apps Script Backend (Code.gs)
 * ============================================================================
 *
 * วิธีติดตั้ง:
 * 1. สร้าง Google Sheets ใหม่
 * 2. ไปที่เมนู ส่วนขยาย (Extensions) > Apps Script
 * 3. วางโค้ดนี้ทั้งหมดลงในไฟล์ Code.gs แล้วกดบันทึก
 * 4. เรียกฟังก์ชัน setupSheets() 1 ครั้ง เพื่อสร้างชีตทั้งหมดอัตโนมัติ
 * 5. กด ทำให้ใช้งานได้ (Deploy) > การทำให้ใช้งานได้รายการใหม่ (New deployment)
 *    - ประเภท: เว็บแอป (Web app)
 *    - ดำเนินการในฐานะ: ฉัน (Me)
 *    - ผู้ที่มีสิทธิ์เข้าถึง: ทุกคน (Anyone)
 * 6. คัดลอก Web App URL ไปใส่ในไฟล์ public/config.js (ตัวแปร GAS_API_URL)
 */

const SHEET_ATTENDANCE = 'บันทึกเวลา';
const SHEET_USERS = 'พนักงาน';
const SHEET_SETTINGS = 'ตั้งค่า';

// ค่าเริ่มต้น (โรงงานปูคา - ตัวอย่างพิกัด สามารถแก้ได้ในชีต "ตั้งค่า" หรือหน้า Admin)
const DEFAULT_SETTINGS = {
  locationName: 'โรงงานปูคา',
  latitude: 18.742900,
  longitude: 99.131900,
  radiusMeters: 100
};

/**
 * สร้างชีตและหัวตารางอัตโนมัติ (รันครั้งแรกหรือเรียกอัตโนมัติเมื่อยังไม่มีชีต)
 */
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. ชีต "บันทึกเวลา"
  let attSheet = ss.getSheetByName(SHEET_ATTENDANCE);
  if (!attSheet) {
    attSheet = ss.insertSheet(SHEET_ATTENDANCE);
    attSheet.appendRow([
      'timeStamp',
      'ชื่อ',
      'ประเภท',
      'LINE User ID',
      'สิทธิ์ผู้ใช้งาน',
      'ระยะทาง (เมตร)',
      'พิกัด GPS',
      'สถานะพื้นที่'
    ]);
    formatHeaderRow_(attSheet, '#06C755');
    attSheet.setFrozenRows(1);
  }

  // 2. ชีต "พนักงาน"
  let userSheet = ss.getSheetByName(SHEET_USERS);
  if (!userSheet) {
    userSheet = ss.insertSheet(SHEET_USERS);
    userSheet.appendRow([
      'LINE User ID',
      'ชื่อพนักงาน',
      'สิทธิ์',          // Admin | HR | User
      'สถานะ',          // approved | pending | disabled
      'แผนก',
      'รูปโปรไฟล์',
      'วันที่ลงทะเบียน'
    ]);
    formatHeaderRow_(userSheet, '#1E293B');
    userSheet.setFrozenRows(1);
  }

  // 3. ชีต "ตั้งค่า"
  let setSheet = ss.getSheetByName(SHEET_SETTINGS);
  if (!setSheet) {
    setSheet = ss.insertSheet(SHEET_SETTINGS);
    setSheet.appendRow(['Key', 'Value', 'คำอธิบาย']);
    setSheet.appendRow(['locationName', DEFAULT_SETTINGS.locationName, 'ชื่อสถานที่ / โรงงาน']);
    setSheet.appendRow(['latitude', DEFAULT_SETTINGS.latitude, 'ละติจูด (Latitude)']);
    setSheet.appendRow(['longitude', DEFAULT_SETTINGS.longitude, 'ลองจิจูด (Longitude)']);
    setSheet.appendRow(['radiusMeters', DEFAULT_SETTINGS.radiusMeters, 'รัศมีที่อนุญาต (เมตร)']);
    formatHeaderRow_(setSheet, '#0F766E');
    setSheet.setFrozenRows(1);
  }

  return { ok: true, message: 'สร้างชีตเรียบร้อยแล้ว' };
}

function formatHeaderRow_(sheet, bgColor) {
  const range = sheet.getRange(1, 1, 1, sheet.getLastColumn());
  range.setBackground(bgColor);
  range.setFontColor('#FFFFFF');
  range.setFontWeight('bold');
  range.setHorizontalAlignment('center');
}

/**
 * จัดการ HTTP GET (สำหรับเช็กสถานะ API หรือดึงข้อมูล)
 */
function doGet(e) {
  try {
    setupSheets();
    const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'health';

    if (action === 'health') {
      return jsonResponse_({
        ok: true,
        service: 'LINE LIFF Time Attendance API',
        timestamp: formatDateTime_(new Date())
      });
    }

    if (action === 'init') {
      const userId = e.parameter.userId || '';
      return jsonResponse_(handleInit_(userId));
    }

    return jsonResponse_({ ok: false, error: 'Unknown GET action: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  }
}

/**
 * จัดการ HTTP POST (รองรับ text/plain เพื่อหลีกเลี่ยง CORS Preflight ในเบราว์เซอร์)
 */
function doPost(e) {
  try {
    setupSheets();
    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const payload = JSON.parse(rawBody);
    const action = payload.action || '';

    switch (action) {
      case 'init':
        return jsonResponse_(handleInit_(payload.userId));

      case 'register':
        return jsonResponse_(handleRegister_(payload));

      case 'checkin':
        return jsonResponse_(handleCheckIn_(payload));

      case 'getLogs':
        return jsonResponse_(handleGetLogs_(payload));

      case 'getUsers':
        return jsonResponse_(handleGetUsers_(payload));

      case 'updateUser':
        return jsonResponse_(handleUpdateUser_(payload));

      case 'updateSettings':
        return jsonResponse_(handleUpdateSettings_(payload));

      default:
        return jsonResponse_({ ok: false, error: 'Unknown action: ' + action });
    }
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  }
}

/**
 * ขั้นตอนที่ 1: ตรวจสอบ LINE User ID + ดึงค่าพิกัดโรงงาน + ประวัติวันนี้ของพนักงาน
 */
function handleInit_(userId) {
  if (!userId) {
    return { ok: false, error: 'ไม่พบ LINE User ID' };
  }

  const settings = getSettings_();
  const user = findUserById_(userId);

  if (!user) {
    return {
      ok: true,
      registered: false,
      user: null,
      settings: settings,
      todayLogs: []
    };
  }

  const todayLogs = getUserTodayLogs_(userId);

  return {
    ok: true,
    registered: true,
    user: user,
    settings: settings,
    todayLogs: todayLogs
  };
}

/**
 * ลงทะเบียนพนักงานใหม่ (สถานะเริ่มต้น: pending รออนุมัติจาก Admin)
 * หมายเหตุ: หากยังไม่มีพนักงานในชีตเลย คนแรกจะถูกตั้งเป็น Admin และอนุมัติอัตโนมัติ
 */
function handleRegister_(payload) {
  const userId = String(payload.userId || '').trim();
  const name = String(payload.name || '').trim();
  const department = String(payload.department || '').trim();
  const pictureUrl = String(payload.pictureUrl || '').trim();

  if (!userId || !name) {
    return { ok: false, error: 'กรุณาระบุชื่อพนักงานและ LINE User ID' };
  }

  const existing = findUserById_(userId);
  if (existing) {
    return { ok: true, user: existing, message: 'พบข้อมูลในระบบแล้ว' };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_USERS);

  // ถ้ายังไม่มีพนักงานในชีตเลย (มีแค่แถวหัวตาราง) ให้คนแรกเป็น Admin อัตโนมัติ
  const isFirstUser = sheet.getLastRow() <= 1;
  const role = isFirstUser ? 'Admin' : 'User';
  const status = isFirstUser ? 'approved' : 'pending';
  const nowStr = formatDateTime_(new Date());

  sheet.appendRow([
    userId,
    name,
    role,
    status,
    department || '-',
    pictureUrl,
    nowStr
  ]);

  return {
    ok: true,
    isFirstUser: isFirstUser,
    user: {
      userId: userId,
      name: name,
      role: role,
      status: status,
      department: department || '-',
      pictureUrl: pictureUrl,
      createdAt: nowStr
    },
    message: isFirstUser
      ? 'ลงทะเบียนผู้ดูแลระบบคนแรกสำเร็จ'
      : 'ส่งคำขอลงทะเบียนเรียบร้อย กรุณารอ Admin อนุมัติ'
  };
}

/**
 * ขั้นตอนที่ 5: บันทึกเวลาลงชีต "บันทึกเวลา"
 * รูปแบบคอลัมน์หลัก: [ timeStamp, "ชื่อ", "เข้างาน" หรือ "ออกงาน" ]
 */
function handleCheckIn_(payload) {
  const userId = String(payload.userId || '').trim();
  const type = String(payload.type || '').trim(); // 'เข้างาน' | 'ออกงาน'
  const lat = Number(payload.latitude);
  const lng = Number(payload.longitude);

  if (!userId || (type !== 'เข้างาน' && type !== 'ออกงาน')) {
    return { ok: false, error: 'ข้อมูลไม่ครบถ้วนหรือไม่ถูกต้อง' };
  }

  const user = findUserById_(userId);
  if (!user || user.status !== 'approved') {
    return { ok: false, error: 'บัญชีของคุณยังไม่ได้รับการอนุมัติใช้งาน' };
  }

  const settings = getSettings_();
  let distance = null;
  let areaStatus = 'ไม่พบพิกัด';

  if (!isNaN(lat) && !isNaN(lng)) {
    distance = Math.round(calculateDistanceMeters_(lat, lng, settings.latitude, settings.longitude));
    areaStatus = distance <= settings.radiusMeters ? 'อยู่ในพื้นที่' : 'อยู่นอกพื้นที่';
  }

  // ตรวจสอบเงื่อนไขซ้ำฝั่งเซิร์ฟเวอร์สำหรับ User ทั่วไป เพื่อป้องกันการบายพาส
  const isPrivileged = user.role === 'Admin' || user.role === 'HR';
  if (!isPrivileged) {
    if (distance === null || distance > settings.radiusMeters) {
      return {
        ok: false,
        code: 'OUT_OF_AREA',
        distance: distance,
        error: 'อยู่นอกพื้นที่ (ระยะห่าง ' + (distance !== null ? distance : '?') + ' เมตร)'
      };
    }
  }

  const now = new Date();
  const timestamp = formatDateTime_(now);
  const coordsStr = (!isNaN(lat) && !isNaN(lng)) ? (lat.toFixed(6) + ', ' + lng.toFixed(6)) : '-';

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const attSheet = ss.getSheetByName(SHEET_ATTENDANCE);

  // บันทึกข้อมูลตามรูปแบบคอลัมน์: [ timeStamp, ชื่อ, ประเภท, ...ข้อมูลเสริม ]
  attSheet.appendRow([
    timestamp,
    user.name,
    type,
    user.userId,
    getRoleLabel_(user.role),
    distance !== null ? distance : '-',
    coordsStr,
    areaStatus
  ]);

  return {
    ok: true,
    message: 'บันทึกเวลาสำเร็จ',
    record: {
      timestamp: timestamp,
      name: user.name,
      type: type,
      distance: distance,
      areaStatus: areaStatus
    }
  };
}

/**
 * ดึงประวัติการลงเวลา (สำหรับ Admin และ HR ดูทั้งหมด, หรือ User ดูของตัวเอง)
 */
function handleGetLogs_(payload) {
  const requester = findUserById_(payload.userId);
  if (!requester || requester.status !== 'approved') {
    return { ok: false, error: 'ไม่มีสิทธิ์เข้าถึงข้อมูล' };
  }

  const canViewAll = requester.role === 'Admin' || requester.role === 'HR';
  const filterDate = String(payload.date || '').trim(); // YYYY-MM-DD (optional)
  const filterSearch = String(payload.search || '').trim().toLowerCase();

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_ATTENDANCE);
  const data = sheet.getDataRange().getValues();
  const logs = [];

  for (let i = data.length - 1; i >= 1; i--) {
    const row = data[i];
    const ts = row[0] instanceof Date ? formatDateTime_(row[0]) : String(row[0] || '');
    const name = String(row[1] || '');
    const type = String(row[2] || '');
    const rowUserId = String(row[3] || '');
    const roleLabel = String(row[4] || '');
    const distance = row[5];
    const coords = String(row[6] || '');
    const areaStatus = String(row[7] || '');

    if (!canViewAll && rowUserId !== requester.userId) continue;
    if (filterDate && !ts.startsWith(filterDate)) continue;
    if (filterSearch && !name.toLowerCase().includes(filterSearch)) continue;

    logs.push({
      timestamp: ts,
      name: name,
      type: type,
      userId: rowUserId,
      roleLabel: roleLabel,
      distance: distance,
      coords: coords,
      areaStatus: areaStatus
    });

    if (logs.length >= 200) break;
  }

  return { ok: true, logs: logs };
}

/**
 * ดึงรายชื่อพนักงานทั้งหมด (เฉพาะ Admin และ HR)
 */
function handleGetUsers_(payload) {
  const requester = findUserById_(payload.userId);
  if (!requester || requester.status !== 'approved' || (requester.role !== 'Admin' && requester.role !== 'HR')) {
    return { ok: false, error: 'ไม่มีสิทธิ์เข้าถึงรายชื่อพนักงาน' };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_USERS);
  const data = sheet.getDataRange().getValues();
  const users = [];

  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (!row[0]) continue;
    users.push({
      userId: String(row[0]),
      name: String(row[1]),
      role: String(row[2] || 'User'),
      status: String(row[3] || 'pending'),
      department: String(row[4] || '-'),
      pictureUrl: String(row[5] || ''),
      createdAt: row[6] instanceof Date ? formatDateTime_(row[6]) : String(row[6] || '')
    });
  }

  return { ok: true, users: users };
}

/**
 * แก้ไขสิทธิ์/สถานะ/ชื่อพนักงาน (เฉพาะ Admin)
 */
function handleUpdateUser_(payload) {
  const requester = findUserById_(payload.userId);
  if (!requester || requester.status !== 'approved' || requester.role !== 'Admin') {
    return { ok: false, error: 'เฉพาะ Admin เท่านั้นที่แก้ไขข้อมูลพนักงานได้' };
  }

  const targetUserId = String(payload.targetUserId || '').trim();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_USERS);
  const data = sheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === targetUserId) {
      const rowNum = i + 1;
      if (payload.name !== undefined) sheet.getRange(rowNum, 2).setValue(String(payload.name).trim());
      if (payload.role !== undefined) sheet.getRange(rowNum, 3).setValue(String(payload.role).trim());
      if (payload.status !== undefined) sheet.getRange(rowNum, 4).setValue(String(payload.status).trim());
      if (payload.department !== undefined) sheet.getRange(rowNum, 5).setValue(String(payload.department).trim());

      return { ok: true, message: 'อัปเดตข้อมูลพนักงานเรียบร้อยแล้ว' };
    }
  }

  return { ok: false, error: 'ไม่พบพนักงานที่ต้องการแก้ไข' };
}

/**
 * อัปเดตพิกัดโรงงานและรัศมี (เฉพาะ Admin)
 */
function handleUpdateSettings_(payload) {
  const requester = findUserById_(payload.userId);
  if (!requester || requester.status !== 'approved' || requester.role !== 'Admin') {
    return { ok: false, error: 'เฉพาะ Admin เท่านั้นที่ตั้งค่าพิกัดได้' };
  }

  const locationName = String(payload.locationName || DEFAULT_SETTINGS.locationName).trim();
  const latitude = Number(payload.latitude);
  const longitude = Number(payload.longitude);
  const radiusMeters = Number(payload.radiusMeters);

  if (isNaN(latitude) || isNaN(longitude) || isNaN(radiusMeters) || radiusMeters <= 0) {
    return { ok: false, error: 'กรุณากรอกพิกัดและรัศมีให้ถูกต้อง' };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_SETTINGS);
  const data = sheet.getDataRange().getValues();

  const updates = {
    locationName: locationName,
    latitude: latitude,
    longitude: longitude,
    radiusMeters: radiusMeters
  };

  for (let i = 1; i < data.length; i++) {
    const key = String(data[i][0]);
    if (updates.hasOwnProperty(key)) {
      sheet.getRange(i + 1, 2).setValue(updates[key]);
    }
  }

  return {
    ok: true,
    message: 'บันทึกการตั้งค่าพิกัดเรียบร้อยแล้ว',
    settings: updates
  };
}

// ============================================================================
// Helper Functions
// ============================================================================

function findUserById_(userId) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_USERS);
  const data = sheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(userId)) {
      return {
        userId: String(data[i][0]),
        name: String(data[i][1]),
        role: String(data[i][2] || 'User'),
        status: String(data[i][3] || 'pending'),
        department: String(data[i][4] || '-'),
        pictureUrl: String(data[i][5] || ''),
        createdAt: data[i][6] instanceof Date ? formatDateTime_(data[i][6]) : String(data[i][6] || '')
      };
    }
  }
  return null;
}

function getSettings_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_SETTINGS);
  const data = sheet.getDataRange().getValues();
  const result = Object.assign({}, DEFAULT_SETTINGS);

  for (let i = 1; i < data.length; i++) {
    const key = String(data[i][0]);
    const val = data[i][1];
    if (key === 'locationName') result.locationName = String(val);
    if (key === 'latitude') result.latitude = Number(val);
    if (key === 'longitude') result.longitude = Number(val);
    if (key === 'radiusMeters') result.radiusMeters = Number(val);
  }
  return result;
}

function getUserTodayLogs_(userId) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_ATTENDANCE);
  const data = sheet.getDataRange().getValues();
  const todayPrefix = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd');
  const logs = [];

  for (let i = data.length - 1; i >= 1; i--) {
    const ts = data[i][0] instanceof Date ? formatDateTime_(data[i][0]) : String(data[i][0] || '');
    const rowUserId = String(data[i][3] || '');
    if (rowUserId === String(userId) && ts.startsWith(todayPrefix)) {
      logs.push({
        timestamp: ts,
        name: String(data[i][1] || ''),
        type: String(data[i][2] || ''),
        areaStatus: String(data[i][7] || '')
      });
    }
  }
  return logs;
}

function getRoleLabel_(role) {
  if (role === 'Admin') return 'Admin';
  if (role === 'HR') return 'HR';
  return 'ผู้ใช้ทั่วไป';
}

function formatDateTime_(date) {
  return Utilities.formatDate(date, 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss');
}

function calculateDistanceMeters_(lat1, lon1, lat2, lon2) {
  const R = 6371000; // รัศมีโลก (เมตร)
  const toRad = function (deg) { return deg * Math.PI / 180; };
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
