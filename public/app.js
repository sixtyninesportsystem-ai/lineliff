(function () {
  'use strict';

  const CONFIG = window.APP_CONFIG || {};
  const IS_DEMO =
    CONFIG.DEMO_MODE === true ||
    !CONFIG.LIFF_ID ||
    CONFIG.LIFF_ID === 'YOUR_LIFF_ID' ||
    !CONFIG.GAS_API_URL ||
    CONFIG.GAS_API_URL === 'YOUR_GAS_WEB_APP_URL';

  // ==========================================================================
  // Application State
  // ==========================================================================
  const state = {
    isDemo: IS_DEMO,
    demoRole: 'user',
    demoGpsMode: 'in', // 'in' | 'out' | 'real'
    lineProfile: null,
    user: null,
    settings: Object.assign(
      {
        locationName: 'โรงงานปูคา',
        latitude: 18.7429,
        longitude: 99.1319,
        radiusMeters: 100
      },
      CONFIG.DEFAULT_FACTORY || {}
    ),
    gps: {
      latitude: null,
      longitude: null,
      distance: null,
      inArea: false,
      error: null
    },
    pendingActionType: null, // 'เข้างาน' | 'ออกงาน'
    todayLogs: [],
    allLogs: [],
    users: []
  };

  // ==========================================================================
  // Demo Mock Database (Stored in localStorage so changes persist while testing)
  // ==========================================================================
  const DEMO_STORAGE_KEY = 'puka_attendance_demo_v1';

  function createAvatarSvg(label, bg) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="${bg}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="44" font-weight="bold">${label}</text></svg>`;
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }

  function loadDemoDb() {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch (_) {}
    }

    const today = getLocalDateIso(new Date());
    const initial = {
      settings: Object.assign({}, state.settings),
      users: [
        {
          userId: 'U_DEMO_USER',
          name: 'กวาง',
          role: 'User',
          status: 'approved',
          department: 'ฝ่ายผลิต',
          pictureUrl: createAvatarSvg('ก', '#059669'),
          createdAt: today + ' 07:30:00'
        },
        {
          userId: 'U_DEMO_HR',
          name: 'มิ้นท์',
          role: 'HR',
          status: 'approved',
          department: 'ฝ่ายบุคคล (HR)',
          pictureUrl: createAvatarSvg('ม', '#2563eb'),
          createdAt: today + ' 07:30:00'
        },
        {
          userId: 'U_DEMO_ADMIN',
          name: 'ต้น',
          role: 'Admin',
          status: 'approved',
          department: 'ผู้ดูแลระบบ',
          pictureUrl: createAvatarSvg('ต', '#7c3aed'),
          createdAt: today + ' 07:30:00'
        },
        {
          userId: 'U_DEMO_PENDING',
          name: 'บอย',
          role: 'User',
          status: 'pending',
          department: 'คลังสินค้า',
          pictureUrl: createAvatarSvg('บ', '#d97706'),
          createdAt: today + ' 07:45:00'
        }
      ],
      logs: [
        {
          timestamp: today + ' 07:55:12',
          name: 'มิ้นท์',
          type: 'เข้างาน',
          userId: 'U_DEMO_HR',
          roleLabel: 'HR',
          distance: 42,
          coords: '18.743100, 99.132100',
          areaStatus: 'อยู่ในพื้นที่'
        }
      ]
    };
    saveDemoDb(initial);
    return initial;
  }

  function saveDemoDb(db) {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(db));
  }

  // ==========================================================================
  // DOM References
  // ==========================================================================
  const el = {
    demoBar: document.getElementById('demoBar'),
    demoRoleSelect: document.getElementById('demoRoleSelect'),
    demoGpsSelect: document.getElementById('demoGpsSelect'),

    loadingView: document.getElementById('loadingView'),
    loadingText: document.getElementById('loadingText'),
    registerView: document.getElementById('registerView'),
    pendingView: document.getElementById('pendingView'),
    mainApp: document.getElementById('mainApp'),

    regAvatar: document.getElementById('regAvatar'),
    registerForm: document.getElementById('registerForm'),
    regName: document.getElementById('regName'),
    regDept: document.getElementById('regDept'),
    regSubmitBtn: document.getElementById('regSubmitBtn'),

    pendingMessage: document.getElementById('pendingMessage'),
    recheckStatusBtn: document.getElementById('recheckStatusBtn'),

    factoryTitle: document.getElementById('factoryTitle'),
    headerDateShort: document.getElementById('headerDateShort'),
    userAvatar: document.getElementById('userAvatar'),
    userNameDisplay: document.getElementById('userNameDisplay'),
    userRoleTag: document.getElementById('userRoleTag'),
    userDeptDisplay: document.getElementById('userDeptDisplay'),

    liveClock: document.getElementById('liveClock'),
    liveDate: document.getElementById('liveDate'),

    gpsRadiusLabel: document.getElementById('gpsRadiusLabel'),
    gpsStatusBox: document.getElementById('gpsStatusBox'),
    gpsIcon: document.getElementById('gpsIcon'),
    gpsStatusText: document.getElementById('gpsStatusText'),
    gpsDistanceText: document.getElementById('gpsDistanceText'),
    refreshGpsBtn: document.getElementById('refreshGpsBtn'),
    privilegedGpsNote: document.getElementById('privilegedGpsNote'),

    btnCheckIn: document.getElementById('btnCheckIn'),
    btnCheckOut: document.getElementById('btnCheckOut'),
    todayCountBadge: document.getElementById('todayCountBadge'),
    todayLogsList: document.getElementById('todayLogsList'),

    tabAttendance: document.getElementById('tabAttendance'),
    tabReports: document.getElementById('tabReports'),
    tabAdmin: document.getElementById('tabAdmin'),
    navAttendance: document.getElementById('navAttendance'),
    navReports: document.getElementById('navReports'),
    navAdmin: document.getElementById('navAdmin'),

    statTotal: document.getElementById('statTotal'),
    statIn: document.getElementById('statIn'),
    statOut: document.getElementById('statOut'),
    filterDate: document.getElementById('filterDate'),
    filterSearch: document.getElementById('filterSearch'),
    applyFilterBtn: document.getElementById('applyFilterBtn'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    allLogsList: document.getElementById('allLogsList'),

    subtabUsersBtn: document.getElementById('subtabUsersBtn'),
    subtabSettingsBtn: document.getElementById('subtabSettingsBtn'),
    adminUsersSection: document.getElementById('adminUsersSection'),
    adminSettingsSection: document.getElementById('adminSettingsSection'),
    reloadUsersBtn: document.getElementById('reloadUsersBtn'),
    usersList: document.getElementById('usersList'),

    settingsForm: document.getElementById('settingsForm'),
    setLocationName: document.getElementById('setLocationName'),
    setLat: document.getElementById('setLat'),
    setLng: document.getElementById('setLng'),
    setRadius: document.getElementById('setRadius'),
    useCurrentGpsBtn: document.getElementById('useCurrentGpsBtn'),
    saveSettingsBtn: document.getElementById('saveSettingsBtn'),

    confirmModal: document.getElementById('confirmModal'),
    confirmSummary: document.getElementById('confirmSummary'),
    confirmDetails: document.getElementById('confirmDetails'),
    confirmCancelBtn: document.getElementById('confirmCancelBtn'),
    confirmOkBtn: document.getElementById('confirmOkBtn'),

    alertModal: document.getElementById('alertModal'),
    alertIcon: document.getElementById('alertIcon'),
    alertTitle: document.getElementById('alertTitle'),
    alertMessage: document.getElementById('alertMessage'),
    alertCloseBtn: document.getElementById('alertCloseBtn')
  };

  // ==========================================================================
  // Initialization (Step 1: LINE LIFF Auto Login + DB Check)
  // ==========================================================================
  async function bootstrap() {
    startClock();
    bindEvents();

    if (state.isDemo) {
      el.demoBar.classList.remove('hidden');
      await initDemoSession();
    } else {
      await initLiveLiffSession();
    }
  }

  async function initLiveLiffSession() {
    showView('loading', 'กำลังเชื่อมต่อ LINE LIFF...');
    try {
      await liff.init({ liffId: CONFIG.LIFF_ID });
      if (!liff.isLoggedIn()) {
        liff.login();
        return;
      }

      const profile = await liff.getProfile();
      state.lineProfile = {
        userId: profile.userId,
        displayName: profile.displayName,
        pictureUrl: profile.pictureUrl || createAvatarSvg(profile.displayName.charAt(0) || 'U', '#06c755')
      };

      await loadUserAndAppState();
    } catch (err) {
      showView('loading', 'เชื่อมต่อ LINE LIFF ไม่สำเร็จ: ' + (err.message || err));
    }
  }

  async function initDemoSession() {
    showView('loading', 'กำลังเปิดโหมดทดสอบ...');
    const roleKey = state.demoRole;
    const map = {
      user: { userId: 'U_DEMO_USER', displayName: 'กวาง', pictureUrl: createAvatarSvg('ก', '#059669') },
      hr: { userId: 'U_DEMO_HR', displayName: 'มิ้นท์', pictureUrl: createAvatarSvg('ม', '#2563eb') },
      admin: { userId: 'U_DEMO_ADMIN', displayName: 'ต้น', pictureUrl: createAvatarSvg('ต', '#7c3aed') },
      pending: { userId: 'U_DEMO_PENDING', displayName: 'บอย', pictureUrl: createAvatarSvg('บ', '#d97706') },
      unregistered: { userId: 'U_DEMO_NEW_' + Date.now().toString().slice(-4), displayName: 'พนักงานใหม่', pictureUrl: createAvatarSvg('ใ', '#0f766e') }
    };

    state.lineProfile = map[roleKey] || map.user;
    await loadUserAndAppState();
  }

  async function loadUserAndAppState() {
    showView('loading', 'กำลังตรวจสอบข้อมูลพนักงาน...');
    const res = await apiCall({
      action: 'init',
      userId: state.lineProfile.userId
    });

    if (!res.ok) {
      showAlert('เกิดข้อผิดพลาด', res.error || 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้', 'danger');
      return;
    }

    if (res.settings) {
      state.settings = res.settings;
    }

    if (!res.registered || !res.user) {
      el.regAvatar.src = state.lineProfile.pictureUrl;
      el.regName.value = state.lineProfile.displayName || '';
      el.regDept.value = '';
      showView('register');
      return;
    }

    state.user = res.user;
    state.todayLogs = res.todayLogs || [];

    if (state.user.status === 'pending') {
      el.pendingMessage.textContent = `สวัสดีคุณ ${state.user.name} บัญชีของคุณกำลังรอ Admin อนุมัติสิทธิ์เข้าใช้งาน`;
      showView('pending');
      return;
    }

    if (state.user.status === 'disabled') {
      el.pendingMessage.textContent = `บัญชีของคุณ ${state.user.name} ถูกระงับการใช้งาน กรุณาติดต่อ Admin`;
      showView('pending');
      return;
    }

    renderMainApp();
    showView('main');
    switchTab('tabAttendance');

    // ขั้นตอนที่ 2: เช็กพิกัด GPS รอบที่ 1 ทันทีเมื่อเข้าหน้าแรก
    await checkGpsStatus();
  }

  // ==========================================================================
  // Render Main UI (Step 1 Profile & Role Tag + Navigation)
  // ==========================================================================
  function renderMainApp() {
    const u = state.user;
    const roleLabel = getRoleLabel(u.role);
    const roleClass = getRoleClass(u.role);

    el.factoryTitle.textContent = `ระบบลงเวลา ${state.settings.locationName}`;
    el.userAvatar.src = u.pictureUrl || state.lineProfile.pictureUrl;
    el.userNameDisplay.textContent = u.name;
    el.userRoleTag.textContent = `สถานะ: ${roleLabel}`;
    el.userRoleTag.className = `role-tag ${roleClass}`;
    el.userDeptDisplay.textContent = `แผนก: ${u.department || '-'}`;

    el.gpsRadiusLabel.textContent = `รัศมีไม่เกิน ${state.settings.radiusMeters} เมตร`;

    // แสดง/ซ่อนเมนูตามสิทธิ์ (Admin, HR, User)
    const isAdmin = u.role === 'Admin';
    const isHR = u.role === 'HR';
    const isPrivileged = isAdmin || isHR;

    el.navReports.classList.toggle('hidden', !isPrivileged);
    el.navAdmin.classList.toggle('hidden', !isAdmin);
    el.privilegedGpsNote.classList.toggle('hidden', !isPrivileged);

    renderTodayLogs();
    populateSettingsForm();
  }

  function renderTodayLogs() {
    el.todayCountBadge.textContent = `${state.todayLogs.length} รายการ`;
    if (!state.todayLogs.length) {
      el.todayLogsList.innerHTML = '<div class="empty-state">ยังไม่มีรายการลงเวลาวันนี้</div>';
      return;
    }

    el.todayLogsList.innerHTML = state.todayLogs
      .map((item) => {
        const isIn = item.type === 'เข้างาน';
        const timePart = item.timestamp.split(' ')[1] || item.timestamp;
        return `
          <div class="log-item">
            <div>
              <div class="log-main">${escapeHtml(item.type)} เวลา ${escapeHtml(timePart.slice(0, 5))} น.</div>
              <div class="log-sub">${escapeHtml(item.timestamp)} · ${escapeHtml(item.areaStatus || '')}</div>
            </div>
            <span class="log-badge ${isIn ? 'in' : 'out'}">${escapeHtml(item.type)}</span>
          </div>
        `;
      })
      .join('');
  }

  // ==========================================================================
  // Step 2 & Step 3: GPS Geofencing
  // ==========================================================================
  function getCurrentCoordinates() {
    return new Promise((resolve, reject) => {
      // โหมดทดสอบจำลองพิกัด GPS
      if (state.isDemo && state.demoGpsMode !== 'real') {
        const baseLat = Number(state.settings.latitude);
        const baseLng = Number(state.settings.longitude);
        if (state.demoGpsMode === 'in') {
          // ห่างประมาณ ~35 เมตร
          resolve({ latitude: baseLat + 0.00025, longitude: baseLng + 0.0002 });
        } else {
          // ห่างประมาณ ~240 เมตร
          resolve({ latitude: baseLat + 0.0018, longitude: baseLng + 0.0014 });
        }
        return;
      }

      if (!navigator.geolocation) {
        reject(new Error('อุปกรณ์นี้ไม่รองรับ GPS'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude
          });
        },
        (err) => {
          let msg = 'ไม่สามารถดึงพิกัด GPS ได้';
          if (err.code === 1) msg = 'กรุณาอนุญาตการเข้าถึงตำแหน่ง (Location)';
          if (err.code === 2) msg = 'ไม่พบสัญญาณ GPS';
          if (err.code === 3) msg = 'หมดเวลาในการค้นหาพิกัด GPS';
          reject(new Error(msg));
        },
        {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 0
        }
      );
    });
  }

  async function checkGpsStatus() {
    el.gpsStatusBox.className = 'gps-status-box loading';
    el.gpsIcon.textContent = '📡';
    el.gpsStatusText.textContent = 'กำลังตรวจสอบพิกัด...';
    el.gpsDistanceText.textContent = `เทียบกับพิกัด ${state.settings.locationName}`;

    try {
      const coords = await getCurrentCoordinates();
      const distance = Math.round(
        calculateDistanceMeters(
          coords.latitude,
          coords.longitude,
          Number(state.settings.latitude),
          Number(state.settings.longitude)
        )
      );
      const inArea = distance <= Number(state.settings.radiusMeters);

      state.gps = {
        latitude: coords.latitude,
        longitude: coords.longitude,
        distance: distance,
        inArea: inArea,
        error: null
      };

      if (inArea) {
        el.gpsStatusBox.className = 'gps-status-box in-area';
        el.gpsIcon.textContent = '✅';
        el.gpsStatusText.textContent = 'อยู่ในพื้นที่';
        el.gpsDistanceText.textContent = `ห่างจาก${state.settings.locationName} ${distance} เมตร (ไม่เกิน ${state.settings.radiusMeters} ม.)`;
      } else {
        el.gpsStatusBox.className = 'gps-status-box out-area';
        el.gpsIcon.textContent = '🚫';
        el.gpsStatusText.textContent = 'อยู่นอกพื้นที่';
        el.gpsDistanceText.textContent = `ห่างจาก${state.settings.locationName} ${distance} เมตร (เกิน ${state.settings.radiusMeters} ม.)`;
      }

      return state.gps;
    } catch (err) {
      state.gps = {
        latitude: null,
        longitude: null,
        distance: null,
        inArea: false,
        error: err.message
      };
      el.gpsStatusBox.className = 'gps-status-box out-area';
      el.gpsIcon.textContent = '⚠️';
      el.gpsStatusText.textContent = 'ไม่สามารถระบุตำแหน่งได้';
      el.gpsDistanceText.textContent = err.message;
      return state.gps;
    }
  }

  /**
   * ขั้นตอนที่ 3: เมื่อกดปุ่ม [เข้างาน] หรือ [ออกงาน]
   * ระบบจะเช็กพิกัด GPS ซ้ำอีกครั้งทันที
   */
  async function handleAttendanceButtonClick(type) {
    setAttendanceButtonsDisabled(true);
    try {
      const gpsResult = await checkGpsStatus();
      const isPrivileged = state.user.role === 'Admin' || state.user.role === 'HR';

      // เงื่อนไขสำหรับ Tag: ผู้ใช้ทั่วไป (ต้องอยู่ในพื้นที่ <= 100 เมตร)
      if (!isPrivileged) {
        if (gpsResult.error) {
          showAlert('ไม่สามารถเช็กพิกัดได้', gpsResult.error, 'danger');
          return;
        }
        if (!gpsResult.inArea) {
          showAlert(
            'อยู่นอกพื้นที่',
            `ระยะห่างจาก${state.settings.locationName} ${gpsResult.distance} เมตร (เกิน ${state.settings.radiusMeters} เมตร) ไม่สามารถบันทึกเวลาได้`,
            'danger'
          );
          return;
        }
      }

      // ขั้นตอนที่ 4: เปิดหน้าทวนข้อมูลก่อนบันทึก
      openConfirmModal(type);
    } finally {
      setAttendanceButtonsDisabled(false);
    }
  }

  function openConfirmModal(type) {
    state.pendingActionType = type;
    const now = new Date();
    const hhmm = formatTimeHHMM(now);
    const dateThai = formatThaiDate(now);

    el.confirmSummary.textContent = `${type} เวลา ${hhmm} น.`;
    el.confirmSummary.className = 'modal-highlight' + (type === 'ออกงาน' ? ' checkout' : '');

    const areaText = state.gps.distance !== null
      ? `${state.gps.inArea ? 'อยู่ในพื้นที่' : 'อยู่นอกพื้นที่'} (${state.gps.distance} เมตร)`
      : 'ไม่พบพิกัด (บันทึกด้วยสิทธิ์พิเศษ)';

    el.confirmDetails.textContent = `${state.user.name} (${getRoleLabel(state.user.role)}) · ${dateThai} · ${areaText}`;
    el.confirmModal.classList.remove('hidden');
  }

  /**
   * ขั้นตอนที่ 5: กด [ตกลง] -> บันทึกข้อมูลลง Google Sheets หน้า "บันทึกเวลา"
   */
  async function handleConfirmSubmit() {
    if (!state.pendingActionType) return;

    el.confirmOkBtn.disabled = true;
    el.confirmOkBtn.textContent = 'กำลังบันทึก...';

    try {
      const res = await apiCall({
        action: 'checkin',
        userId: state.user.userId,
        type: state.pendingActionType,
        latitude: state.gps.latitude,
        longitude: state.gps.longitude
      });

      el.confirmModal.classList.add('hidden');

      if (!res.ok) {
        showAlert(res.code === 'OUT_OF_AREA' ? 'อยู่นอกพื้นที่' : 'บันทึกไม่สำเร็จ', res.error || 'กรุณาลองใหม่อีกครั้ง', 'danger');
        return;
      }

      if (res.record) {
        state.todayLogs.unshift(res.record);
        renderTodayLogs();
      }

      showAlert(
        'บันทึกเวลาสำเร็จ',
        `${res.record.name} · ${res.record.type} (${res.record.timestamp})`,
        'success'
      );
    } finally {
      el.confirmOkBtn.disabled = false;
      el.confirmOkBtn.textContent = 'ตกลง';
      state.pendingActionType = null;
    }
  }

  // ==========================================================================
  // HR & Admin: Reports Tab
  // ==========================================================================
  async function loadReports() {
    el.allLogsList.innerHTML = '<div class="empty-state">กำลังโหลดประวัติการลงเวลา...</div>';
    const res = await apiCall({
      action: 'getLogs',
      userId: state.user.userId,
      date: el.filterDate.value,
      search: el.filterSearch.value.trim()
    });

    if (!res.ok) {
      el.allLogsList.innerHTML = `<div class="empty-state">${escapeHtml(res.error || 'โหลดข้อมูลไม่สำเร็จ')}</div>`;
      return;
    }

    state.allLogs = res.logs || [];
    const total = state.allLogs.length;
    const countIn = state.allLogs.filter((l) => l.type === 'เข้างาน').length;
    const countOut = state.allLogs.filter((l) => l.type === 'ออกงาน').length;

    el.statTotal.textContent = total;
    el.statIn.textContent = countIn;
    el.statOut.textContent = countOut;

    if (!total) {
      el.allLogsList.innerHTML = '<div class="empty-state">ไม่พบรายการลงเวลาตามเงื่อนไขที่เลือก</div>';
      return;
    }

    el.allLogsList.innerHTML = state.allLogs
      .map((item) => {
        const isIn = item.type === 'เข้างาน';
        const distText = item.distance !== '-' && item.distance !== null && item.distance !== undefined
          ? `${item.distance} ม.`
          : '-';
        return `
          <div class="log-item">
            <div>
              <div class="log-main">${escapeHtml(item.name)} <span style="font-weight:400; color:#64748b;">(${escapeHtml(item.roleLabel || '-')})</span></div>
              <div class="log-sub">${escapeHtml(item.timestamp)} · ${escapeHtml(item.areaStatus || '-')} (${escapeHtml(distText)})</div>
            </div>
            <span class="log-badge ${isIn ? 'in' : 'out'}">${escapeHtml(item.type)}</span>
          </div>
        `;
      })
      .join('');
  }

  function exportLogsToCsv() {
    if (!state.allLogs.length) {
      showAlert('ไม่มีข้อมูล', 'ไม่มีรายการสำหรับส่งออก CSV', 'danger');
      return;
    }

    const headers = ['timeStamp', 'ชื่อ', 'ประเภท', 'สิทธิ์ผู้ใช้งาน', 'ระยะทาง (เมตร)', 'สถานะพื้นที่', 'พิกัด GPS'];
    const rows = state.allLogs.map((l) => [
      l.timestamp,
      l.name,
      l.type,
      l.roleLabel || '',
      l.distance ?? '',
      l.areaStatus || '',
      l.coords || ''
    ]);

    const csvLines = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');

    // ใส่ UTF-8 BOM เพื่อให้เปิดภาษาไทยใน Excel ได้ไม่เพี้ยน
    const blob = new Blob(['\uFEFF' + csvLines], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance_${el.filterDate.value || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ==========================================================================
  // Admin: User Management & GPS Settings
  // ==========================================================================
  async function loadUsersList() {
    el.usersList.innerHTML = '<div class="empty-state">กำลังโหลดรายชื่อพนักงาน...</div>';
    const res = await apiCall({
      action: 'getUsers',
      userId: state.user.userId
    });

    if (!res.ok) {
      el.usersList.innerHTML = `<div class="empty-state">${escapeHtml(res.error || 'โหลดรายชื่อไม่สำเร็จ')}</div>`;
      return;
    }

    state.users = res.users || [];
    if (!state.users.length) {
      el.usersList.innerHTML = '<div class="empty-state">ยังไม่มีข้อมูลพนักงาน</div>';
      return;
    }

    // เรียงรออนุมัติไว้ด้านบนสุด
    const sorted = [...state.users].sort((a, b) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (b.status === 'pending' && a.status !== 'pending') return 1;
      return 0;
    });

    el.usersList.innerHTML = sorted
      .map((u) => {
        const statusText = u.status === 'approved' ? 'อนุมัติแล้ว' : u.status === 'pending' ? 'รออนุมัติ' : 'ระงับใช้งาน';
        return `
          <div class="user-row" data-uid="${escapeHtml(u.userId)}">
            <div class="user-row-top">
              <div>
                <div class="log-main">${escapeHtml(u.name)}</div>
                <div class="log-sub">แผนก: ${escapeHtml(u.department || '-')} · ID: ${escapeHtml(u.userId.slice(0, 12))}...</div>
              </div>
              <span class="status-pill ${escapeHtml(u.status)}">${statusText}</span>
            </div>
            <div class="user-row-actions">
              <select class="form-select user-role-select" style="padding: 6px 8px; font-size: 12px;">
                <option value="User" ${u.role === 'User' ? 'selected' : ''}>ผู้ใช้ทั่วไป</option>
                <option value="HR" ${u.role === 'HR' ? 'selected' : ''}>HR</option>
                <option value="Admin" ${u.role === 'Admin' ? 'selected' : ''}>Admin</option>
              </select>
              <select class="form-select user-status-select" style="padding: 6px 8px; font-size: 12px;">
                <option value="approved" ${u.status === 'approved' ? 'selected' : ''}>อนุมัติแล้ว</option>
                <option value="pending" ${u.status === 'pending' ? 'selected' : ''}>รออนุมัติ</option>
                <option value="disabled" ${u.status === 'disabled' ? 'selected' : ''}>ระงับใช้งาน</option>
              </select>
              <button class="btn btn-primary btn-sm save-user-btn" type="button">บันทึก</button>
            </div>
          </div>
        `;
      })
      .join('');

    el.usersList.querySelectorAll('.save-user-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const row = btn.closest('.user-row');
        const targetUserId = row.dataset.uid;
        const role = row.querySelector('.user-role-select').value;
        const status = row.querySelector('.user-status-select').value;

        btn.disabled = true;
        btn.textContent = '...';
        const upd = await apiCall({
          action: 'updateUser',
          userId: state.user.userId,
          targetUserId,
          role,
          status
        });
        btn.disabled = false;
        btn.textContent = 'บันทึก';

        if (!upd.ok) {
          showAlert('อัปเดตไม่สำเร็จ', upd.error || 'เกิดข้อผิดพลาด', 'danger');
          return;
        }
        showAlert('อัปเดตสำเร็จ', 'บันทึกสิทธิ์และสถานะพนักงานเรียบร้อยแล้ว', 'success');
        await loadUsersList();
      });
    });
  }

  function populateSettingsForm() {
    el.setLocationName.value = state.settings.locationName || 'โรงงานปูคา';
    el.setLat.value = state.settings.latitude;
    el.setLng.value = state.settings.longitude;
    el.setRadius.value = state.settings.radiusMeters || 100;
  }

  // ==========================================================================
  // API Layer (Supports both Live Google Apps Script and Local Demo Mode)
  // ==========================================================================
  async function apiCall(payload) {
    if (state.isDemo) {
      return mockApiCall(payload);
    }

    try {
      // ส่งเป็น text/plain เพื่อไม่ให้เบราว์เซอร์ส่ง CORS preflight (OPTIONS) ไปยัง GAS
      const resp = await fetch(CONFIG.GAS_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      return await resp.json();
    } catch (err) {
      return { ok: false, error: 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ: ' + err.message };
    }
  }

  function mockApiCall(payload) {
    const db = loadDemoDb();
    const today = getLocalDateIso(new Date());

    switch (payload.action) {
      case 'init': {
        const user = db.users.find((u) => u.userId === payload.userId) || null;
        const todayLogs = user
          ? db.logs.filter((l) => l.userId === user.userId && l.timestamp.startsWith(today))
          : [];
        return {
          ok: true,
          registered: !!user,
          user,
          settings: db.settings,
          todayLogs
        };
      }

      case 'register': {
        const existing = db.users.find((u) => u.userId === payload.userId);
        if (existing) return { ok: true, user: existing };
        const newUser = {
          userId: payload.userId,
          name: payload.name,
          role: 'User',
          status: 'pending',
          department: payload.department || '-',
          pictureUrl: payload.pictureUrl || createAvatarSvg(payload.name.charAt(0) || 'U', '#06c755'),
          createdAt: formatDateTimeFull(new Date())
        };
        db.users.push(newUser);
        saveDemoDb(db);
        return { ok: true, user: newUser, message: 'ส่งคำขอลงทะเบียนเรียบร้อย กรุณารอ Admin อนุมัติ' };
      }

      case 'checkin': {
        const user = db.users.find((u) => u.userId === payload.userId);
        if (!user || user.status !== 'approved') {
          return { ok: false, error: 'บัญชีของคุณยังไม่ได้รับการอนุมัติ' };
        }
        const lat = Number(payload.latitude);
        const lng = Number(payload.longitude);
        const distance = (!isNaN(lat) && !isNaN(lng))
          ? Math.round(calculateDistanceMeters(lat, lng, db.settings.latitude, db.settings.longitude))
          : null;
        const areaStatus = distance !== null
          ? (distance <= db.settings.radiusMeters ? 'อยู่ในพื้นที่' : 'อยู่นอกพื้นที่')
          : 'ไม่พบพิกัด';

        if (user.role === 'User' && (distance === null || distance > db.settings.radiusMeters)) {
          return { ok: false, code: 'OUT_OF_AREA', error: 'อยู่นอกพื้นที่' };
        }

        const record = {
          timestamp: formatDateTimeFull(new Date()),
          name: user.name,
          type: payload.type,
          userId: user.userId,
          roleLabel: getRoleLabel(user.role),
          distance: distance !== null ? distance : '-',
          coords: (!isNaN(lat) && !isNaN(lng)) ? `${lat.toFixed(6)}, ${lng.toFixed(6)}` : '-',
          areaStatus
        };
        db.logs.unshift(record);
        saveDemoDb(db);
        return { ok: true, message: 'บันทึกเวลาสำเร็จ', record };
      }

      case 'getLogs': {
        let logs = [...db.logs];
        if (payload.date) {
          logs = logs.filter((l) => l.timestamp.startsWith(payload.date));
        }
        if (payload.search) {
          const q = payload.search.toLowerCase();
          logs = logs.filter((l) => l.name.toLowerCase().includes(q));
        }
        return { ok: true, logs };
      }

      case 'getUsers': {
        return { ok: true, users: db.users };
      }

      case 'updateUser': {
        const target = db.users.find((u) => u.userId === payload.targetUserId);
        if (!target) return { ok: false, error: 'ไม่พบพนักงาน' };
        if (payload.role) target.role = payload.role;
        if (payload.status) target.status = payload.status;
        saveDemoDb(db);
        return { ok: true };
      }

      case 'updateSettings': {
        db.settings = {
          locationName: payload.locationName,
          latitude: Number(payload.latitude),
          longitude: Number(payload.longitude),
          radiusMeters: Number(payload.radiusMeters)
        };
        saveDemoDb(db);
        return { ok: true, settings: db.settings };
      }

      default:
        return { ok: false, error: 'Unknown demo action' };
    }
  }

  // ==========================================================================
  // Event Bindings
  // ==========================================================================
  function bindEvents() {
    // Demo controls
    el.demoRoleSelect.addEventListener('change', async (e) => {
      state.demoRole = e.target.value;
      await initDemoSession();
    });

    el.demoGpsSelect.addEventListener('change', async (e) => {
      state.demoGpsMode = e.target.value;
      if (!el.mainApp.classList.contains('hidden')) {
        await checkGpsStatus();
      }
    });

    // Registration form
    el.registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = el.regName.value.trim();
      const department = el.regDept.value.trim();
      if (!name) return;

      el.regSubmitBtn.disabled = true;
      el.regSubmitBtn.textContent = 'กำลังส่งคำขอ...';

      const res = await apiCall({
        action: 'register',
        userId: state.lineProfile.userId,
        name,
        department,
        pictureUrl: state.lineProfile.pictureUrl
      });

      el.regSubmitBtn.disabled = false;
      el.regSubmitBtn.textContent = 'ส่งคำขอลงทะเบียน';

      if (!res.ok) {
        showAlert('ลงทะเบียนไม่สำเร็จ', res.error || 'กรุณาลองใหม่', 'danger');
        return;
      }

      await loadUserAndAppState();
    });

    el.recheckStatusBtn.addEventListener('click', () => loadUserAndAppState());

    // GPS & Attendance buttons
    el.refreshGpsBtn.addEventListener('click', () => checkGpsStatus());
    el.btnCheckIn.addEventListener('click', () => handleAttendanceButtonClick('เข้างาน'));
    el.btnCheckOut.addEventListener('click', () => handleAttendanceButtonClick('ออกงาน'));

    // Confirmation modal (Step 4)
    el.confirmCancelBtn.addEventListener('click', () => {
      state.pendingActionType = null;
      el.confirmModal.classList.add('hidden');
    });
    el.confirmOkBtn.addEventListener('click', handleConfirmSubmit);

    // Alert modal
    el.alertCloseBtn.addEventListener('click', () => {
      el.alertModal.classList.add('hidden');
    });

    // Bottom Navigation
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Reports filters & export
    el.filterDate.value = getLocalDateIso(new Date());
    el.applyFilterBtn.addEventListener('click', loadReports);
    el.exportCsvBtn.addEventListener('click', exportLogsToCsv);

    // Admin subtabs
    el.subtabUsersBtn.addEventListener('click', () => {
      el.subtabUsersBtn.classList.add('active');
      el.subtabSettingsBtn.classList.remove('active');
      el.adminUsersSection.classList.remove('hidden');
      el.adminSettingsSection.classList.add('hidden');
      loadUsersList();
    });

    el.subtabSettingsBtn.addEventListener('click', () => {
      el.subtabSettingsBtn.classList.add('active');
      el.subtabUsersBtn.classList.remove('active');
      el.adminSettingsSection.classList.remove('hidden');
      el.adminUsersSection.classList.add('hidden');
      populateSettingsForm();
    });

    el.reloadUsersBtn.addEventListener('click', loadUsersList);

    el.useCurrentGpsBtn.addEventListener('click', async () => {
      el.useCurrentGpsBtn.disabled = true;
      el.useCurrentGpsBtn.textContent = 'กำลังดึงพิกัด...';
      try {
        const coords = await getCurrentCoordinates();
        el.setLat.value = coords.latitude.toFixed(6);
        el.setLng.value = coords.longitude.toFixed(6);
      } catch (err) {
        showAlert('ดึงพิกัดไม่สำเร็จ', err.message, 'danger');
      } finally {
        el.useCurrentGpsBtn.disabled = false;
        el.useCurrentGpsBtn.textContent = '📍 ดึงพิกัด GPS ปัจจุบันของฉันมาใส่';
      }
    });

    el.settingsForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      el.saveSettingsBtn.disabled = true;
      el.saveSettingsBtn.textContent = 'กำลังบันทึก...';

      const res = await apiCall({
        action: 'updateSettings',
        userId: state.user.userId,
        locationName: el.setLocationName.value.trim(),
        latitude: Number(el.setLat.value),
        longitude: Number(el.setLng.value),
        radiusMeters: Number(el.setRadius.value)
      });

      el.saveSettingsBtn.disabled = false;
      el.saveSettingsBtn.textContent = 'บันทึกการตั้งค่าพิกัด';

      if (!res.ok) {
        showAlert('บันทึกไม่สำเร็จ', res.error || 'เกิดข้อผิดพลาด', 'danger');
        return;
      }

      state.settings = res.settings;
      el.factoryTitle.textContent = `ระบบลงเวลา ${state.settings.locationName}`;
      el.gpsRadiusLabel.textContent = `รัศมีไม่เกิน ${state.settings.radiusMeters} เมตร`;
      showAlert('บันทึกสำเร็จ', 'อัปเดตพิกัดและรัศมีเรียบร้อยแล้ว', 'success');
      await checkGpsStatus();
    });
  }

  // ==========================================================================
  // View / Tab / Modal Helpers
  // ==========================================================================
  function showView(name, loadingMsg) {
    el.loadingView.classList.toggle('hidden', name !== 'loading');
    el.registerView.classList.toggle('hidden', name !== 'register');
    el.pendingView.classList.toggle('hidden', name !== 'pending');
    el.mainApp.classList.toggle('hidden', name !== 'main');
    if (loadingMsg) el.loadingText.textContent = loadingMsg;
  }

  function switchTab(tabId) {
    [el.tabAttendance, el.tabReports, el.tabAdmin].forEach((tab) => {
      tab.classList.toggle('hidden', tab.id !== tabId);
    });
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });

    if (tabId === 'tabReports') loadReports();
    if (tabId === 'tabAdmin') loadUsersList();
  }

  function showAlert(title, message, type) {
    el.alertTitle.textContent = title;
    el.alertMessage.textContent = message;
    el.alertIcon.className = 'modal-icon ' + (type === 'danger' ? 'danger' : 'success');
    el.alertIcon.textContent = type === 'danger' ? '🚫' : '✅';
    el.alertModal.classList.remove('hidden');
  }

  function setAttendanceButtonsDisabled(disabled) {
    el.btnCheckIn.disabled = disabled;
    el.btnCheckOut.disabled = disabled;
  }

  // ==========================================================================
  // Utility Functions
  // ==========================================================================
  function startClock() {
    const tick = () => {
      const now = new Date();
      el.liveClock.textContent = formatTimeHHMMSS(now);
      el.liveDate.textContent = formatThaiDate(now);
      el.headerDateShort.textContent = formatShortDate(now);
    };
    tick();
    setInterval(tick, 1000);
  }

  function getRoleLabel(role) {
    if (role === 'Admin') return 'Admin';
    if (role === 'HR') return 'HR';
    return 'ผู้ใช้ทั่วไป';
  }

  function getRoleClass(role) {
    if (role === 'Admin') return 'role-admin';
    if (role === 'HR') return 'role-hr';
    return 'role-user';
  }

  function calculateDistanceMeters(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function getLocalDateIso(d) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function formatTimeHHMM(d) {
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function formatTimeHHMMSS(d) {
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
  }

  function formatDateTimeFull(d) {
    return `${getLocalDateIso(d)} ${formatTimeHHMMSS(d)}`;
  }

  function formatThaiDate(d) {
    try {
      return d.toLocaleDateString('th-TH', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    } catch (_) {
      return getLocalDateIso(d);
    }
  }

  function formatShortDate(d) {
    try {
      return d.toLocaleDateString('th-TH', {
        day: 'numeric',
        month: 'short',
        year: '2-digit'
      });
    } catch (_) {
      return getLocalDateIso(d);
    }
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Start app
  bootstrap();
})();
