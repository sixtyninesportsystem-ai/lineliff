(function () {
  'use strict';

  const CONFIG = window.APP_CONFIG || {};
  const IS_DEMO =
    new URLSearchParams(window.location.search).get('demo') === '1' ||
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
    users: [],
    adminDailySummary: null,
    myDashMode: 'day',
    adminDashMode: 'day',
    adminDashboard: null
  };

  // ==========================================================================
  // Demo Mock Database (Stored in localStorage so changes persist while testing)
  // ==========================================================================
  const DEMO_STORAGE_KEY = 'puka_attendance_demo_v3';

  const DEFAULT_SHIFT = {
    shiftType: 'normal',
    shiftStart: '08:00',
    breakStart: '12:00',
    breakEnd: '13:00',
    shiftEnd: '17:00'
  };

  const DEFAULT_COMPENSATION = {
    payType: 'monthly',
    basePay: 0,
    extraPay: 0,
    otRate: 0
  };

  const BANK_OPTIONS = [
    'ธนาคารกสิกรไทย (KBank)',
    'ธนาคารไทยพาณิชย์ (SCB)',
    'ธนาคารกรุงเทพ (BBL)',
    'ธนาคารกรุงไทย (KTB)',
    'ธนาคารกรุงศรีอยุธยา (BAY)',
    'ธนาคารทหารไทยธนชาต (ttb)',
    'ธนาคารออมสิน (GSB)',
    'ธ.ก.ส. (BAAC)',
    'ธนาคารอาคารสงเคราะห์ (GHB)',
    'ธนาคารซีไอเอ็มบี ไทย (CIMB)',
    'ธนาคารยูโอบี (UOB)',
    'ธนาคารเกียรตินาคินภัทร (KKP)',
    'ธนาคารแลนด์ แอนด์ เฮ้าส์ (LH Bank)',
    'ธนาคารทิสโก้ (TISCO)',
    'พร้อมเพย์ (PromptPay)'
  ];

  function buildBankOptionsHtml(selected) {
    const opts = ['<option value="">— ไม่ระบุ —</option>'];
    BANK_OPTIONS.forEach((b) => {
      opts.push(`<option value="${escapeHtml(b)}" ${b === selected ? 'selected' : ''}>${escapeHtml(b)}</option>`);
    });
    // รองรับชื่อธนาคารเดิมที่ไม่อยู่ในรายการ
    if (selected && BANK_OPTIONS.indexOf(selected) === -1) {
      opts.push(`<option value="${escapeHtml(selected)}" selected>${escapeHtml(selected)}</option>`);
    }
    return opts.join('');
  }

  function cleanBankAccount(val) {
    return String(val || '').replace(/[^0-9]/g, '');
  }

  /**
   * ตรวจข้อมูลบัญชี (เว้นว่างได้ทั้งคู่) คืนค่า error message หรือ '' ถ้าผ่าน
   */
  function validateBankInput(bankName, rawAccount) {
    const acc = cleanBankAccount(rawAccount);
    if (!bankName && !acc) return '';
    if (bankName && !acc) return 'กรุณากรอกเลขบัญชี หรือเลือก "ไม่ระบุ" ธนาคาร';
    if (!bankName && acc) return 'กรุณาเลือกธนาคารของเลขบัญชีนี้';
    if (acc.length < 10 || acc.length > 15) return 'เลขบัญชี/พร้อมเพย์ต้องมี 10–15 หลัก';
    return '';
  }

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
          createdAt: today + ' 07:30:00',
          shiftType: 'normal',
          shiftStart: '08:00',
          breakStart: '12:00',
          breakEnd: '13:00',
          shiftEnd: '17:00',
          payType: 'daily',
          basePay: 400,
          extraPay: 50,
          otRate: 75,
          bankName: 'ธนาคารกสิกรไทย (KBank)',
          bankAccount: '0123456789'
        },
        {
          userId: 'U_DEMO_HR',
          name: 'มิ้นท์',
          role: 'HR',
          status: 'approved',
          department: 'ฝ่ายบุคคล (HR)',
          pictureUrl: createAvatarSvg('ม', '#2563eb'),
          createdAt: today + ' 07:30:00',
          shiftType: 'normal',
          shiftStart: '08:00',
          breakStart: '12:00',
          breakEnd: '13:00',
          shiftEnd: '17:00',
          payType: 'monthly',
          basePay: 18000,
          extraPay: 1500,
          otRate: 112.5
        },
        {
          userId: 'U_DEMO_ADMIN',
          name: 'ต้น',
          role: 'Admin',
          status: 'approved',
          department: 'ผู้ดูแลระบบ',
          pictureUrl: createAvatarSvg('ต', '#7c3aed'),
          createdAt: today + ' 07:30:00',
          shiftType: 'normal',
          shiftStart: '08:00',
          breakStart: '12:00',
          breakEnd: '13:00',
          shiftEnd: '17:00',
          payType: 'monthly',
          basePay: 25000,
          extraPay: 2000,
          otRate: 150
        },
        {
          userId: 'U_DEMO_PENDING',
          name: 'บอย',
          role: 'User',
          status: 'pending',
          department: 'คลังสินค้า',
          pictureUrl: createAvatarSvg('บ', '#d97706'),
          createdAt: today + ' 07:45:00',
          shiftType: 'custom',
          shiftStart: '10:00',
          breakStart: '14:00',
          breakEnd: '15:00',
          shiftEnd: '19:00',
          payType: 'daily',
          basePay: 420,
          extraPay: 0,
          otRate: 80
        }
      ],
      logs: [
        {
          timestamp: today + ' 08:15:00',
          name: 'กวาง',
          type: 'เข้างาน',
          userId: 'U_DEMO_USER',
          roleLabel: 'ผู้ใช้ทั่วไป',
          distance: 32,
          coords: '18.769510, 99.110093',
          areaStatus: 'อยู่ในพื้นที่',
          shiftLabel: 'ปกติ 08:00-12:00, 13:00-17:00',
          timeStatus: 'สาย 15 นาที',
          otHours: 0,
          lateMinutes: 15
        },
        {
          timestamp: today + ' 07:55:12',
          name: 'มิ้นท์',
          type: 'เข้างาน',
          userId: 'U_DEMO_HR',
          roleLabel: 'HR',
          distance: 42,
          coords: '18.769510, 99.110093',
          areaStatus: 'อยู่ในพื้นที่',
          shiftLabel: 'ปกติ 08:00-12:00, 13:00-17:00',
          timeStatus: 'ตรงเวลา',
          otHours: 0,
          lateMinutes: 0
        },
        {
          timestamp: today + ' 18:35:00',
          name: 'มิ้นท์',
          type: 'ออกงาน',
          userId: 'U_DEMO_HR',
          roleLabel: 'HR',
          distance: 42,
          coords: '18.769510, 99.110093',
          areaStatus: 'อยู่ในพื้นที่',
          shiftLabel: 'ปกติ 08:00-12:00, 13:00-17:00',
          timeStatus: 'OT 1.5 ชม.',
          otHours: 1.5,
          lateMinutes: 0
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
    regBank: document.getElementById('regBank'),
    regBankAccount: document.getElementById('regBankAccount'),
    regSubmitBtn: document.getElementById('regSubmitBtn'),

    pendingMessage: document.getElementById('pendingMessage'),
    recheckStatusBtn: document.getElementById('recheckStatusBtn'),

    factoryTitle: document.getElementById('factoryTitle'),
    headerDateShort: document.getElementById('headerDateShort'),
    userAvatar: document.getElementById('userAvatar'),
    userNameDisplay: document.getElementById('userNameDisplay'),
    userRoleTag: document.getElementById('userRoleTag'),
    userDeptDisplay: document.getElementById('userDeptDisplay'),
    userShiftDisplay: document.getElementById('userShiftDisplay'),

    liveClock: document.getElementById('liveClock'),
    liveDate: document.getElementById('liveDate'),

    gpsRadiusLabel: document.getElementById('gpsRadiusLabel'),
    gpsStatusBox: document.getElementById('gpsStatusBox'),
    gpsIcon: document.getElementById('gpsIcon'),
    gpsStatusText: document.getElementById('gpsStatusText'),
    gpsDistanceText: document.getElementById('gpsDistanceText'),
    refreshGpsBtn: document.getElementById('refreshGpsBtn'),
    privilegedGpsNote: document.getElementById('privilegedGpsNote'),

    btnMorningIn: document.getElementById('btnMorningIn'),
    btnBreakOut: document.getElementById('btnBreakOut'),
    btnAfternoonIn: document.getElementById('btnAfternoonIn'),
    btnEveningOut: document.getElementById('btnEveningOut'),
    btnOtOut: document.getElementById('btnOtOut'),
    subMorningIn: document.getElementById('subMorningIn'),
    subBreakOut: document.getElementById('subBreakOut'),
    subAfternoonIn: document.getElementById('subAfternoonIn'),
    subEveningOut: document.getElementById('subEveningOut'),
    subOtOut: document.getElementById('subOtOut'),
    scanChecklist: document.getElementById('scanChecklist'),
    scanProgressBadge: document.getElementById('scanProgressBadge'),
    todayCountBadge: document.getElementById('todayCountBadge'),
    todayLogsList: document.getElementById('todayLogsList'),

    tabAttendance: document.getElementById('tabAttendance'),
    tabMyDashboard: document.getElementById('tabMyDashboard'),
    tabReports: document.getElementById('tabReports'),
    tabAdmin: document.getElementById('tabAdmin'),
    navAttendance: document.getElementById('navAttendance'),
    navMyDashboard: document.getElementById('navMyDashboard'),
    navReports: document.getElementById('navReports'),
    navAdmin: document.getElementById('navAdmin'),

    myDashPeriodLabel: document.getElementById('myDashPeriodLabel'),
    myDashModeDay: document.getElementById('myDashModeDay'),
    myDashModeHalf1: document.getElementById('myDashModeHalf1'),
    myDashModeHalf2: document.getElementById('myDashModeHalf2'),
    myDashModeMonth: document.getElementById('myDashModeMonth'),
    myDashDate: document.getElementById('myDashDate'),
    myDashMonth: document.getElementById('myDashMonth'),
    reloadMyDashBtn: document.getElementById('reloadMyDashBtn'),
    myStatWorkDays: document.getElementById('myStatWorkDays'),
    myStatLate: document.getElementById('myStatLate'),
    myStatOtHours: document.getElementById('myStatOtHours'),
    myStatIncome: document.getElementById('myStatIncome'),
    myDashIncomeBar: document.getElementById('myDashIncomeBar'),
    myDashLateInfo: document.getElementById('myDashLateInfo'),
    myDashDaysList: document.getElementById('myDashDaysList'),

    statTotal: document.getElementById('statTotal'),
    statIn: document.getElementById('statIn'),
    statOut: document.getElementById('statOut'),
    filterDate: document.getElementById('filterDate'),
    filterSearch: document.getElementById('filterSearch'),
    applyFilterBtn: document.getElementById('applyFilterBtn'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    allLogsList: document.getElementById('allLogsList'),

    subtabUsersBtn: document.getElementById('subtabUsersBtn'),
    subtabDailyBtn: document.getElementById('subtabDailyBtn'),
    subtabSettingsBtn: document.getElementById('subtabSettingsBtn'),
    adminUsersSection: document.getElementById('adminUsersSection'),
    adminDailySection: document.getElementById('adminDailySection'),
    adminSettingsSection: document.getElementById('adminSettingsSection'),
    reloadUsersBtn: document.getElementById('reloadUsersBtn'),
    usersList: document.getElementById('usersList'),

    adminHomeAlertCard: document.getElementById('adminHomeAlertCard'),
    adminHomeAlertList: document.getElementById('adminHomeAlertList'),
    openAdminSummaryBtn: document.getElementById('openAdminSummaryBtn'),

    adminDashModeDay: document.getElementById('adminDashModeDay'),
    adminDashModeHalf1: document.getElementById('adminDashModeHalf1'),
    adminDashModeHalf2: document.getElementById('adminDashModeHalf2'),
    adminDashModeMonth: document.getElementById('adminDashModeMonth'),
    adminDailyDate: document.getElementById('adminDailyDate'),
    adminDailyMonth: document.getElementById('adminDailyMonth'),
    adminDashUserFilter: document.getElementById('adminDashUserFilter'),
    reloadAdminDailyBtn: document.getElementById('reloadAdminDailyBtn'),
    exportAdminDailyCsvBtn: document.getElementById('exportAdminDailyCsvBtn'),
    adminStatWorkDays: document.getElementById('adminStatWorkDays'),
    adminStatLate: document.getElementById('adminStatLate'),
    adminStatOtHours: document.getElementById('adminStatOtHours'),
    adminStatOtPay: document.getElementById('adminStatOtPay'),
    adminTotalPayrollBar: document.getElementById('adminTotalPayrollBar'),
    adminDailyAlertBox: document.getElementById('adminDailyAlertBox'),
    adminDailyList: document.getElementById('adminDailyList'),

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
    el.regBank.innerHTML = buildBankOptionsHtml('');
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
      el.regBank.value = '';
      el.regBankAccount.value = '';
      showView('register');
      return;
    }

    state.user = res.user;
    state.todayLogs = res.todayLogs || [];
    state.adminDailySummary = res.adminDailySummary || null;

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
    el.userShiftDisplay.textContent = `กะทำงาน: ${formatShiftSummary(u)}`;

    el.gpsRadiusLabel.textContent = `รัศมีไม่เกิน ${state.settings.radiusMeters} เมตร`;

    // แสดง/ซ่อนเมนูตามสิทธิ์ (Admin, HR, User)
    const isAdmin = u.role === 'Admin';
    const isHR = u.role === 'HR';
    const isPrivileged = isAdmin || isHR;

    el.navReports.classList.toggle('hidden', !isPrivileged);
    el.navAdmin.classList.toggle('hidden', !isAdmin);
    el.privilegedGpsNote.classList.toggle('hidden', !isPrivileged);

    renderAdminHomeAlerts();
    renderShiftScanButtons();
    renderTodayLogs();
    populateSettingsForm();
  }

  /**
   * ปรับข้อความเวลาบนปุ่มสแกนทั้ง 4 รอบ + OT ให้ตรงตามกะของพนักงานแต่ละคน
   */
  function renderShiftScanButtons() {
    const u = state.user;
    if (!u) return;

    const sStart = u.shiftStart || DEFAULT_SHIFT.shiftStart;
    const sEnd = u.shiftEnd || DEFAULT_SHIFT.shiftEnd;
    const otStart = minutesToHHMM(timeToMinutes(sEnd) + 30);

    el.subMorningIn.textContent = `ก่อน ${sStart} น.`;
    if (u.shiftType === 'flexible') {
      el.subBreakOut.textContent = 'พักยืดหยุ่น 1 ชม.';
      el.subAfternoonIn.textContent = 'ภายใน 1 ชม.';
    } else {
      el.subBreakOut.textContent = `${u.breakStart || DEFAULT_SHIFT.breakStart} น.`;
      el.subAfternoonIn.textContent = `ก่อน ${u.breakEnd || DEFAULT_SHIFT.breakEnd} น.`;
    }
    el.subEveningOut.textContent = `${sEnd} น.`;
    el.subOtOut.textContent = `หลัง ${otStart} น. เป็นต้นไป (คิดทีละ 0.5 ชม.)`;

    renderScanChecklist();
  }

  function renderScanChecklist() {
    const logs = state.todayLogs || [];
    const findTime = (types) => {
      const found = logs.find((l) => types.includes(l.type));
      return found ? (found.timestamp.split(' ')[1] || '').slice(0, 5) : '';
    };

    const steps = [
      { label: '1.เข้าเช้า', time: findTime(['เข้าเช้า', 'เข้างาน']), btn: el.btnMorningIn },
      { label: '2.ออกพัก', time: findTime(['ออกพัก']), btn: el.btnBreakOut },
      { label: '3.เข้าบ่าย', time: findTime(['เข้าบ่าย']), btn: el.btnAfternoonIn },
      { label: '4.ออกเย็น', time: findTime(['ออกเย็น', 'ออกงาน']), btn: el.btnEveningOut }
    ];

    const doneCount = steps.filter((s) => !!s.time).length;
    el.scanProgressBadge.textContent = `${doneCount}/4 รอบ`;
    steps.forEach((s) => {
      if (s.btn) s.btn.classList.toggle('scanned', !!s.time);
    });

    el.scanChecklist.innerHTML = steps
      .map(
        (s) => `
          <div class="scan-chip ${s.time ? 'done' : ''}">
            <div>${s.time ? '✓ ' : ''}${s.label}</div>
            <div class="scan-chip-time">${s.time ? s.time + ' น.' : 'รอสแกน'}</div>
          </div>
        `
      )
      .join('');
  }

  /**
   * แสดงการ์ดแจ้งเตือนมาสาย / OT ประจำวันบนหน้าแรก (เห็นเฉพาะ Admin เท่านั้น)
   */
  function renderAdminHomeAlerts() {
    if (!state.user || state.user.role !== 'Admin' || !state.adminDailySummary) {
      el.adminHomeAlertCard.classList.add('hidden');
      return;
    }

    const s = state.adminDailySummary;
    const alerts = s.lateAlerts || [];

    el.adminHomeAlertCard.classList.remove('hidden');

    if (!alerts.length) {
      el.adminHomeAlertList.innerHTML = `
        <div class="late-alert-item" style="border-color: #a7f3d0; color: #065f46;">
          <span>✅ วันนี้ยังไม่มีพนักงานมาสาย</span>
          <span>OT รวม ${s.totalOtHours} ชม. (${formatMoney(s.totalOtPay)} ฿)</span>
        </div>
      `;
      return;
    }

    el.adminHomeAlertList.innerHTML = alerts
      .map(
        (a) => `
          <div class="late-alert-item">
            <div>
              <strong>${escapeHtml(a.name)}</strong>
              <span style="color:#991b1b;"> · ${escapeHtml(a.alertText)}</span>
            </div>
            <span class="time-status-tag late">แจ้งเตือน</span>
          </div>
        `
      )
      .join('') +
      `<div style="font-size:11px; color:#7f1d1d; text-align:right; margin-top:2px;">OT วันนี้รวม ${s.totalOtHours} ชม. (${formatMoney(s.totalOtPay)} บาท)</div>`;
  }

  function renderTodayLogs() {
    renderScanChecklist();
    el.todayCountBadge.textContent = `${state.todayLogs.length} รายการ`;
    if (!state.todayLogs.length) {
      el.todayLogsList.innerHTML = '<div class="empty-state">ยังไม่มีรายการลงเวลาวันนี้</div>';
      return;
    }

    el.todayLogsList.innerHTML = state.todayLogs
      .map((item) => {
        const isIn = item.type === 'เข้าเช้า' || item.type === 'เข้าบ่าย' || item.type === 'เข้างาน';
        const timePart = item.timestamp.split(' ')[1] || item.timestamp;
        return `
          <div class="log-item">
            <div>
              <div class="log-main">${escapeHtml(item.type)} เวลา ${escapeHtml(timePart.slice(0, 5))} น. ${renderTimeStatusTag(item.timeStatus)}</div>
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
    const isOutStyle = type === 'ออกพัก' || type === 'ออกเย็น' || type === 'ออกงาน' || type === 'ออก OT';
    el.confirmSummary.className = 'modal-highlight' + (isOutStyle ? ' checkout' : '');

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

      let lineNotifyNote = '';
      if (res.record) {
        state.todayLogs.unshift(res.record);
        renderTodayLogs();
        // ส่งข้อความยืนยันกลับเข้าแชต LINE OA (ฟรี ไม่เสียโควต้า Push Message)
        const sendRes = await sendLiffAttendanceMessage(res.record);
        if (sendRes && sendRes.sent) {
          lineNotifyNote = '\n📩 ส่งการ์ดยืนยันเข้าแชต LINE แล้ว';
        } else if (sendRes && sendRes.reason && !state.isDemo) {
          lineNotifyNote = `\n(แจ้งเตือนแชต LINE: ${sendRes.reason})`;
        }
      }

      showAlert(
        'บันทึกเวลาสำเร็จ',
        `${res.record.name} · ${res.record.type} (${res.record.timestamp})${lineNotifyNote}`,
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
    const countIn = state.allLogs.filter((l) => l.type === 'เข้าเช้า' || l.type === 'เข้าบ่าย' || l.type === 'เข้างาน').length;
    const countOut = state.allLogs.filter((l) => l.type === 'ออกพัก' || l.type === 'ออกเย็น' || l.type === 'ออก OT' || l.type === 'ออกงาน').length;

    el.statTotal.textContent = total;
    el.statIn.textContent = countIn;
    el.statOut.textContent = countOut;

    if (!total) {
      el.allLogsList.innerHTML = '<div class="empty-state">ไม่พบรายการลงเวลาตามเงื่อนไขที่เลือก</div>';
      return;
    }

    el.allLogsList.innerHTML = state.allLogs
      .map((item) => {
        const isIn = item.type === 'เข้าเช้า' || item.type === 'เข้าบ่าย' || item.type === 'เข้างาน';
        const distText = item.distance !== '-' && item.distance !== null && item.distance !== undefined
          ? `${item.distance} ม.`
          : '-';
        const shiftText = item.shiftLabel ? ` · ${escapeHtml(item.shiftLabel)}` : '';
        return `
          <div class="log-item">
            <div>
              <div class="log-main">${escapeHtml(item.name)} <span style="font-weight:400; color:#64748b;">(${escapeHtml(item.roleLabel || '-')})</span> ${renderTimeStatusTag(item.timeStatus)}</div>
              <div class="log-sub">${escapeHtml(item.timestamp)} · ${escapeHtml(item.areaStatus || '-')} (${escapeHtml(distText)})${shiftText}</div>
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

    const headers = ['timeStamp', 'ชื่อ', 'ประเภท', 'สิทธิ์ผู้ใช้งาน', 'ระยะทาง (เมตร)', 'สถานะพื้นที่', 'กะเวลา', 'สถานะเวลา/OT', 'พิกัด GPS'];
    const rows = state.allLogs.map((l) => [
      l.timestamp,
      l.name,
      l.type,
      l.roleLabel || '',
      l.distance ?? '',
      l.areaStatus || '',
      l.shiftLabel || '',
      l.timeStatus || '',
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
        const sType = u.shiftType === 'custom' ? 'custom' : (u.shiftType === 'flexible' ? 'flexible' : 'normal');
        const sStart = u.shiftStart || DEFAULT_SHIFT.shiftStart;
        const bStart = sType === 'flexible' ? DEFAULT_SHIFT.breakStart : (u.breakStart || DEFAULT_SHIFT.breakStart);
        const bEnd = sType === 'flexible' ? DEFAULT_SHIFT.breakEnd : (u.breakEnd || DEFAULT_SHIFT.breakEnd);
        const sEnd = u.shiftEnd || DEFAULT_SHIFT.shiftEnd;
        const shiftInfo = sType === 'flexible'
          ? calculateFlexibleShiftInfo(sStart, sEnd)
          : calculateShiftWorkInfo(sStart, bStart, bEnd, sEnd);
        const payType = u.payType === 'daily' ? 'daily' : 'monthly';
        const basePay = Number(u.basePay || 0);
        const extraPay = Number(u.extraPay || 0);
        const otRate = Number(u.otRate || 0);

        return `
          <div class="user-row" data-uid="${escapeHtml(u.userId)}">
            <div class="user-row-top">
              <div>
                <div class="log-main">${escapeHtml(u.name)}</div>
                <div class="log-sub">แผนก: ${escapeHtml(u.department || '-')} · กะ: ${escapeHtml(formatShiftSummary(u))}</div>
              </div>
              <span class="status-pill ${escapeHtml(u.status)}">${statusText}</span>
            </div>

            <div class="user-row-actions">
              <div class="shift-time-field">
                <label>ชื่อพนักงาน (แก้ไขได้)</label>
                <input type="text" class="form-input user-name-input" style="padding: 6px 8px; font-size: 12px;" value="${escapeHtml(u.name)}" />
              </div>
              <div class="shift-time-field">
                <label>แผนก</label>
                <input type="text" class="form-input user-dept-input" style="padding: 6px 8px; font-size: 12px;" value="${escapeHtml(u.department || '')}" />
              </div>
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
            </div>

            <div class="shift-box">
              <div class="shift-box-label">ตั้งค่ากะเวลาทำงาน (8 ชม./วัน · OT นับเมื่อเกิน 30 นาที)</div>
              <select class="form-select shift-type-select" style="padding: 6px 8px; font-size: 12px;">
                <option value="normal" ${sType === 'normal' ? 'selected' : ''}>แบบปกติ (08:00-12:00, พัก 1 ชม., 13:00-17:00)</option>
                <option value="custom" ${sType === 'custom' ? 'selected' : ''}>แบบกำหนดกะเอง (ระบุเวลาพักตายตัว ครบ 8 ชม.)</option>
                <option value="flexible" ${sType === 'flexible' ? 'selected' : ''}>แบบพิเศษ (ครบ 8 ชม. · พักยืดหยุ่น 1 ชม. เช่น 12:00 หรือ 13:00)</option>
              </select>

              <div class="custom-shift-fields ${sType === 'custom' ? '' : 'hidden'}">
                <div class="shift-time-grid">
                  <div class="shift-time-field">
                    <label>เข้างาน</label>
                    <input type="time" class="shift-start-input" value="${escapeHtml(sStart)}" />
                  </div>
                  <div class="shift-time-field">
                    <label>พักเริ่ม</label>
                    <input type="time" class="break-start-input" value="${escapeHtml(bStart)}" />
                  </div>
                  <div class="shift-time-field">
                    <label>พักสิ้นสุด</label>
                    <input type="time" class="break-end-input" value="${escapeHtml(bEnd)}" />
                  </div>
                  <div class="shift-time-field">
                    <label>เลิกงาน</label>
                    <input type="time" class="shift-end-input" value="${escapeHtml(sEnd)}" />
                  </div>
                </div>
                <button type="button" class="btn btn-outline btn-sm auto-shift-btn" style="margin-top: 8px; width: 100%;">
                  ⚡ จัดกะครบ 8 ชม. + พัก 1 ชม. จากเวลาเข้างาน
                </button>
              </div>

              <div class="flexible-shift-fields ${sType === 'flexible' ? '' : 'hidden'}">
                <div class="shift-time-grid">
                  <div class="shift-time-field">
                    <label>เข้างาน</label>
                    <input type="time" class="flex-start-input" value="${escapeHtml(sStart)}" />
                  </div>
                  <div class="shift-time-field">
                    <label>เลิกงาน (ทำงาน 8 ชม. + พัก 1 ชม.)</label>
                    <input type="time" class="flex-end-input" value="${escapeHtml(sEnd)}" readonly style="background: #f1f5f9;" />
                  </div>
                </div>
                <div style="font-size: 11px; color: #475569; margin-top: 4px;">
                  * พักกลางวัน 1 ชม. ยืดหยุ่นได้ตามหน้างาน (เช่น พัก 12:00 หรือ 13:00) ขอให้ทำงานครบ 8 ชม./วัน
                </div>
              </div>

              <div class="shift-summary-pill ${shiftInfo.isEightHours ? 'ok' : 'warn'}">
                ${escapeHtml(shiftInfo.summaryText)}
              </div>
            </div>

            <div class="payroll-box">
              <div class="payroll-box-label">💰 ข้อมูลรายได้ &amp; OT (เห็นเฉพาะ Admin)</div>
              <div class="payroll-grid">
                <div class="payroll-field">
                  <label>ประเภทค่าจ้าง</label>
                  <select class="pay-type-select">
                    <option value="monthly" ${payType === 'monthly' ? 'selected' : ''}>แบบเงินเดือน</option>
                    <option value="daily" ${payType === 'daily' ? 'selected' : ''}>แบบรายวัน</option>
                  </select>
                </div>
                <div class="payroll-field">
                  <label class="base-pay-label">${payType === 'daily' ? 'ค่าแรงรายวัน (บาท)' : 'เงินเดือน (บาท/เดือน)'}</label>
                  <input type="number" min="0" step="1" class="base-pay-input" value="${basePay}" placeholder="0" />
                </div>
                <div class="payroll-field">
                  <label>เงินพิเศษ (บาท/เดือน)</label>
                  <input type="number" min="0" step="1" class="extra-pay-input" value="${extraPay}" placeholder="0" />
                </div>
                <div class="payroll-field">
                  <label>OT (บาท/ชม.)</label>
                  <input type="number" min="0" step="0.5" class="ot-rate-input" value="${otRate}" placeholder="0" />
                </div>
              </div>
              <div class="payroll-ot-hint">
                OT ครึ่งชม. คิด 0.5: 0.5 ชม. = ${formatMoney(otRate * 0.5)} ฿ · 1 ชม. = ${formatMoney(otRate)} ฿
              </div>
            </div>

            <div class="payroll-box bank-box">
              <div class="payroll-box-label">🏦 บัญชีธนาคาร (เห็นเฉพาะ Admin · เว้นว่างได้)</div>
              <div class="payroll-grid">
                <div class="payroll-field">
                  <label>ธนาคาร</label>
                  <select class="bank-name-select">${buildBankOptionsHtml(u.bankName || '')}</select>
                </div>
                <div class="payroll-field">
                  <label>เลขบัญชี</label>
                  <input type="text" inputmode="numeric" maxlength="20" class="bank-account-input" value="${escapeHtml(u.bankAccount || '')}" placeholder="ยังไม่ระบุ" />
                </div>
              </div>
            </div>

            <button class="btn btn-primary btn-sm btn-block save-user-btn" type="button">
              บันทึกข้อมูลพนักงาน
            </button>
          </div>
        `;
      })
      .join('');

    el.usersList.querySelectorAll('.user-row').forEach((row) => {
      const typeSel = row.querySelector('.shift-type-select');
      const customWrap = row.querySelector('.custom-shift-fields');
      const flexWrap = row.querySelector('.flexible-shift-fields');
      const startIn = row.querySelector('.shift-start-input');
      const breakStartIn = row.querySelector('.break-start-input');
      const breakEndIn = row.querySelector('.break-end-input');
      const endIn = row.querySelector('.shift-end-input');
      const flexStartIn = row.querySelector('.flex-start-input');
      const flexEndIn = row.querySelector('.flex-end-input');
      const summaryPill = row.querySelector('.shift-summary-pill');
      const autoBtn = row.querySelector('.auto-shift-btn');
      const payTypeSel = row.querySelector('.pay-type-select');
      const basePayLabel = row.querySelector('.base-pay-label');
      const basePayIn = row.querySelector('.base-pay-input');
      const extraPayIn = row.querySelector('.extra-pay-input');
      const otRateIn = row.querySelector('.ot-rate-input');
      const otHint = row.querySelector('.payroll-ot-hint');
      const saveBtn = row.querySelector('.save-user-btn');

      const refreshSummary = () => {
        const mode = typeSel.value;
        let info;
        if (mode === 'normal') {
          info = calculateShiftWorkInfo(DEFAULT_SHIFT.shiftStart, DEFAULT_SHIFT.breakStart, DEFAULT_SHIFT.breakEnd, DEFAULT_SHIFT.shiftEnd);
        } else if (mode === 'flexible') {
          const st = flexStartIn.value || DEFAULT_SHIFT.shiftStart;
          const autoEnd = minutesToHHMM(timeToMinutes(st) + 540);
          flexEndIn.value = autoEnd;
          info = calculateFlexibleShiftInfo(st, autoEnd);
        } else {
          info = calculateShiftWorkInfo(startIn.value, breakStartIn.value, breakEndIn.value, endIn.value);
        }
        summaryPill.textContent = info.summaryText;
        summaryPill.className = 'shift-summary-pill ' + (info.isEightHours ? 'ok' : 'warn');
      };

      const refreshOtHint = () => {
        const rate = Math.max(0, Number(otRateIn.value) || 0);
        otHint.textContent = `OT ครึ่งชม. คิด 0.5: 0.5 ชม. = ${formatMoney(rate * 0.5)} ฿ · 1 ชม. = ${formatMoney(rate)} ฿`;
      };

      payTypeSel.addEventListener('change', () => {
        basePayLabel.textContent = payTypeSel.value === 'daily' ? 'ค่าแรงรายวัน (บาท)' : 'เงินเดือน (บาท/เดือน)';
      });

      otRateIn.addEventListener('input', refreshOtHint);

      typeSel.addEventListener('change', () => {
        const mode = typeSel.value;
        customWrap.classList.toggle('hidden', mode !== 'custom');
        flexWrap.classList.toggle('hidden', mode !== 'flexible');
        refreshSummary();
      });

      [startIn, breakStartIn, breakEndIn, endIn, flexStartIn].forEach((inp) => {
        inp.addEventListener('change', refreshSummary);
      });

      autoBtn.addEventListener('click', () => {
        const filled = autoFill8HourShift(startIn.value || '10:00');
        startIn.value = filled.shiftStart;
        breakStartIn.value = filled.breakStart;
        breakEndIn.value = filled.breakEnd;
        endIn.value = filled.shiftEnd;
        refreshSummary();
      });

      saveBtn.addEventListener('click', async () => {
        const targetUserId = row.dataset.uid;
        const name = row.querySelector('.user-name-input').value.trim();
        const department = row.querySelector('.user-dept-input').value.trim();
        const role = row.querySelector('.user-role-select').value;
        const status = row.querySelector('.user-status-select').value;
        const shiftType = typeSel.value;

        if (!name) {
          showAlert('กรุณากรอกชื่อพนักงาน', 'ชื่อพนักงานต้องไม่ว่างเปล่า', 'danger');
          return;
        }

        const bankName = row.querySelector('.bank-name-select').value;
        const bankAccount = cleanBankAccount(row.querySelector('.bank-account-input').value);
        const bankErr = validateBankInput(bankName, bankAccount);
        if (bankErr) {
          showAlert('ข้อมูลบัญชีธนาคารไม่ถูกต้อง', bankErr, 'danger');
          return;
        }

        let shiftPayload = {
          shiftType: 'normal',
          shiftStart: DEFAULT_SHIFT.shiftStart,
          breakStart: DEFAULT_SHIFT.breakStart,
          breakEnd: DEFAULT_SHIFT.breakEnd,
          shiftEnd: DEFAULT_SHIFT.shiftEnd
        };

        if (shiftType === 'custom') {
          const info = calculateShiftWorkInfo(startIn.value, breakStartIn.value, breakEndIn.value, endIn.value);
          if (!info.valid || !info.isEightHours) {
            showAlert(
              'กรุณาตรวจสอบเวลากะ',
              'กะแบบกำหนดเองต้องตั้งเวลาทำงานรวมให้ครบ 8 ชั่วโมง (กดปุ่ม "จัดกะครบ 8 ชม." เพื่อคำนวณอัตโนมัติได้)',
              'danger'
            );
            return;
          }
          shiftPayload = {
            shiftType: 'custom',
            shiftStart: startIn.value,
            breakStart: breakStartIn.value,
            breakEnd: breakEndIn.value,
            shiftEnd: endIn.value
          };
        } else if (shiftType === 'flexible') {
          const st = flexStartIn.value || DEFAULT_SHIFT.shiftStart;
          const autoEnd = minutesToHHMM(timeToMinutes(st) + 540);
          shiftPayload = {
            shiftType: 'flexible',
            shiftStart: st,
            breakStart: 'ยืดหยุ่น',
            breakEnd: '1 ชม.',
            shiftEnd: autoEnd
          };
        }

        saveBtn.disabled = true;
        saveBtn.textContent = 'กำลังบันทึก...';
        const upd = await apiCall(
          Object.assign(
            {
              action: 'updateUser',
              userId: state.user.userId,
              targetUserId,
              name,
              department,
              role,
              status,
              payType: payTypeSel.value,
              basePay: Math.max(0, Number(basePayIn.value) || 0),
              extraPay: Math.max(0, Number(extraPayIn.value) || 0),
              otRate: Math.max(0, Number(otRateIn.value) || 0),
              bankName,
              bankAccount
            },
            shiftPayload
          )
        );
        saveBtn.disabled = false;
        saveBtn.textContent = 'บันทึกข้อมูลพนักงาน';

        if (!upd.ok) {
          showAlert('อัปเดตไม่สำเร็จ', upd.error || 'เกิดข้อผิดพลาด', 'danger');
          return;
        }
        showAlert('อัปเดตสำเร็จ', 'บันทึกสิทธิ์ กะเวลา และข้อมูลรายได้เรียบร้อยแล้ว', 'success');
        await loadUsersList();
      });
    });
  }

  /**
   * แดชบอร์ดส่วนตัว (พนักงานทั่วไป, HR, Admin ดูสรุปของตนเองได้ทั้งรายวันและทั้งเดือน)
   */
  async function loadMyDashboard() {
    if (!state.user) return;
    el.myDashDaysList.innerHTML = '<div class="empty-state">กำลังโหลดข้อมูลสรุป...</div>';

    const mode = state.myDashMode;
    const dateVal = el.myDashDate.value || getLocalDateIso(new Date());
    const monthVal = el.myDashMonth.value || dateVal.slice(0, 7);

    const res = await apiCall({
      action: 'getDashboard',
      userId: state.user.userId,
      scope: 'self',
      mode,
      date: dateVal,
      month: monthVal
    });

    if (!res.ok || !res.dashboard) {
      el.myDashDaysList.innerHTML = `<div class="empty-state">${escapeHtml(res.error || 'โหลดข้อมูลไม่สำเร็จ')}</div>`;
      return;
    }

    const d = res.dashboard;
    const me = (d.employees && d.employees[0]) || { workDays: 0, lateDays: 0, lateMinutes: 0, otHours: 0, days: [] };

    const isHalf = mode === 'half1' || mode === 'half2';
    el.myDashPeriodLabel.textContent = formatPeriodLabel(mode, d.period);
    el.myStatWorkDays.textContent = me.workDays;
    el.myStatLate.textContent = me.lateDays;
    el.myStatOtHours.textContent = me.otHours;
    el.myStatIncome.textContent = formatMoney(me.estimatedPay || 0);

    // สรุปรายได้ของช่วงที่เลือก (ดูได้อย่างเดียว — Admin เป็นผู้กำหนดอัตรา, งวด 15 วันหาร 2)
    if (me.workDays > 0 || ((mode === 'month' || isHalf) && (me.estimatedPay || 0) > 0)) {
      const isDaily = me.payType === 'daily';
      const baseLabel = isDaily
        ? `ค่าแรง ${me.workDays} วัน × ${formatMoney(me.basePay)} ฿`
        : (isHalf ? 'เงินเดือน (÷2 งวด 15 วัน)' : (mode === 'month' ? 'เงินเดือน' : 'เงินเดือนเฉลี่ย/วัน'));
      const parts = [`${baseLabel} = ${formatMoney(me.baseEarned || 0)} ฿`];
      if ((me.otPay || 0) > 0) parts.push(`OT ${me.otHours} ชม. = ${formatMoney(me.otPay)} ฿`);
      if ((me.extraEarned || 0) > 0) {
        parts.push(`${isHalf ? 'เงินพิเศษ (÷2)' : 'เงินพิเศษ'} = ${formatMoney(me.extraEarned)} ฿`);
      }

      el.myDashIncomeBar.classList.remove('hidden');
      el.myDashIncomeBar.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:2px;">
          <span>💰 รายได้${escapeHtml(formatPeriodLabel(mode, d.period))}</span>
          <span style="font-size:11px; font-weight:500; color:#6d28d9;">${escapeHtml(parts.join(' · '))}</span>
        </div>
        <span style="font-size:16px;">${formatMoney(me.estimatedPay || 0)} ฿</span>
      `;
    } else {
      el.myDashIncomeBar.classList.add('hidden');
    }

    el.myDashLateInfo.classList.remove('hidden');
    if (me.lateMinutes > 0) {
      el.myDashLateInfo.className = 'admin-alert-inline';
      el.myDashLateInfo.textContent = `⏰ ช่วงเวลานี้คุณมาสาย ${me.lateDays} ครั้ง (รวม ${formatDurationThai(me.lateMinutes)})`;
    } else if (me.workDays > 0) {
      el.myDashLateInfo.className = 'admin-alert-inline all-ok';
      el.myDashLateInfo.textContent = '✅ ยอดเยี่ยม! คุณเข้างานตรงเวลาครบทุกวันในช่วงนี้';
    } else {
      el.myDashLateInfo.classList.add('hidden');
    }

    if (!me.days || !me.days.length) {
      el.myDashDaysList.innerHTML = '<div class="empty-state">ยังไม่มีประวัติการลงเวลาในช่วงที่เลือก</div>';
      return;
    }

    el.myDashDaysList.innerHTML = me.days
      .map((day) => {
        const statusCls = day.lateMinutes > 0 || day.hasMorningAndEvening === false ? 'late' : 'ok';
        const otChip = day.otHours > 0 ? `<span class="time-status-tag ot">OT ${day.otHours} ชม.</span>` : '';
        const lateLine = day.lateMinutes > 0
          ? `<div class="day-late-line">⏰ สายรวม ${escapeHtml(formatDurationThai(day.lateMinutes))}</div>`
          : '';
        const missingList = (day.missingScans && day.missingScans.length) ? day.missingScans.join(', ') : '';
        const incompleteLine = day.incompleteScan
          ? (day.hasMorningAndEvening
              ? `<div class="day-late-line" style="background:#fffbeb; border-color:#fde68a; color:#92400e;">⚠️ สแกนไม่ครบ ${day.normalScanCount}/4 รอบ (ขาด: ${escapeHtml(missingList)}) · คำนวณเงินให้แล้ว</div>`
              : `<div class="day-late-line">🚫 สแกนไม่ครบเข้า-ออก (ขาด: ${escapeHtml(missingList)}) · ยังไม่คำนวณเงินวันนี้</div>`)
          : '';
        const incomeParts = day.hasMorningAndEvening === false
          ? ['รอสแกนครบเข้าเช้าและออกเย็น']
          : [`ค่าแรง ${formatMoney(day.dayBasePay || 0)} ฿`];
        if (day.hasMorningAndEvening !== false && (day.dayOtPay || 0) > 0) {
          incomeParts.push(`OT ${formatMoney(day.dayOtPay)} ฿`);
        }
        const breakPart = (day.breakOutTime && day.breakOutTime !== '-') || (day.afternoonInTime && day.afternoonInTime !== '-')
          ? ` · พัก: ${escapeHtml(day.breakOutTime || '-')}-${escapeHtml(day.afternoonInTime || '-')}`
          : '';
        return `
          <div class="day-card">
            <div class="day-card-top">
              <div>
                <div class="log-main">${escapeHtml(formatThaiDate(new Date(day.date + 'T00:00:00')))} ${otChip}</div>
                <div class="log-sub">เช้า: ${escapeHtml(day.checkInTime)}${breakPart} · ออก: ${escapeHtml(day.checkOutTime)}</div>
              </div>
              <span class="time-status-tag ${statusCls}">${escapeHtml(day.statusText)}</span>
            </div>
            ${lateLine}
            ${incompleteLine}
            <div class="day-income-row">
              <span>${escapeHtml(incomeParts.join(' + '))}</span>
              <strong>${formatMoney(day.dayIncome || 0)} ฿</strong>
            </div>
          </div>
        `;
      })
      .join('');
  }

  /**
   * แดชบอร์ดสำหรับ Admin: ดูสรุปแยกแต่ละคนได้ทั้งรายวันและทั้งเดือน (พร้อมรายได้/OT/สาย)
   */
  async function loadAdminDailySummary() {
    if (!state.user || state.user.role !== 'Admin') return;

    el.adminDailyList.innerHTML = '<div class="empty-state">กำลังโหลดแดชบอร์ด Admin...</div>';
    const mode = state.adminDashMode;
    const dateVal = el.adminDailyDate.value || getLocalDateIso(new Date());
    const monthVal = el.adminDailyMonth.value || dateVal.slice(0, 7);
    const targetUserId = el.adminDashUserFilter.value || '';

    const res = await apiCall({
      action: 'getDashboard',
      userId: state.user.userId,
      scope: 'all',
      mode,
      date: dateVal,
      month: monthVal,
      targetUserId
    });

    if (!res.ok || !res.dashboard) {
      el.adminDailyList.innerHTML = `<div class="empty-state">${escapeHtml(res.error || 'โหลดแดชบอร์ดไม่สำเร็จ')}</div>`;
      return;
    }

    const d = res.dashboard;
    state.adminDashboard = d;

    // อัปเดตรายชื่อในตัวกรองพนักงาน (เมื่อดูทุกคน)
    if (!targetUserId && d.employees && d.employees.length) {
      const prev = el.adminDashUserFilter.value;
      el.adminDashUserFilter.innerHTML =
        '<option value="">พนักงานทุกคน</option>' +
        d.employees
          .map((e) => `<option value="${escapeHtml(e.userId)}">${escapeHtml(e.name)} (${escapeHtml(e.department)})</option>`)
          .join('');
      el.adminDashUserFilter.value = prev;
    }

    el.adminStatWorkDays.textContent = d.totals.totalWorkDays;
    el.adminStatLate.textContent = d.totals.totalLateDays;
    el.adminStatOtHours.textContent = d.totals.totalOtHours;
    el.adminStatOtPay.textContent = formatMoney(d.totals.totalOtPay || 0);

    const isHalf = mode === 'half1' || mode === 'half2';
    el.adminTotalPayrollBar.classList.remove('hidden');
    el.adminTotalPayrollBar.innerHTML = `
      <span>💰 ยอดทำจ่ายรวม (${escapeHtml(formatPeriodLabel(mode, d.period))})</span>
      <span>${formatMoney(d.totals.totalEstimatedPay || 0)} ฿</span>
    `;

    if (mode === 'day') {
      el.adminDailyAlertBox.classList.remove('hidden');
      if (d.lateAlerts && d.lateAlerts.length) {
        el.adminDailyAlertBox.className = 'admin-alert-inline';
        el.adminDailyAlertBox.innerHTML =
          `<div style="font-weight:700; margin-bottom:6px;">🔔 แจ้งเตือนเวลาเข้างานวันที่ ${escapeHtml(d.period)} (${d.lateAlerts.length} รายการ)</div>` +
          d.lateAlerts
            .map((a) => `<div>• <strong>${escapeHtml(a.name)}</strong>: ${escapeHtml(a.alertText)}</div>`)
            .join('');
      } else {
        el.adminDailyAlertBox.className = 'admin-alert-inline all-ok';
        el.adminDailyAlertBox.textContent = `✅ วันที่ ${d.period} ไม่มีพนักงานมาสาย`;
      }
    } else {
      el.adminDailyAlertBox.classList.add('hidden');
    }

    if (!d.employees || !d.employees.length) {
      el.adminDailyList.innerHTML = '<div class="empty-state">ไม่พบข้อมูลพนักงาน</div>';
      return;
    }

    el.adminDailyList.innerHTML = d.employees
      .map((emp) => {
        const avatarSrc = emp.pictureUrl || createAvatarSvg((emp.name || 'U').charAt(0), '#059669');
        const payLabel = emp.payType === 'daily'
          ? `รายวัน ${formatMoney(emp.basePay)} ฿ (${emp.workDays} วัน = ${formatMoney(emp.baseEarned || 0)} ฿)`
          : (isHalf
              ? `เงินเดือน (÷2): ${formatMoney(emp.baseEarned || 0)} ฿`
              : `เงินเดือน ${formatMoney(emp.basePay)} ฿`);
        const extraChip = (emp.extraEarned || 0) > 0
          ? `<span class="metric-chip">${isHalf ? 'เงินพิเศษ (÷2)' : 'เงินพิเศษ'}: ${formatMoney(emp.extraEarned)} ฿</span>`
          : (emp.extraPay > 0 && mode === 'day' ? `<span class="metric-chip">เงินพิเศษ/งวด: ${formatMoney(emp.extraPay / 2)} ฿</span>` : '');
        const lateBadge = emp.lateDays > 0
          ? `<span class="time-status-tag late">สาย ${emp.lateDays} ครั้ง (${formatDurationThai(emp.lateMinutes)})</span>`
          : `<span class="time-status-tag ok">ไม่สาย</span>`;

        const daysHtml = emp.days && emp.days.length
          ? `<div class="emp-days-breakdown">${emp.days
              .map(
                (day) => {
                  const breakStr = (day.breakOutTime && day.breakOutTime !== '-') || (day.afternoonInTime && day.afternoonInTime !== '-')
                    ? ` | พัก ${escapeHtml(day.breakOutTime || '-')}-${escapeHtml(day.afternoonInTime || '-')}`
                    : '';
                  const scanBadge = day.normalScanCount !== undefined ? ` (${day.normalScanCount}/4)` : '';
                  const missingTxt = (day.incompleteScan && day.missingScans && day.missingScans.length)
                    ? `<div style="font-size:10.5px; color:${day.hasMorningAndEvening ? '#b45309' : '#dc2626'}; margin-top:2px;">⚠️ สแกนไม่ครบ (ขาด: ${escapeHtml(day.missingScans.join(', '))})${day.hasMorningAndEvening ? '' : ' · ยังไม่คิดเงิน'}</div>`
                    : '';
                  return `
                    <div class="emp-day-line" style="flex-direction:column; align-items:stretch;">
                      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                        <span><strong>${escapeHtml(day.date)}</strong>${scanBadge} · เช้า ${escapeHtml(day.checkInTime)}${breakStr} | ออก ${escapeHtml(day.checkOutTime)}</span>
                        <span>${day.lateMinutes > 0 ? `<span style="color:#dc2626; font-weight:600;">สาย ${day.lateMinutes} น.</span>` : (day.hasMorningAndEvening === false ? '<span style="color:#dc2626; font-weight:600;">ไม่ครบเข้า-ออก</span>' : 'ตรงเวลา')}${day.otHours > 0 ? ` · <span style="color:#6d28d9; font-weight:600;">OT ${day.otHours} ชม.</span>` : ''} · <strong style="color:#065f46;">${formatMoney(day.dayIncome || 0)} ฿</strong></span>
                      </div>
                      ${missingTxt}
                    </div>
                  `;
                }
              )
              .join('')}</div>`
          : '<div class="emp-days-breakdown"><div class="emp-day-line">ยังไม่มีรายการลงเวลาในช่วงนี้</div></div>';

        const bankRowHtml = emp.bankAccount
          ? `<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; background:#eff6ff; border:1px solid #bfdbfe; border-radius:8px; padding:6px 9px; font-size:11.5px; color:#1e40af;">
               <span>🏦 ${escapeHtml(emp.bankName || 'บัญชีธนาคาร')}: <strong>${escapeHtml(emp.bankAccount)}</strong></span>
               <button type="button" class="btn btn-outline btn-sm copy-bank-btn" data-acc="${escapeHtml(emp.bankAccount)}" style="padding:2px 8px; font-size:11px; border-color:#93c5fd; color:#1d4ed8;">คัดลอก</button>
             </div>`
          : `<div style="background:#f8fafc; border:1px dashed #cbd5e1; border-radius:8px; padding:5px 9px; font-size:11px; color:#64748b;">🏦 ยังไม่ระบุเลขบัญชีธนาคาร</div>`;

        return `
          <div class="daily-emp-card">
            <div class="daily-emp-top">
              <div class="daily-emp-identity">
                <img class="emp-avatar" src="${escapeHtml(avatarSrc)}" alt="${escapeHtml(emp.name)}" />
                <div style="min-width: 0;">
                  <div class="log-main">${escapeHtml(emp.name)} <span style="font-weight:400; color:#64748b;">(${escapeHtml(emp.department)})</span></div>
                  <div class="log-sub">${escapeHtml(emp.shiftSummary)}</div>
                </div>
              </div>
              ${lateBadge}
            </div>
            ${bankRowHtml}
            <div class="daily-emp-metrics">
              <span class="metric-chip">มาทำงาน: ${emp.workDays} วัน</span>
              <span class="metric-chip ot">OT: ${emp.otHours} ชม. (${formatMoney(emp.otPay || 0)} ฿)</span>
              <span class="metric-chip">${payLabel}</span>
              ${extraChip}
              <span class="metric-chip money">${isHalf ? 'ยอดจ่ายงวดนี้' : 'รวมประมาณการ'}: ${formatMoney(emp.estimatedPay || 0)} ฿</span>
            </div>
            ${daysHtml}
          </div>
        `;
      })
      .join('');

    el.adminDailyList.querySelectorAll('.copy-bank-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const acc = btn.dataset.acc || '';
        try {
          await navigator.clipboard.writeText(acc);
          btn.textContent = 'คัดลอกแล้ว ✓';
          setTimeout(() => { btn.textContent = 'คัดลอก'; }, 1600);
        } catch (_) {
          showAlert('เลขบัญชีธนาคาร', acc, 'success');
        }
      });
    });
  }

  function exportAdminDailyCsv() {
    const d = state.adminDashboard;
    if (!d || !d.employees || !d.employees.length) {
      showAlert('ไม่มีข้อมูล', 'ไม่มีข้อมูลแดชบอร์ดสำหรับส่งออก CSV', 'danger');
      return;
    }

    const headers = [
      'ช่วงเวลา', 'ชื่อพนักงาน', 'แผนก', 'ธนาคาร', 'เลขบัญชี', 'กะเวลา', 'วันทำงาน',
      'สาย (ครั้ง)', 'สายรวม (นาที)', 'OT (ชม.)', 'อัตรา OT (บาท/ชม.)', 'ค่า OT (บาท)',
      'ประเภทค่าจ้าง', 'ฐานรายได้', 'เงินพิเศษ', 'รวมประมาณการ (บาท)'
    ];
    const rows = d.employees.map((e) => [
      d.period, e.name, e.department, e.bankName || '', e.bankAccount || '', e.shiftSummary, e.workDays,
      e.lateDays, e.lateMinutes, e.otHours, e.otRate || 0, e.otPay || 0,
      e.payType === 'daily' ? 'แบบรายวัน' : 'แบบเงินเดือน', e.basePay || 0, e.extraPay || 0, e.estimatedPay || 0
    ]);

    const csvLines = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');

    const blob = new Blob(['\uFEFF' + csvLines], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `admin_dashboard_${d.mode}_${d.period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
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

    // ส่งข้อมูลแบบ Form Parameter (application/x-www-form-urlencoded) ไม่ติด CORS Preflight
    const formParams = new URLSearchParams();
    Object.keys(payload || {}).forEach((key) => {
      const val = payload[key];
      if (val !== undefined && val !== null) {
        formParams.append(key, String(val));
      }
    });

    const maxAttempts = payload && payload.action === 'checkin' ? 2 : 1;
    let lastError = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const resp = await fetch(CONFIG.GAS_API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: formParams.toString()
        });
        const data = await resp.json();
        if (data && data.code === 'BUSY' && attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 1200));
          continue;
        }
        return data;
      } catch (err) {
        lastError = err;
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 1000));
          continue;
        }
      }
    }

    return { ok: false, error: 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ: ' + (lastError ? lastError.message : 'กรุณาลองใหม่') };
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
        const isAdmin = user && user.role === 'Admin' && user.status === 'approved';
        return {
          ok: true,
          registered: !!user,
          user,
          settings: db.settings,
          todayLogs,
          adminDailySummary: isAdmin ? buildDemoDailySummary(db, today) : null
        };
      }

      case 'register': {
        const existing = db.users.find((u) => u.userId === payload.userId);
        if (existing) return { ok: true, user: existing };
        const newUser = Object.assign(
          {
            userId: payload.userId,
            name: payload.name,
            role: 'User',
            status: 'pending',
            department: payload.department || '-',
            pictureUrl: payload.pictureUrl || createAvatarSvg(payload.name.charAt(0) || 'U', '#06c755'),
            createdAt: formatDateTimeFull(new Date())
          },
          DEFAULT_SHIFT,
          DEFAULT_COMPENSATION,
          {
            bankName: cleanBankAccount(payload.bankAccount) ? (payload.bankName || '') : '',
            bankAccount: cleanBankAccount(payload.bankAccount)
          }
        );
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

        const now = new Date();
        const metrics = evaluateAttendanceMetrics(now, payload.type, user);
        const record = {
          timestamp: formatDateTimeFull(now),
          name: user.name,
          type: payload.type,
          userId: user.userId,
          roleLabel: getRoleLabel(user.role),
          distance: distance !== null ? distance : '-',
          coords: (!isNaN(lat) && !isNaN(lng)) ? `${lat.toFixed(6)}, ${lng.toFixed(6)}` : '-',
          areaStatus,
          shiftLabel: formatShiftSummary(user),
          timeStatus: metrics.statusText,
          otHours: metrics.otHours,
          lateMinutes: metrics.lateMinutes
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
        if (payload.name !== undefined) target.name = String(payload.name).trim();
        if (payload.department !== undefined) target.department = String(payload.department).trim();
        if (payload.role) target.role = payload.role;
        if (payload.status) target.status = payload.status;
        if (payload.shiftType) {
          target.shiftType = payload.shiftType;
          target.shiftStart = payload.shiftStart || DEFAULT_SHIFT.shiftStart;
          target.breakStart = payload.breakStart || DEFAULT_SHIFT.breakStart;
          target.breakEnd = payload.breakEnd || DEFAULT_SHIFT.breakEnd;
          target.shiftEnd = payload.shiftEnd || DEFAULT_SHIFT.shiftEnd;
        }
        if (payload.payType !== undefined) target.payType = payload.payType;
        if (payload.basePay !== undefined) target.basePay = Number(payload.basePay) || 0;
        if (payload.extraPay !== undefined) target.extraPay = Number(payload.extraPay) || 0;
        if (payload.otRate !== undefined) target.otRate = Number(payload.otRate) || 0;
        if (payload.bankName !== undefined || payload.bankAccount !== undefined) {
          const acc = cleanBankAccount(payload.bankAccount);
          target.bankAccount = acc;
          target.bankName = acc ? (payload.bankName || '') : '';
        }
        saveDemoDb(db);
        return { ok: true };
      }

      case 'getDailyAdminSummary': {
        const targetDate = payload.date || today;
        return { ok: true, summary: buildDemoDailySummary(db, targetDate) };
      }

      case 'getDashboard': {
        const requester = db.users.find((u) => u.userId === payload.userId);
        const isAdmin = requester && requester.role === 'Admin';
        const scope = isAdmin && payload.scope === 'all' ? 'all' : 'self';
        const rawMode = String(payload.mode || 'day');
        const mode = (rawMode === 'month' || rawMode === 'half1' || rawMode === 'half2') ? rawMode : 'day';
        const period = mode === 'day' ? (payload.date || today) : (payload.month || today.slice(0, 7));
        const targetUid = scope === 'all' ? (payload.targetUserId || '') : payload.userId;
        return {
          ok: true,
          dashboard: buildDemoDashboard(db, scope, mode, period, targetUid, true)
        };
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
      const bankName = el.regBank.value;
      const bankAccount = cleanBankAccount(el.regBankAccount.value);
      if (!name) return;

      const bankErr = validateBankInput(bankName, bankAccount);
      if (bankErr) {
        showAlert('ข้อมูลบัญชีธนาคารไม่ถูกต้อง', bankErr, 'danger');
        return;
      }

      el.regSubmitBtn.disabled = true;
      el.regSubmitBtn.textContent = 'กำลังส่งคำขอ...';

      const res = await apiCall({
        action: 'register',
        userId: state.lineProfile.userId,
        name,
        department,
        bankName,
        bankAccount,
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

    // GPS & Attendance buttons (4 รอบปกติ + ออก OT)
    el.refreshGpsBtn.addEventListener('click', () => checkGpsStatus());
    el.btnMorningIn.addEventListener('click', () => handleAttendanceButtonClick('เข้าเช้า'));
    el.btnBreakOut.addEventListener('click', () => handleAttendanceButtonClick('ออกพัก'));
    el.btnAfternoonIn.addEventListener('click', () => handleAttendanceButtonClick('เข้าบ่าย'));
    el.btnEveningOut.addEventListener('click', () => handleAttendanceButtonClick('ออกเย็น'));
    el.btnOtOut.addEventListener('click', () => handleAttendanceButtonClick('ออก OT'));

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
    const setAdminSubtab = (which) => {
      el.subtabUsersBtn.classList.toggle('active', which === 'users');
      el.subtabDailyBtn.classList.toggle('active', which === 'daily');
      el.subtabSettingsBtn.classList.toggle('active', which === 'settings');
      el.adminUsersSection.classList.toggle('hidden', which !== 'users');
      el.adminDailySection.classList.toggle('hidden', which !== 'daily');
      el.adminSettingsSection.classList.toggle('hidden', which !== 'settings');
    };

    el.subtabUsersBtn.addEventListener('click', () => {
      setAdminSubtab('users');
      loadUsersList();
    });

    el.subtabDailyBtn.addEventListener('click', () => {
      setAdminSubtab('daily');
      loadAdminDailySummary();
    });

    el.subtabSettingsBtn.addEventListener('click', () => {
      setAdminSubtab('settings');
      populateSettingsForm();
    });

    el.openAdminSummaryBtn.addEventListener('click', () => {
      switchTab('tabAdmin');
      setAdminSubtab('daily');
      loadAdminDailySummary();
    });

    const todayStr = getLocalDateIso(new Date());
    const monthStr = todayStr.slice(0, 7);

    // Personal Dashboard controls
    el.myDashDate.value = todayStr;
    el.myDashMonth.value = monthStr;
    const setMyDashMode = (mode) => {
      state.myDashMode = mode;
      el.myDashModeDay.classList.toggle('active', mode === 'day');
      el.myDashModeHalf1.classList.toggle('active', mode === 'half1');
      el.myDashModeHalf2.classList.toggle('active', mode === 'half2');
      el.myDashModeMonth.classList.toggle('active', mode === 'month');
      el.myDashDate.classList.toggle('hidden', mode !== 'day');
      el.myDashMonth.classList.toggle('hidden', mode === 'day');
      loadMyDashboard();
    };
    el.myDashModeDay.addEventListener('click', () => setMyDashMode('day'));
    el.myDashModeHalf1.addEventListener('click', () => setMyDashMode('half1'));
    el.myDashModeHalf2.addEventListener('click', () => setMyDashMode('half2'));
    el.myDashModeMonth.addEventListener('click', () => setMyDashMode('month'));
    el.reloadMyDashBtn.addEventListener('click', loadMyDashboard);

    // Admin Dashboard controls
    el.adminDailyDate.value = todayStr;
    el.adminDailyMonth.value = monthStr;
    const setAdminDashMode = (mode) => {
      state.adminDashMode = mode;
      el.adminDashModeDay.classList.toggle('active', mode === 'day');
      el.adminDashModeHalf1.classList.toggle('active', mode === 'half1');
      el.adminDashModeHalf2.classList.toggle('active', mode === 'half2');
      el.adminDashModeMonth.classList.toggle('active', mode === 'month');
      el.adminDailyDate.classList.toggle('hidden', mode !== 'day');
      el.adminDailyMonth.classList.toggle('hidden', mode === 'day');
      loadAdminDailySummary();
    };
    el.adminDashModeDay.addEventListener('click', () => setAdminDashMode('day'));
    el.adminDashModeHalf1.addEventListener('click', () => setAdminDashMode('half1'));
    el.adminDashModeHalf2.addEventListener('click', () => setAdminDashMode('half2'));
    el.adminDashModeMonth.addEventListener('click', () => setAdminDashMode('month'));
    el.adminDashUserFilter.addEventListener('change', loadAdminDailySummary);
    el.reloadAdminDailyBtn.addEventListener('click', loadAdminDailySummary);
    el.exportAdminDailyCsvBtn.addEventListener('click', exportAdminDailyCsv);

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
    [el.tabAttendance, el.tabMyDashboard, el.tabReports, el.tabAdmin].forEach((tab) => {
      tab.classList.toggle('hidden', tab.id !== tabId);
    });
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });

    if (tabId === 'tabMyDashboard') loadMyDashboard();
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
    [el.btnMorningIn, el.btnBreakOut, el.btnAfternoonIn, el.btnEveningOut, el.btnOtOut].forEach((b) => {
      if (b) b.disabled = disabled;
    });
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

  function timeToMinutes(hhmm) {
    const parts = String(hhmm || '08:00').split(':');
    if (parts.length < 2) return NaN;
    return Number(parts[0]) * 60 + Number(parts[1]);
  }

  function minutesToHHMM(totalMin) {
    const wrapped = ((totalMin % 1440) + 1440) % 1440;
    const h = Math.floor(wrapped / 60);
    const m = wrapped % 60;
    return `${pad2(h)}:${pad2(m)}`;
  }

  function formatShiftSummary(user) {
    const s = (user && user.shiftStart) || DEFAULT_SHIFT.shiftStart;
    const e = (user && user.shiftEnd) || DEFAULT_SHIFT.shiftEnd;
    if (user && user.shiftType === 'flexible') {
      return `พิเศษ ${s}-${e} (ครบ 8 ชม. · พักยืดหยุ่น 1 ชม.)`;
    }
    const bs = (user && user.breakStart) || DEFAULT_SHIFT.breakStart;
    const be = (user && user.breakEnd) || DEFAULT_SHIFT.breakEnd;
    const prefix = user && user.shiftType === 'custom' ? 'กำหนดเอง' : 'ปกติ';
    return `${prefix} ${s}-${bs}, ${be}-${e}`;
  }

  function calculateFlexibleShiftInfo(sStart, sEnd) {
    const m1 = timeToMinutes(sStart);
    const m4 = timeToMinutes(sEnd);
    if (isNaN(m1) || isNaN(m4)) {
      return { valid: false, isEightHours: false, summaryText: 'กรุณาระบุเวลาเข้างานให้ถูกต้อง' };
    }
    const otStartHHMM = minutesToHHMM(m4 + 30);
    return {
      valid: true,
      isEightHours: true,
      summaryText: `ทำงาน 8 ชม. (พักยืดหยุ่น 1 ชม. เช่น 12:00 หรือ 13:00) · OT นับหลัง ${otStartHHMM} น.`
    };
  }

  function autoFill8HourShift(startHHMM) {
    const startMin = timeToMinutes(startHHMM);
    const validStart = isNaN(startMin) ? 480 : startMin;
    return {
      shiftStart: minutesToHHMM(validStart),
      breakStart: minutesToHHMM(validStart + 240), // +4 ชม.
      breakEnd: minutesToHHMM(validStart + 300),   // พัก 1 ชม.
      shiftEnd: minutesToHHMM(validStart + 540)    // +4 ชม. (รวมทำงาน 8 ชม.)
    };
  }

  function calculateShiftWorkInfo(sStart, bStart, bEnd, sEnd) {
    const m1 = timeToMinutes(sStart);
    const m2 = timeToMinutes(bStart);
    const m3 = timeToMinutes(bEnd);
    const m4 = timeToMinutes(sEnd);

    if ([m1, m2, m3, m4].some(isNaN) || !(m1 < m2 && m2 <= m3 && m3 < m4)) {
      return {
        valid: false,
        isEightHours: false,
        summaryText: 'รูปแบบเวลาไม่ถูกต้อง (ต้องเรียง เข้างาน < พักเริ่ม <= พักสิ้นสุด < เลิกงาน)'
      };
    }

    const workMin = (m2 - m1) + (m4 - m3);
    const breakMin = m3 - m2;
    const otStartHHMM = minutesToHHMM(m4 + 30);
    const workHoursText = formatDurationThai(workMin);
    const breakText = formatDurationThai(breakMin);
    const isEightHours = workMin === 480;

    return {
      valid: true,
      isEightHours,
      workMin,
      breakMin,
      summaryText: isEightHours
        ? `ทำงาน ${workHoursText} (พัก ${breakText}) · OT นับหลัง ${otStartHHMM} น.`
        : `รวมทำงาน ${workHoursText} (ต้องครบ 8 ชม.)`
    };
  }

  function evaluateAttendanceMetrics(nowDate, type, user) {
    const nowMin = nowDate.getHours() * 60 + nowDate.getMinutes();
    const startMin = timeToMinutes((user && user.shiftStart) || DEFAULT_SHIFT.shiftStart);
    const breakStartMin = timeToMinutes((user && user.breakStart) || DEFAULT_SHIFT.breakStart);
    const breakEndMin = timeToMinutes((user && user.breakEnd) || DEFAULT_SHIFT.breakEnd);
    const endMin = timeToMinutes((user && user.shiftEnd) || DEFAULT_SHIFT.shiftEnd);

    if (type === 'เข้าเช้า' || type === 'เข้างาน') {
      const lateMin = nowMin - startMin;
      if (lateMin <= 0) return { statusText: 'ตรงเวลา', otHours: 0, lateMinutes: 0 };
      return { statusText: `สาย ${formatDurationThai(lateMin)}`, otHours: 0, lateMinutes: lateMin };
    }

    if (type === 'ออกพัก') {
      if (user && user.shiftType === 'flexible') {
        return { statusText: `ออกพัก ${formatTimeHHMM(nowDate)} น.`, otHours: 0, lateMinutes: 0 };
      }
      const diffBreak = nowMin - breakStartMin;
      if (diffBreak < 0) return { statusText: `ออกพักก่อน ${formatDurationThai(Math.abs(diffBreak))}`, otHours: 0, lateMinutes: 0 };
      return { statusText: 'ออกพักปกติ', otHours: 0, lateMinutes: 0 };
    }

    if (type === 'เข้าบ่าย') {
      if (user && user.shiftType === 'flexible') {
        return { statusText: 'เข้าบ่ายตรงเวลา', otHours: 0, lateMinutes: 0 };
      }
      const lateAft = nowMin - breakEndMin;
      if (lateAft <= 0) return { statusText: 'เข้าบ่ายตรงเวลา', otHours: 0, lateMinutes: 0 };
      return { statusText: `เข้าบ่ายสาย ${formatDurationThai(lateAft)}`, otHours: 0, lateMinutes: lateAft };
    }

    const diffEnd = nowMin - endMin;
    if (diffEnd >= 30) {
      const otHours = Math.floor(diffEnd / 30) * 0.5;
      return { statusText: `OT ${otHours} ชม.`, otHours, lateMinutes: 0 };
    }
    if (type === 'ออก OT') {
      return { statusText: `ยังไม่ถึงเวลา OT (นับหลัง ${minutesToHHMM(endMin + 30)} น.)`, otHours: 0, lateMinutes: 0 };
    }
    if (diffEnd < 0) {
      return { statusText: `ออกก่อน ${formatDurationThai(Math.abs(diffEnd))}`, otHours: 0, lateMinutes: 0 };
    }
    return { statusText: 'ออกเย็นปกติ', otHours: 0, lateMinutes: 0 };
  }

  function buildDemoDailySummary(db, targetDate) {
    const approvedUsers = db.users.filter((u) => u.status === 'approved');
    const now = new Date();
    const todayIso = getLocalDateIso(now);
    const nowMin = now.getHours() * 60 + now.getMinutes();

    const items = [];
    const lateAlerts = [];
    let totalLateCount = 0;
    let totalOtHours = 0;
    let totalOtPay = 0;

    approvedUsers.forEach((u) => {
      const uLogs = db.logs.filter((l) => l.userId === u.userId && l.timestamp.startsWith(targetDate));
      const inLogs = uLogs.filter((l) => l.type === 'เข้างาน');
      const outLogs = uLogs.filter((l) => l.type === 'ออกงาน');
      const firstIn = inLogs.length ? inLogs[inLogs.length - 1] : null;
      const lastOut = outLogs.length ? outLogs[0] : null;

      const checkInTime = firstIn ? firstIn.timestamp.split(' ')[1].slice(0, 5) : '';
      const checkOutTime = lastOut ? lastOut.timestamp.split(' ')[1].slice(0, 5) : '';

      let lateMinutes = 0;
      if (firstIn) {
        lateMinutes = firstIn.lateMinutes > 0
          ? firstIn.lateMinutes
          : Math.max(0, timeToMinutes(checkInTime) - timeToMinutes(u.shiftStart || DEFAULT_SHIFT.shiftStart));
      }

      let otHours = 0;
      if (lastOut) {
        if (lastOut.otHours > 0) {
          otHours = lastOut.otHours;
        } else {
          const diffOut = timeToMinutes(checkOutTime) - timeToMinutes(u.shiftEnd || DEFAULT_SHIFT.shiftEnd);
          otHours = diffOut >= 30 ? Math.floor(diffOut / 30) * 0.5 : 0;
        }
      }

      const otRate = Number(u.otRate || 0);
      const basePay = Number(u.basePay || 0);
      const extraPay = Number(u.extraPay || 0);
      const otPay = Math.round(otHours * otRate * 100) / 100;
      const dailyBase = u.payType === 'daily' ? basePay : Math.round((basePay / 30) * 100) / 100;

      let alertType = 'ok';
      let alertText = firstIn ? 'ตรงเวลา' : 'ยังไม่เข้างาน';
      if (lateMinutes > 0) {
        alertType = 'late';
        alertText = `สาย ${formatDurationThai(lateMinutes)}`;
        totalLateCount++;
        lateAlerts.push({
          userId: u.userId,
          name: u.name,
          department: u.department,
          shiftStart: u.shiftStart,
          checkInTime,
          lateMinutes,
          alertText: `เข้า ${checkInTime} น. (สาย ${formatDurationThai(lateMinutes)})`
        });
      } else if (!firstIn && targetDate === todayIso && nowMin > timeToMinutes(u.shiftStart || DEFAULT_SHIFT.shiftStart)) {
        const overdueMin = nowMin - timeToMinutes(u.shiftStart || DEFAULT_SHIFT.shiftStart);
        alertType = 'missing';
        alertText = `ยังไม่เข้างาน (เลย ${formatDurationThai(overdueMin)})`;
        lateAlerts.push({
          userId: u.userId,
          name: u.name,
          department: u.department,
          shiftStart: u.shiftStart,
          checkInTime: '-',
          lateMinutes: overdueMin,
          alertText: `ยังไม่ลงเวลาเข้างาน (เลยกะ ${u.shiftStart} น. มาแล้ว ${formatDurationThai(overdueMin)})`
        });
      }

      totalOtHours += otHours;
      totalOtPay += otPay;

      items.push({
        userId: u.userId,
        name: u.name,
        role: u.role,
        department: u.department,
        shiftSummary: formatShiftSummary(u),
        checkInTime: checkInTime || '-',
        checkOutTime: checkOutTime || '-',
        lateMinutes,
        alertType,
        alertText,
        otHours,
        otRate,
        otPay,
        payType: u.payType || 'monthly',
        basePay,
        dailyBase,
        extraPay
      });
    });

    return {
      date: targetDate,
      totalEmployees: approvedUsers.length,
      totalLateCount,
      totalOtHours: Math.round(totalOtHours * 10) / 10,
      totalOtPay: Math.round(totalOtPay * 100) / 100,
      lateAlerts,
      items
    };
  }

  function buildDemoDashboard(db, scope, mode, periodPrefix, targetUserId, includePayroll) {
    let users = db.users.filter((u) => u.status === 'approved');
    if (targetUserId) {
      users = users.filter((u) => u.userId === targetUserId);
    }

    const now = new Date();
    const todayIso = getLocalDateIso(now);
    const nowMin = now.getHours() * 60 + now.getMinutes();

    const employees = [];
    const lateAlerts = [];
    let totalWorkDays = 0;
    let totalLateDays = 0;
    let totalLateMinutes = 0;
    let totalOtHours = 0;
    let totalOtPay = 0;
    let totalEstimatedPay = 0;

    users.forEach((u) => {
      const uLogs = db.logs.filter((l) => {
        if (l.userId !== u.userId || !l.timestamp.startsWith(periodPrefix)) return false;
        if (mode === 'half1' || mode === 'half2') {
          const dayNum = Number(l.timestamp.slice(8, 10));
          if (mode === 'half1' && (dayNum < 1 || dayNum > 15)) return false;
          if (mode === 'half2' && dayNum < 16) return false;
        }
        return true;
      });
      const byDate = {};
      uLogs.forEach((l) => {
        const dKey = l.timestamp.slice(0, 10);
        if (!byDate[dKey]) byDate[dKey] = [];
        byDate[dKey].push(l);
      });

      const dateKeys = Object.keys(byDate).sort().reverse();
      let empWorkDays = 0;
      let empLateDays = 0;
      let empLateMinutes = 0;
      let empOtHours = 0;
      const days = [];

      dateKeys.forEach((dKey) => {
        const dLogs = byDate[dKey];
        const inLogs = dLogs.filter((l) => l.type === 'เข้างาน');
        const outLogs = dLogs.filter((l) => l.type === 'ออกงาน');
        const firstIn = inLogs.length ? inLogs[inLogs.length - 1] : null;
        const lastOut = outLogs.length ? outLogs[0] : null;

        const checkInTime = firstIn ? firstIn.timestamp.split(' ')[1].slice(0, 5) : '-';
        const checkOutTime = lastOut ? lastOut.timestamp.split(' ')[1].slice(0, 5) : '-';
        if (firstIn || lastOut) empWorkDays++;

        const lateMin = firstIn
          ? (firstIn.lateMinutes > 0
              ? firstIn.lateMinutes
              : Math.max(0, timeToMinutes(checkInTime) - timeToMinutes(u.shiftStart || DEFAULT_SHIFT.shiftStart)))
          : 0;

        let otH = 0;
        if (lastOut) {
          if (lastOut.otHours > 0) {
            otH = lastOut.otHours;
          } else {
            const diffOut = timeToMinutes(checkOutTime) - timeToMinutes(u.shiftEnd || DEFAULT_SHIFT.shiftEnd);
            otH = diffOut >= 30 ? Math.floor(diffOut / 30) * 0.5 : 0;
          }
        }

        if (lateMin > 0) {
          empLateDays++;
          empLateMinutes += lateMin;
        }
        empOtHours += otH;

        const dayRec = {
          date: dKey,
          checkInTime,
          checkOutTime,
          lateMinutes: lateMin,
          otHours: Math.round(otH * 10) / 10,
          statusText: lateMin > 0 ? `สาย ${formatDurationThai(lateMin)}` : (firstIn ? 'ตรงเวลา' : 'ออกงานอย่างเดียว')
        };
        if (includePayroll) {
          const uBase = Number(u.basePay || 0);
          const dayBase = u.payType === 'daily' ? uBase : Math.round((uBase / 30) * 100) / 100;
          const dayOtPay = Math.round(otH * Number(u.otRate || 0) * 100) / 100;
          dayRec.dayBasePay = dayBase;
          dayRec.dayOtPay = dayOtPay;
          dayRec.dayIncome = Math.round((dayBase + dayOtPay) * 100) / 100;
        }
        days.push(dayRec);
      });

      if (mode === 'day') {
        const todayRec = days.length ? days[0] : null;
        if (todayRec && todayRec.lateMinutes > 0) {
          lateAlerts.push({
            userId: u.userId,
            name: u.name,
            alertText: `เข้า ${todayRec.checkInTime} น. (สาย ${formatDurationThai(todayRec.lateMinutes)})`
          });
        } else if (!todayRec && periodPrefix === todayIso && nowMin > timeToMinutes(u.shiftStart || DEFAULT_SHIFT.shiftStart)) {
          const overdue = nowMin - timeToMinutes(u.shiftStart || DEFAULT_SHIFT.shiftStart);
          lateAlerts.push({
            userId: u.userId,
            name: u.name,
            alertText: `ยังไม่ลงเวลาเข้างาน (เลยกะ ${u.shiftStart} น. มาแล้ว ${formatDurationThai(overdue)})`
          });
        }
      }

      empOtHours = Math.round(empOtHours * 10) / 10;
      totalWorkDays += empWorkDays;
      totalLateDays += empLateDays;
      totalLateMinutes += empLateMinutes;
      totalOtHours += empOtHours;

      const empObj = {
        userId: u.userId,
        name: u.name,
        department: u.department,
        role: u.role,
        pictureUrl: u.pictureUrl || '',
        shiftSummary: formatShiftSummary(u),
        workDays: empWorkDays,
        lateDays: empLateDays,
        lateMinutes: empLateMinutes,
        otHours: empOtHours,
        days
      };

      if (includePayroll) {
        const otRate = Number(u.otRate || 0);
        const basePay = Number(u.basePay || 0);
        const extraPay = Number(u.extraPay || 0);
        const otPay = Math.round(empOtHours * otRate * 100) / 100;
        const isHalf = mode === 'half1' || mode === 'half2';
        let baseEarned = 0;
        if (u.payType === 'daily') {
          baseEarned = empWorkDays * basePay;
        } else if (isHalf) {
          baseEarned = Math.round((basePay / 2) * 100) / 100;
        } else if (mode === 'month') {
          baseEarned = basePay;
        } else {
          baseEarned = empWorkDays > 0 ? Math.round((basePay / 30) * 100) / 100 : 0;
        }
        const extraEarned = isHalf
          ? Math.round((extraPay / 2) * 100) / 100
          : (mode === 'month' ? extraPay : 0);
        const estimatedPay = Math.round((baseEarned + extraEarned + otPay) * 100) / 100;

        empObj.payType = u.payType || 'monthly';
        empObj.basePay = basePay;
        empObj.extraPay = extraPay;
        empObj.otRate = otRate;
        empObj.otPay = otPay;
        empObj.baseEarned = Math.round(baseEarned * 100) / 100;
        empObj.extraEarned = extraEarned;
        empObj.estimatedPay = estimatedPay;
        if (scope === 'all') {
          empObj.bankName = u.bankName || '';
          empObj.bankAccount = u.bankAccount || '';
        }

        totalOtPay += otPay;
        totalEstimatedPay += estimatedPay;
      }

      employees.push(empObj);
    });

    const totals = {
      employeesCount: employees.length,
      totalWorkDays,
      totalLateDays,
      totalLateMinutes,
      totalOtHours: Math.round(totalOtHours * 10) / 10
    };
    if (includePayroll) {
      totals.totalOtPay = Math.round(totalOtPay * 100) / 100;
      totals.totalEstimatedPay = Math.round(totalEstimatedPay * 100) / 100;
    }

    return { scope, mode, period: periodPrefix, totals, lateAlerts, employees };
  }

  function formatPeriodLabel(mode, period) {
    if (mode === 'half1') return `งวด 1 (1–15) เดือน ${period}`;
    if (mode === 'half2') return `งวด 2 (16–สิ้นเดือน) เดือน ${period}`;
    if (mode === 'month') return `ทั้งเดือน ${period}`;
    return `วันที่ ${period}`;
  }

  function formatMoney(num) {
    return Number(num || 0).toLocaleString('th-TH', { maximumFractionDigits: 2 });
  }

  function formatDurationThai(totalMinutes) {
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    if (h > 0 && m > 0) return `${h} ชม. ${m} นาที`;
    if (h > 0) return `${h} ชม.`;
    return `${m} นาที`;
  }

  function renderTimeStatusTag(statusText) {
    if (!statusText) return '';
    let cls = 'ok';
    if (statusText.startsWith('OT')) cls = 'ot';
    else if (statusText.startsWith('สาย') || statusText.startsWith('ออกก่อน')) cls = 'late';
    return `<span class="time-status-tag ${cls}">${escapeHtml(statusText)}</span>`;
  }

  /**
   * ส่งการ์ดยืนยันการลงเวลากลับเข้าห้องแชต LINE OA ผ่าน liff.sendMessages() (ฟรี ไม่หักโควต้า)
   * เงื่อนไข: เปิดผ่านแอป LINE ในห้องแชต และเปิด Scope chat_message.write ใน LINE Developers Console
   */
  async function sendLiffAttendanceMessage(record) {
    if (state.isDemo) {
      return { sent: false, reason: 'โหมดทดสอบ' };
    }
    if (typeof liff === 'undefined') {
      return { sent: false, reason: 'ไม่พบ LIFF SDK' };
    }
    if (!liff.isInClient()) {
      return { sent: false, reason: 'กรุณาเปิดลิงก์จากในแชตแอป LINE' };
    }
    const ctx = liff.getContext ? liff.getContext() : null;
    if (ctx && ctx.type && !['utou', 'group', 'room'].includes(ctx.type)) {
      return { sent: false, reason: `ไม่ได้เปิดจากห้องแชต (${ctx.type})` };
    }

    const colorMap = {
      'เข้าเช้า': '#059669',
      'เข้างาน': '#059669',
      'ออกพัก': '#d97706',
      'เข้าบ่าย': '#2563eb',
      'ออกเย็น': '#ea580c',
      'ออกงาน': '#ea580c',
      'ออก OT': '#6d28d9'
    };
    const headerColor = colorMap[record.type] || '#059669';
    const timePart = (record.timestamp || '').split(' ')[1] || '';
    const datePart = (record.timestamp || '').split(' ')[0] || '';
    const statusText = record.timeStatus || '-';
    const areaText = record.areaStatus || '-';

    const flexMessage = {
      type: 'flex',
      altText: `✅ บันทึก${record.type}สำเร็จ: ${record.name} เวลา ${timePart.slice(0, 5)} น.`,
      contents: {
        type: 'bubble',
        size: 'kilo',
        header: {
          type: 'box',
          layout: 'vertical',
          backgroundColor: headerColor,
          paddingAll: '14px',
          contents: [
            {
              type: 'text',
              text: `✅ บันทึก${record.type}สำเร็จ`,
              color: '#ffffff',
              weight: 'bold',
              size: 'md'
            },
            {
              type: 'text',
              text: state.settings.locationName || 'โรงงานปูคา',
              color: '#ecfdf5',
              size: 'xs',
              margin: 'xs'
            }
          ]
        },
        body: {
          type: 'box',
          layout: 'vertical',
          spacing: 'sm',
          paddingAll: '14px',
          contents: [
            {
              type: 'box',
              layout: 'baseline',
              contents: [
                { type: 'text', text: 'พนักงาน', color: '#64748b', size: 'sm', flex: 2 },
                { type: 'text', text: String(record.name || '-'), color: '#0f172a', weight: 'bold', size: 'sm', flex: 4 }
              ]
            },
            {
              type: 'box',
              layout: 'baseline',
              contents: [
                { type: 'text', text: 'วันที่', color: '#64748b', size: 'sm', flex: 2 },
                { type: 'text', text: datePart || '-', color: '#0f172a', size: 'sm', flex: 4 }
              ]
            },
            {
              type: 'box',
              layout: 'baseline',
              contents: [
                { type: 'text', text: 'เวลา', color: '#64748b', size: 'sm', flex: 2 },
                { type: 'text', text: `${timePart.slice(0, 5)} น.`, color: headerColor, weight: 'bold', size: 'md', flex: 4 }
              ]
            },
            {
              type: 'box',
              layout: 'baseline',
              contents: [
                { type: 'text', text: 'สถานะ', color: '#64748b', size: 'sm', flex: 2 },
                { type: 'text', text: statusText, color: '#0f172a', size: 'sm', flex: 4 }
              ]
            },
            {
              type: 'box',
              layout: 'baseline',
              contents: [
                { type: 'text', text: 'พื้นที่', color: '#64748b', size: 'sm', flex: 2 },
                { type: 'text', text: areaText, color: '#0f172a', size: 'sm', flex: 4 }
              ]
            }
          ]
        }
      }
    };

    try {
      await liff.sendMessages([flexMessage]);
      return { sent: true };
    } catch (err) {
      // Fallback เป็นข้อความธรรมดาเผื่อบางกรณี Flex ส่งไม่ผ่าน
      try {
        await liff.sendMessages([
          {
            type: 'text',
            text: `✅ บันทึก${record.type}สำเร็จ\nชื่อ: ${record.name}\nเวลา: ${record.timestamp}\nสถานะ: ${statusText}\nพื้นที่: ${areaText}`
          }
        ]);
        return { sent: true };
      } catch (err2) {
        const msg = (err2 && err2.message) || (err && err.message) || 'ส่งข้อความไม่สำเร็จ';
        return { sent: false, reason: msg };
      }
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
