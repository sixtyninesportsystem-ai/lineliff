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

  const DEFAULT_SHIFT = {
    shiftType: 'normal',
    shiftStart: '08:00',
    breakStart: '12:00',
    breakEnd: '13:00',
    shiftEnd: '17:00'
  };

  const BANK_OPTIONS = [
    'ธนาคารกสิกรไทย (KBank)', 'ธนาคารไทยพาณิชย์ (SCB)', 'ธนาคารกรุงเทพ (BBL)',
    'ธนาคารกรุงไทย (KTB)', 'ธนาคารกรุงศรีอยุธยา (BAY)', 'ธนาคารทหารไทยธนชาต (ttb)',
    'ธนาคารออมสิน (GSB)', 'ธ.ก.ส. (BAAC)', 'ธนาคารอาคารสงเคราะห์ (GHB)',
    'ธนาคารซีไอเอ็มบี ไทย (CIMB)', 'ธนาคารยูโอบี (UOB)', 'ธนาคารเกียรตินาคินภัทร (KKP)',
    'ธนาคารแลนด์ แอนด์ เฮ้าส์ (LH Bank)', 'ธนาคารทิสโก้ (TISCO)', 'พร้อมเพย์ (PromptPay)'
  ];

  // ==========================================================================
  // Application State
  // ==========================================================================
  const state = {
    isDemo: IS_DEMO,
    demoRole: 'user',
    demoGpsMode: 'in',
    lineProfile: null,
    user: null,
    settings: Object.assign({
      locationName: 'โรงงานปูคา',
      latitude: 18.7695104,
      longitude: 99.1100928,
      radiusMeters: 100
    }, CONFIG.DEFAULT_FACTORY || {}),
    gps: { latitude: null, longitude: null, distance: null, inArea: false, error: null },
    allowedLocations: [],
    locations: [],
    pendingActionType: null,
    todayLogs: [],
    todayPlan: [],
    myOtRequests: [],
    myLeaves: [],
    pendingCount: 0,
    hrPendingOtCount: 0,
    allLogs: [],
    users: [],
    otMode: 'ปกติ', // 'ปกติ' | 'ย้อนหลัง'
    myDashMode: 'day',
    adminDashMode: 'day',
    adminDashboard: null,
    dailyAlerts: [],
    alertFilter: 'all'
  };

  // ==========================================================================
  // DOM Elements
  // ==========================================================================
  const $ = (id) => document.getElementById(id);
  const el = {
    demoBar: $('demoBar'), demoRoleSelect: $('demoRoleSelect'), demoGpsSelect: $('demoGpsSelect'),
    loadingView: $('loadingView'), loadingText: $('loadingText'), loadingRetryBtn: $('loadingRetryBtn'),
    registerView: $('registerView'), pendingView: $('pendingView'), mainApp: $('mainApp'),
    regAvatar: $('regAvatar'), registerForm: $('registerForm'), regName: $('regName'),
    regDept: $('regDept'), regBank: $('regBank'), regBankAccount: $('regBankAccount'), regSubmitBtn: $('regSubmitBtn'),
    pendingMessage: $('pendingMessage'), recheckStatusBtn: $('recheckStatusBtn'),
    factoryTitle: $('factoryTitle'), headerDateShort: $('headerDateShort'),
    viewModeMobileBtn: $('viewModeMobileBtn'), viewModePcBtn: $('viewModePcBtn'),
    userAvatar: $('userAvatar'), userNameDisplay: $('userNameDisplay'),
    userRoleTag: $('userRoleTag'), userDeptDisplay: $('userDeptDisplay'), userShiftDisplay: $('userShiftDisplay'),
    superPendingBanner: $('superPendingBanner'), superPendingText: $('superPendingText'), goApprovalsBtn: $('goApprovalsBtn'),
    liveClock: $('liveClock'), liveDate: $('liveDate'),
    gpsRadiusLabel: $('gpsRadiusLabel'), gpsStatusBox: $('gpsStatusBox'), gpsIcon: $('gpsIcon'),
    gpsStatusText: $('gpsStatusText'), gpsDistanceText: $('gpsDistanceText'),
    refreshGpsBtn: $('refreshGpsBtn'), requestGpsPermBtn: $('requestGpsPermBtn'), privilegedGpsNote: $('privilegedGpsNote'),
    scanSectionCard: $('scanSectionCard'), userOtSectionCard: $('userOtSectionCard'),
    scanProgressBadge: $('scanProgressBadge'), sequentialButtonsList: $('sequentialButtonsList'),
    openLeaveTodayBtn: $('openLeaveTodayBtn'), openLeaveAdvanceBtn: $('openLeaveAdvanceBtn'), myLeavesList: $('myLeavesList'),
    leaveModal: $('leaveModal'), leaveModalTitle: $('leaveModalTitle'), leavePreviewImg: $('leavePreviewImg'), leaveForm: $('leaveForm'),
    leaveTypeSelect: $('leaveTypeSelect'), leaveDurationSelect: $('leaveDurationSelect'),
    leaveCustomTimeWrap: $('leaveCustomTimeWrap'), leaveStartTime: $('leaveStartTime'), leaveEndTime: $('leaveEndTime'),
    leaveStartDate: $('leaveStartDate'), leaveEndDate: $('leaveEndDate'), leaveReasonInput: $('leaveReasonInput'),
    leaveCancelBtn: $('leaveCancelBtn'), leaveSubmitBtn: $('leaveSubmitBtn'),
    toggleUserOtFormBtn: $('toggleUserOtFormBtn'), userOtForm: $('userOtForm'), userOtDate: $('userOtDate'),
    userOtStart: $('userOtStart'), userOtEnd: $('userOtEnd'), userOtNote: $('userOtNote'),
    userOtCancelBtn: $('userOtCancelBtn'), userOtSubmitBtn: $('userOtSubmitBtn'), myOtRequestsList: $('myOtRequestsList'),
    todayCountBadge: $('todayCountBadge'), todayLogsList: $('todayLogsList'),

    tabAttendance: $('tabAttendance'), tabMyDashboard: $('tabMyDashboard'), tabManage: $('tabManage'),
    navAttendance: $('navAttendance'), navMyDashboard: $('navMyDashboard'), navManage: $('navManage'), navManageLabel: $('navManageLabel'),

    myDashPeriodLabel: $('myDashPeriodLabel'), myDashModeDay: $('myDashModeDay'),
    myDashModeHalf1: $('myDashModeHalf1'), myDashModeHalf2: $('myDashModeHalf2'), myDashModeMonth: $('myDashModeMonth'),
    myDashDate: $('myDashDate'), myDashMonth: $('myDashMonth'), reloadMyDashBtn: $('reloadMyDashBtn'),
    myStatWorkDays: $('myStatWorkDays'), myStatLate: $('myStatLate'), myStatOtHours: $('myStatOtHours'),
    myStatIncome: $('myStatIncome'), myDashIncomeBar: $('myDashIncomeBar'), myDashLateInfo: $('myDashLateInfo'), myDashDaysList: $('myDashDaysList'),

    menuEmployees: $('menuEmployees'), menuHistory: $('menuHistory'), menuRetro: $('menuRetro'),
    menuOt: $('menuOt'), menuOtBadge: $('menuOtBadge'), menuAlerts: $('menuAlerts'),
    menuApprovals: $('menuApprovals'), menuApprovalBadge: $('menuApprovalBadge'), menuPayroll: $('menuPayroll'),
    panelEmployees: $('panelEmployees'), panelHistory: $('panelHistory'), panelRetro: $('panelRetro'),
    panelOt: $('panelOt'), panelAlerts: $('panelAlerts'), panelApprovals: $('panelApprovals'), panelPayroll: $('panelPayroll'),
    alertsDateInput: $('alertsDateInput'), reloadAlertsBtn: $('reloadAlertsBtn'),
    alertsTotalPill: $('alertsTotalPill'), alertsFilterBar: $('alertsFilterBar'), alertsCenterList: $('alertsCenterList'),

    empTabScheduleBtn: $('empTabScheduleBtn'), empTabProfileBtn: $('empTabProfileBtn'), empTabGpsBtn: $('empTabGpsBtn'),
    empScheduleSection: $('empScheduleSection'), empProfileSection: $('empProfileSection'), empGpsSection: $('empGpsSection'),
    schedUserSelect: $('schedUserSelect'), schedMonthInput: $('schedMonthInput'), loadScheduleBtn: $('loadScheduleBtn'),
    schedUserSearchInput: $('schedUserSearchInput'), schedUserToggleBtn: $('schedUserToggleBtn'), schedUserDropdown: $('schedUserDropdown'),
    profileUserSearchInput: $('profileUserSearchInput'), profileUserToggleBtn: $('profileUserToggleBtn'), profileUserDropdown: $('profileUserDropdown'),
    superScheduleEditor: $('superScheduleEditor'), editSchedDate: $('editSchedDate'),
    editR1In: $('editR1In'), editR1Out: $('editR1Out'), editR2In: $('editR2In'), editR2Out: $('editR2Out'),
    saveScheduleBtn: $('saveScheduleBtn'), scheduleTableWrap: $('scheduleTableWrap'),
    schedFloatingNav: $('schedFloatingNav'), schedTopScroll: $('schedTopScroll'), schedTopScrollInner: $('schedTopScrollInner'),
    schedScrollLeftBtn: $('schedScrollLeftBtn'), schedScrollRightBtn: $('schedScrollRightBtn'),
    reloadUsersBtn: $('reloadUsersBtn'), usersList: $('usersList'),
    settingsForm: $('settingsForm'), setLocId: $('setLocId'), locFormTitle: $('locFormTitle'),
    resetLocFormBtn: $('resetLocFormBtn'), locationsList: $('locationsList'),
    setLocationName: $('setLocationName'), setLat: $('setLat'),
    setLng: $('setLng'), setRadius: $('setRadius'), setLocStatus: $('setLocStatus'),
    useCurrentGpsBtn: $('useCurrentGpsBtn'), saveSettingsBtn: $('saveSettingsBtn'),

    filterDate: $('filterDate'), filterSearch: $('filterSearch'), filterType: $('filterType'),
    filterStatus: $('filterStatus'), applyFilterBtn: $('applyFilterBtn'), exportCsvBtn: $('exportCsvBtn'), allLogsList: $('allLogsList'),

    retroForm: $('retroForm'), retroUserSelect: $('retroUserSelect'), retroDateInput: $('retroDateInput'),
    retroTimeInput: $('retroTimeInput'), retroSlotSelect: $('retroSlotSelect'), retroOtHint: $('retroOtHint'),
    retroNoteInput: $('retroNoteInput'), retroCancelBtn: $('retroCancelBtn'), retroSaveBtn: $('retroSaveBtn'),
    retroStatusFilter: $('retroStatusFilter'), retroList: $('retroList'),

    otModeNormalBtn: $('otModeNormalBtn'), otModeRetroBtn: $('otModeRetroBtn'),
    otForm: $('otForm'), otEditId: $('otEditId'), otFormTitle: $('otFormTitle'),
    addOtRowBtn: $('addOtRowBtn'), otRowsContainer: $('otRowsContainer'),
    otCancelBtn: $('otCancelBtn'), otSaveBtn: $('otSaveBtn'), otStatusFilter: $('otStatusFilter'), otList: $('otList'),

    reloadApprovalsBtn: $('reloadApprovalsBtn'), approvalsList: $('approvalsList'),

    paySubCalcBtn: $('paySubCalcBtn'), paySubHistoryBtn: $('paySubHistoryBtn'),
    payrollCalcSection: $('payrollCalcSection'), payrollHistorySection: $('payrollHistorySection'),
    adminDashModeDay: $('adminDashModeDay'), adminDashModeHalf1: $('adminDashModeHalf1'),
    adminDashModeHalf2: $('adminDashModeHalf2'), adminDashModeMonth: $('adminDashModeMonth'),
    adminDailyDate: $('adminDailyDate'), adminDailyMonth: $('adminDailyMonth'), adminDashUserFilter: $('adminDashUserFilter'),
    reloadAdminDailyBtn: $('reloadAdminDailyBtn'), exportAdminDailyCsvBtn: $('exportAdminDailyCsvBtn'),
    adminStatWorkDays: $('adminStatWorkDays'), adminStatLate: $('adminStatLate'),
    adminStatOtHours: $('adminStatOtHours'), adminStatOtPay: $('adminStatOtPay'),
    adminTotalPayrollBar: $('adminTotalPayrollBar'), adminDailyAlertBox: $('adminDailyAlertBox'), adminDailyList: $('adminDailyList'),
    payoutFilterDate: $('payoutFilterDate'), payoutFilterType: $('payoutFilterType'),
    payoutFilterStatus: $('payoutFilterStatus'), loadPayoutsBtn: $('loadPayoutsBtn'), payoutsList: $('payoutsList'),

    confirmModal: $('confirmModal'), confirmSummary: $('confirmSummary'), confirmDetails: $('confirmDetails'),
    confirmCancelBtn: $('confirmCancelBtn'), confirmOkBtn: $('confirmOkBtn'),
    signatureModal: $('signatureModal'), sigSummaryText: $('sigSummaryText'), sigCanvas: $('sigCanvas'),
    sigHintText: $('sigHintText'), sigClearBtn: $('sigClearBtn'), sigCancelBtn: $('sigCancelBtn'), sigConfirmBtn: $('sigConfirmBtn'),
    alertModal: $('alertModal'), alertIcon: $('alertIcon'), alertImage: $('alertImage'), alertTitle: $('alertTitle'),
    alertMessage: $('alertMessage'), alertCloseBtn: $('alertCloseBtn')
  };

  // ==========================================================================
  // Bootstrap & Auth
  // ==========================================================================
  async function bootstrap() {
    initViewMode();
    startClock();
    el.regBank.innerHTML = buildBankOptionsHtml('');
    initStaticTime24Pickers();
    initDefaultDates();
    bindEvents();

    if (state.isDemo) {
      el.demoBar.classList.remove('hidden');
      await initDemoSession();
    } else {
      await initLiveLiffSession();
    }
  }

  function applyViewMode(mode) {
    const isPc = mode === 'pc';
    document.body.classList.toggle('view-pc', isPc);
    if (el.viewModeMobileBtn) el.viewModeMobileBtn.classList.toggle('active', !isPc);
    if (el.viewModePcBtn) el.viewModePcBtn.classList.toggle('active', isPc);
    try { localStorage.setItem('prompt_sport_view_mode', isPc ? 'pc' : 'mobile'); } catch (_) {}
  }

  function initViewMode() {
    let saved = '';
    try { saved = localStorage.getItem('prompt_sport_view_mode') || ''; } catch (_) {}
    const initial = saved === 'pc' || saved === 'mobile'
      ? saved
      : (window.innerWidth >= 960 ? 'pc' : 'mobile');
    applyViewMode(initial);
    if (el.viewModeMobileBtn) el.viewModeMobileBtn.addEventListener('click', () => applyViewMode('mobile'));
    if (el.viewModePcBtn) el.viewModePcBtn.addEventListener('click', () => applyViewMode('pc'));
  }

  function initDefaultDates() {
    const today = getLocalDateIso(new Date());
    const month = today.slice(0, 7);
    el.myDashDate.value = today;
    el.myDashMonth.value = month;
    el.schedMonthInput.value = month;
    el.editSchedDate.value = today;
    el.filterDate.value = today;
    el.retroDateInput.value = today;
    if (el.userOtDate) el.userOtDate.value = today;
    el.adminDailyDate.value = today;
    el.adminDailyMonth.value = month;
    if (el.alertsDateInput) el.alertsDateInput.value = today;
    el.payoutFilterDate.value = '';
  }

  async function initLiveLiffSession() {
    if (el.loadingRetryBtn) el.loadingRetryBtn.classList.add('hidden');
    showView('loading', 'กำลังเชื่อมต่อ LINE LIFF...');
    try {
      await liff.init({ liffId: CONFIG.LIFF_ID });
      if (!liff.isLoggedIn()) {
        liff.login();
        return;
      }
      try { sessionStorage.removeItem('liff_id_token_retried'); } catch (_) {}
      const profile = await liff.getProfile();
      state.lineProfile = {
        userId: profile.userId,
        displayName: profile.displayName,
        pictureUrl: profile.pictureUrl || createAvatarSvg(profile.displayName.charAt(0) || 'U', '#06c755')
      };
      await loadUserAndAppState();
    } catch (err) {
      const msg = String((err && err.message) || err || '');
      const isTokenExpErr = msg.includes('ID_TOKEN') || msg.includes('"exp"') || msg.toLowerCase().includes('expired');

      if (isTokenExpErr && typeof liff !== 'undefined') {
        let lastRetry = 0;
        try { lastRetry = Number(sessionStorage.getItem('liff_id_token_retried') || 0); } catch (_) {}
        if (!lastRetry || (Date.now() - lastRetry) > 120000) {
          try { sessionStorage.setItem('liff_id_token_retried', String(Date.now())); } catch (_) {}
          showView('loading', 'เซสชัน LINE หมดอายุ กำลังเชื่อมต่อใหม่อัตโนมัติ...');
          try { if (liff.isLoggedIn()) liff.logout(); } catch (_) {}
          try {
            liff.login({ redirectUri: window.location.href });
            return;
          } catch (_) {}
        }
        showView(
          'loading',
          'เชื่อมต่อ LINE ไม่สำเร็จ (เซสชันหมดอายุหรือเวลาในมือถือไม่ตรง)\n\nกรุณากด "ลองเชื่อมต่อใหม่" หรือเปิด "ตั้งเวลาอัตโนมัติ" ในตั้งค่ามือถือ'
        );
      } else {
        showView('loading', 'เชื่อมต่อ LINE LIFF ไม่สำเร็จ: ' + msg);
      }

      if (el.loadingRetryBtn) {
        el.loadingRetryBtn.classList.remove('hidden');
        el.loadingRetryBtn.onclick = () => {
          try { sessionStorage.removeItem('liff_id_token_retried'); } catch (_) {}
          try { if (typeof liff !== 'undefined' && liff.isLoggedIn()) liff.logout(); } catch (_) {}
          window.location.reload();
        };
      }
    }
  }

  async function initDemoSession() {
    showView('loading', 'กำลังเปิดโหมดทดสอบ v2...');
    const map = {
      user: { userId: 'U_DEMO_USER', displayName: 'นิว', pictureUrl: createAvatarSvg('น', '#059669') },
      hr: { userId: 'U_DEMO_HR', displayName: 'นนท์', pictureUrl: createAvatarSvg('น', '#2563eb') },
      super: { userId: 'U_DEMO_SUPER', displayName: 'พร้อม', pictureUrl: createAvatarSvg('พ', '#7c3aed') },
      pending: { userId: 'U_DEMO_PENDING', displayName: 'บอย', pictureUrl: createAvatarSvg('บ', '#d97706') },
      unregistered: { userId: 'U_DEMO_NEW_' + Date.now().toString().slice(-4), displayName: 'พนักงานใหม่', pictureUrl: createAvatarSvg('ใ', '#0f766e') }
    };
    state.lineProfile = map[state.demoRole] || map.user;
    await loadUserAndAppState();
  }

  async function loadUserAndAppState() {
    showView('loading', 'กำลังตรวจสอบข้อมูลพนักงาน...');
    const res = await apiCall({ action: 'init', userId: state.lineProfile.userId });

    if (!res.ok) {
      showAlert('เกิดข้อผิดพลาด', res.error || 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้', 'danger');
      return;
    }

    if (res.settings) state.settings = res.settings;
    if (res.allowedLocations && res.allowedLocations.length) {
      state.allowedLocations = res.allowedLocations;
    } else {
      state.allowedLocations = [{
        locId: 'LOC-001',
        name: state.settings.locationName || 'โรงงานปูคา',
        latitude: Number(state.settings.latitude),
        longitude: Number(state.settings.longitude),
        radiusMeters: Number(state.settings.radiusMeters || 100)
      }];
    }
    if (res.locations) state.locations = res.locations;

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
    state.todayPlan = res.todayPlan || [];
    state.myOtRequests = res.myOtRequests || [];
    state.myLeaves = res.myLeaves || [];
    state.pendingCount = Number(res.pendingCount || 0);
    state.hrPendingOtCount = Number(res.hrPendingOtCount || 0);

    if (state.user.status === 'pending') {
      el.pendingMessage.textContent = `สวัสดีคุณ ${state.user.name} บัญชีของคุณกำลังรอ Super อนุมัติสิทธิ์เข้าใช้งาน`;
      showView('pending');
      return;
    }
    if (state.user.status === 'disabled') {
      el.pendingMessage.textContent = `บัญชีของคุณ ${state.user.name} ถูกระงับการใช้งาน กรุณาติดต่อ Super`;
      showView('pending');
      return;
    }

    renderMainApp();
    showView('main');
    if (state.user.role === 'Super') {
      switchTab('tabManage');
    } else {
      switchTab('tabAttendance');
      await checkGpsStatus();
    }
  }

  // ==========================================================================
  // Render Main App & Role-Gated Menus (HR 4 Menus / Super 6 Menus)
  // ==========================================================================
  function renderMainApp() {
    const u = state.user;
    const isSuper = u.role === 'Super';
    const isHR = u.role === 'HR';
    const isPrivileged = isSuper || isHR;

    el.factoryTitle.textContent = `ระบบลงเวลา ${state.settings.locationName}`;
    el.userAvatar.src = u.pictureUrl || state.lineProfile.pictureUrl;
    el.userNameDisplay.textContent = u.name;
    el.userRoleTag.textContent = `สถานะ: ${getRoleLabel(u.role)}`;
    el.userRoleTag.className = `role-tag ${getRoleClass(u.role)}`;
    el.userDeptDisplay.textContent = `แผนก: ${u.department || '-'}`;
    el.userShiftDisplay.textContent = `กะเริ่มต้น: ${formatShiftSummary(u)}`;
    const myLocs = state.allowedLocations || [];
    el.gpsRadiusLabel.textContent = myLocs.length > 1
      ? `อนุญาต ${myLocs.length} จุดเช็กอิน`
      : `รัศมีไม่เกิน ${(myLocs[0] && myLocs[0].radiusMeters) || state.settings.radiusMeters} เมตร`;

    // แถบเมนูด้านล่าง (สำหรับ Super ซ่อนแท็บลงเวลาและปุ่มสแกนทั้งหมด)
    if (el.navAttendance) el.navAttendance.classList.toggle('hidden', isSuper);
    if (el.scanSectionCard) el.scanSectionCard.classList.toggle('hidden', isSuper);
    if (el.userOtSectionCard) el.userOtSectionCard.classList.toggle('hidden', isSuper);
    el.navManage.classList.toggle('hidden', !isPrivileged);
    el.navManageLabel.textContent = isSuper ? 'เมนู Super' : 'เมนู HR';
    el.privilegedGpsNote.classList.toggle('hidden', !isPrivileged);

    // ปุ่มเมนูในศูนย์จัดการ: HR เห็น 4 เมนู, Super เห็น 6 เมนู
    el.menuApprovals.classList.toggle('hidden', !isSuper);
    el.menuPayroll.classList.toggle('hidden', !isSuper);
    el.empTabProfileBtn.classList.toggle('hidden', !isSuper);
    el.empTabGpsBtn.classList.toggle('hidden', !isSuper);
    el.superScheduleEditor.classList.toggle('hidden', !isSuper);

    // แจ้งเตือนรายการรออนุมัติ (เฉพาะ Super)
    if (isSuper && state.pendingCount > 0) {
      el.superPendingBanner.classList.remove('hidden');
      el.superPendingText.textContent = `มีคำขอรออนุมัติทั้งหมด ${state.pendingCount} รายการ (เปิด OT / บันทึกเวลาย้อนหลัง / พนักงานใหม่)`;
      el.menuApprovalBadge.textContent = state.pendingCount;
      el.menuApprovalBadge.classList.remove('hidden');
    } else {
      el.superPendingBanner.classList.add('hidden');
      el.menuApprovalBadge.classList.add('hidden');
    }

    if (el.menuOtBadge) {
      el.menuOtBadge.textContent = state.hrPendingOtCount;
      el.menuOtBadge.classList.toggle('hidden', !isPrivileged || state.hrPendingOtCount <= 0);
    }

    renderSequentialButtons();
    renderMyLeaves();
    renderMyOtRequests();
    renderTodayLogs();
    populateSettingsForm();
  }

  /**
   * ปุ่มสแกนแบบเรียงลำดับตามตารางงาน + OT ที่อนุมัติแล้ว
   * ปุ่มถัดไปปุ่มเดียวจะเป็นสีเขียวกดได้ ส่วนปุ่มอื่นจะเป็นสีเทา/สแกนแล้วกดไม่ได้
   */
  function getSlotUnlockMinute(slot) {
    const sMin = timeToMinutes(slot.scheduledTime);
    let lead = 15;
    if (!slot.isOt && slot.key === 'เข้า รอบ-1') lead = 60;
    else if (!slot.isOt && slot.key === 'เข้า รอบ-2') lead = 30;
    return Math.max(0, sMin - lead);
  }

  function minutesToHHMM(totalMin) {
    const w = ((totalMin % 1440) + 1440) % 1440;
    return String(Math.floor(w / 60)).padStart(2, '0') + ':' + String(w % 60).padStart(2, '0');
  }

  function recomputeClientPlanStates(plan) {
    if (!Array.isArray(plan) || !plan.length) return [];
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    let foundNextActive = false;
    return plan.map((slot, idx) => {
      if (slot.state === 'done' || slot.state === 'leave') return slot;
      if (slot.isOt && slot.otApproved === false) {
        return { ...slot, state: 'pending_approval', timeStatus: 'รอ Super อนุมัติ' };
      }
      if (slot.state === 'pending_approval') return slot;

      const slotMin = timeToMinutes(slot.scheduledTime);
      let nextLaterMin = null;
      for (let j = idx + 1; j < plan.length; j++) {
        const cand = plan[j];
        if (cand.state === 'pending_approval' || (cand.isOt && cand.otApproved === false)) continue;
        const candMin = timeToMinutes(cand.scheduledTime);
        if (candMin > slotMin) {
          nextLaterMin = candMin;
          break;
        }
      }
      if (nextLaterMin !== null && nowMin >= nextLaterMin) {
        return { ...slot, state: 'missed', timeStatus: 'ขาดงาน' };
      }
      if (!foundNextActive) {
        foundNextActive = true;
        const unlockMin = getSlotUnlockMinute(slot);
        if (nowMin < unlockMin) {
          const uStr = minutesToHHMM(unlockMin);
          return { ...slot, state: 'not_yet', unlockTime: uStr, timeStatus: `เปิด ${uStr} น.` };
        }
        return { ...slot, state: 'active' };
      }
      return { ...slot, state: 'locked' };
    });
  }

  function renderSequentialButtons() {
    const plan = recomputeClientPlanStates(state.todayPlan || []);
    state.todayPlan = plan;
    const doneCount = plan.filter((s) => s.state === 'done').length;
    el.scanProgressBadge.textContent = `${doneCount}/${plan.length} รายการ`;

    if (!plan.length) {
      el.sequentialButtonsList.innerHTML = '<div class="empty-state">ไม่พบตารางเวลาสำหรับวันนี้</div>';
      return;
    }

    el.sequentialButtonsList.innerHTML = plan
      .map((slot) => {
        const isActive = slot.state === 'active';
        const isDone = slot.state === 'done';
        const isPendingOt = slot.state === 'pending_approval';
        const isMissed = slot.state === 'missed';
        const isLeave = slot.state === 'leave';
        const isNotYet = slot.state === 'not_yet';
        const stateCls = isActive
          ? 'state-active'
          : (isDone ? 'state-done' : (isLeave ? 'state-leave' : (isMissed ? 'state-missed' : (isPendingOt ? 'state-pending-ot' : 'state-locked'))));
        const otCls = slot.isOt ? 'is-ot' : '';
        const pendingOtLabel = slot.timeStatus === 'รอ HR ตรวจสอบ' ? 'รอ HR ตรวจสอบ' : 'รอ Super อนุมัติ';
        const badgeText = isDone
          ? `✓ ${slot.scannedTime} น.`
          : (isActive ? 'กดบันทึกเวลา' : (isLeave ? '🏖️ ลางาน' : (isMissed ? '❌ ขาดงาน' : (isNotYet ? `⏳ เปิด ${slot.unlockTime || ''} น.` : (isPendingOt ? `🔒 ${pendingOtLabel}` : 'รอคิว')))));
        const subText = isDone
          ? `เวลา ${slot.scheduledTime} น. · ${slot.timeStatus || 'บันทึกแล้ว'}`
          : (isLeave
            ? `เวลา ${slot.scheduledTime} น. · ${slot.leaveType || 'ลางาน'} (${slot.leaveDuration || 'เต็มวัน'}${slot.leaveStatus === 'รออนุมัติ' ? ' · รออนุมัติ' : ''})`
            : (isMissed
              ? `เวลา ${slot.scheduledTime} น. · เลยช่วงเวลาแล้ว (ไม่สามารถสแกนย้อนหลังได้)`
              : (isNotYet
                ? `เวลา ${slot.scheduledTime} น. · ยังไม่ถึงเวลา (เปิดให้กดตั้งแต่ ${slot.unlockTime || ''} น.)`
                : (isPendingOt
                  ? `เวลา ${slot.scheduledTime} น. · ${pendingOtLabel} (ยังไม่สามารถกดได้)`
                  : `เวลา ${slot.scheduledTime} น.${slot.otNote ? ' · ' + slot.otNote : ''}`))));

        return `
          <button type="button" class="seq-btn ${stateCls} ${otCls}" data-slot-key="${escapeHtml(slot.key)}" ${isActive ? '' : 'disabled'}>
            <div>
              <div class="seq-btn-title">${escapeHtml(slot.label)}</div>
              <div class="seq-btn-sub">${escapeHtml(subText)}</div>
            </div>
            <span class="seq-btn-badge">${escapeHtml(badgeText)}</span>
          </button>
        `;
      })
      .join('');

    el.sequentialButtonsList.querySelectorAll('.seq-btn.state-active').forEach((btn) => {
      btn.addEventListener('click', () => handleAttendanceButtonClick(btn.dataset.slotKey));
    });
  }

  function renderMyLeaves() {
    if (!el.myLeavesList) return;
    const list = state.myLeaves || [];
    if (!list.length) {
      el.myLeavesList.innerHTML = '';
      return;
    }
    el.myLeavesList.innerHTML = list
      .slice(0, 5)
      .map((lv) => {
        const dateStr = lv.startDate === lv.endDate ? lv.startDate : `${lv.startDate} – ${lv.endDate}`;
        const durStr = lv.durationType === 'ระบุเวลาเอง' && lv.startTime ? `${lv.durationType} (${lv.startTime}–${lv.endTime} น.)` : lv.durationType;
        return `
          <div class="approval-card" style="background:#f0f9ff; border-color:#bae6fd; padding:9px 10px;">
            <div class="user-row-top">
              <div class="log-main" style="font-size:12.5px;">🏖️ ${escapeHtml(lv.leaveType)} · ${escapeHtml(durStr)}</div>
              <span class="status-pill ${statusToPillClass(lv.status)}">${escapeHtml(lv.status)}</span>
            </div>
            <div class="approval-meta">
              วันที่: ${escapeHtml(dateStr)} · เหตุผล: ${escapeHtml(lv.reason || '-')}
              ${lv.status === 'อนุมัติแล้ว' ? renderSignaturePreviewHtml(lv.signatureData) : ''}
            </div>
          </div>
        `;
      })
      .join('');
  }

  function getLeaveImageUrl(leaveType) {
    if (leaveType === 'ลากิจ') return 'leave-personal.jpg?v=20261225v1';
    if (leaveType === 'ลาป่วย') return 'leave-sick.jpg?v=20261225v1';
    if (leaveType === 'ลาพักร้อน') return 'leave-vacation.jpg?v=20261225v1';
    return '';
  }

  function updateLeavePreviewImage() {
    if (!el.leavePreviewImg || !el.leaveTypeSelect) return;
    const url = getLeaveImageUrl(el.leaveTypeSelect.value);
    if (url) {
      el.leavePreviewImg.src = url;
      el.leavePreviewImg.classList.remove('hidden');
    } else {
      el.leavePreviewImg.classList.add('hidden');
    }
  }

  function openLeaveModal(mode) {
    if (!el.leaveModal) return;
    const today = new Date();
    const todayIso = getLocalDateIso(today);
    const tomorrow = new Date(today.getTime() + 86400000);
    const tomorrowIso = getLocalDateIso(tomorrow);

    el.leaveModalTitle.textContent = mode === 'advance' ? '📅 แจ้งลาล่วงหน้า' : '🏖️ แจ้งลางานวันนี้';
    el.leaveStartDate.min = todayIso;
    el.leaveEndDate.min = todayIso;
    el.leaveStartDate.value = mode === 'advance' ? tomorrowIso : todayIso;
    el.leaveEndDate.value = mode === 'advance' ? tomorrowIso : todayIso;
    el.leaveDurationSelect.value = 'เต็มวัน';
    el.leaveCustomTimeWrap.classList.add('hidden');
    el.leaveReasonInput.value = '';
    updateLeavePreviewImage();
    el.leaveModal.classList.remove('hidden');
  }

  function renderMyOtRequests() {
    if (!el.myOtRequestsList) return;
    const list = state.myOtRequests || [];
    if (!list.length) {
      el.myOtRequestsList.innerHTML = '<div class="empty-state">ยังไม่มีรายการขอทำ OT ของคุณ</div>';
      return;
    }
    el.myOtRequestsList.innerHTML = list
      .slice(0, 10)
      .map((it) => {
        const stLabel = it.status === 'รออนุมัติ' ? 'รอ Super อนุมัติ' : it.status;
        return `
          <div class="approval-card ${it.status === 'รอ HR ตรวจสอบ' ? 'hr-review-card' : ''}">
            <div class="user-row-top">
              <div class="log-main">${escapeHtml(it.otSlot)} · ${escapeHtml(it.date)} (${escapeHtml(it.startTime)}–${escapeHtml(it.endTime)} น.)</div>
              <span class="status-pill ${statusToPillClass(it.status)}">${escapeHtml(stLabel)}</span>
            </div>
            <div class="approval-meta">
              เหตุผล: ${escapeHtml(it.note || '-')}<br/>
              HR: ${escapeHtml(it.hrName || 'รอตรวจสอบ')} · Super: ${escapeHtml(it.superName || (it.status === 'ไม่อนุมัติ' ? '-' : 'รออนุมัติ'))}
              ${it.status === 'อนุมัติแล้ว' ? renderSignaturePreviewHtml(it.signatureData) : ''}
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderTodayLogs() {
    el.todayCountBadge.textContent = `${state.todayLogs.length} รายการ`;
    if (!state.todayLogs.length) {
      el.todayLogsList.innerHTML = '<div class="empty-state">ยังไม่มีรายการลงเวลาวันนี้</div>';
      return;
    }
    const planOrder = {};
    (state.todayPlan || []).forEach((s, i) => { planOrder[s.key] = i; });
    const sortedLogs = [...state.todayLogs].sort((a, b) => {
      const oa = planOrder[a.type] !== undefined ? planOrder[a.type] : 999;
      const ob = planOrder[b.type] !== undefined ? planOrder[b.type] : 999;
      if (oa !== ob) return oa - ob;
      return String(a.timestamp || '').localeCompare(String(b.timestamp || ''));
    });
    el.todayLogsList.innerHTML = sortedLogs
      .map((item) => {
        const isIn = item.type.startsWith('เข้า');
        const timePart = (item.timestamp.split(' ')[1] || item.timestamp).slice(0, 5);
        return `
          <div class="log-item">
            <div>
              <div class="log-main">${escapeHtml(item.type)} เวลา ${escapeHtml(timePart)} น. ${renderTimeStatusTag(item.timeStatus)}</div>
              <div class="log-sub">${escapeHtml(item.timestamp)} · ${escapeHtml(item.areaStatus || '')}</div>
            </div>
            <span class="log-badge ${isIn ? 'in' : 'out'}">${escapeHtml(item.type)}</span>
          </div>
        `;
      })
      .join('');
  }

  // ==========================================================================
  // GPS & Check-in Flow
  // ==========================================================================
  function getCurrentCoordinates() {
    return new Promise((resolve, reject) => {
      if (state.isDemo && state.demoGpsMode !== 'real') {
        const baseLat = Number(state.settings.latitude);
        const baseLng = Number(state.settings.longitude);
        resolve(state.demoGpsMode === 'in'
          ? { latitude: baseLat + 0.00025, longitude: baseLng + 0.0002 }
          : { latitude: baseLat + 0.0018, longitude: baseLng + 0.0014 });
        return;
      }
      if (!navigator.geolocation) {
        reject(new Error('อุปกรณ์นี้ไม่รองรับ GPS'));
        return;
      }

      const formatGeoErr = (err) => {
        const code = err && err.code;
        if (code === 1) return { code: 1, message: 'ไม่ได้รับอนุญาตตำแหน่ง (Code 1: Permission Denied)' };
        if (code === 2) return { code: 2, message: 'ไม่พบสัญญาณ GPS (Code 2: Position Unavailable)' };
        if (code === 3) return { code: 3, message: 'หมดเวลาค้นหาพิกัด GPS (Code 3: Timeout)' };
        return { code: 0, message: 'ไม่สามารถดึงพิกัด GPS ได้' };
      };

      const onSuccess = (pos) => resolve({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        accuracy: Math.round(pos.coords.accuracy || 0)
      });

      // รอบที่ 1: ขอพิกัดความแม่นยำสูง (รองรับ cache 15 วิ เพื่อให้ iOS ตอบไวขึ้น)
      navigator.geolocation.getCurrentPosition(
        onSuccess,
        (err) => {
          // ถ้าปฏิเสธสิทธิ์ (code 1) ไม่ต้องลองซ้ำ
          if (err && err.code === 1) {
            const info = formatGeoErr(err);
            const e = new Error(info.message);
            e.geoCode = 1;
            reject(e);
            return;
          }
          // ถ้าสัญญาณไม่นิ่งหรือหมดเวลา (code 2/3 — พบบ่อยบน iOS ในอาคาร) ให้ลองโหมดมาตรฐาน (Wi-Fi/Cellular) อัตโนมัติ
          navigator.geolocation.getCurrentPosition(
            onSuccess,
            (err2) => {
              const info = formatGeoErr(err2 || err);
              const e = new Error(info.message);
              e.geoCode = info.code;
              reject(e);
            },
            { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 }
          );
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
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
      const locs = (state.allowedLocations && state.allowedLocations.length)
        ? state.allowedLocations
        : [{ locId: 'LOC-001', name: state.settings.locationName || 'โรงงานปูคา', latitude: Number(state.settings.latitude), longitude: Number(state.settings.longitude), radiusMeters: Number(state.settings.radiusMeters || 100) }];

      let nearest = locs[0];
      let nearestDist = Infinity;
      let matched = null;
      let matchedDist = Infinity;
      locs.forEach((loc) => {
        const d = Math.round(calculateDistanceMeters(coords.latitude, coords.longitude, Number(loc.latitude), Number(loc.longitude)));
        if (d < nearestDist) { nearestDist = d; nearest = loc; }
        if (d <= Number(loc.radiusMeters || 100) && d < matchedDist) { matchedDist = d; matched = loc; }
      });

      const inArea = !!matched;
      const distance = inArea ? matchedDist : nearestDist;
      const refLoc = inArea ? matched : nearest;
      state.gps = {
        latitude: coords.latitude, longitude: coords.longitude,
        distance, inArea, matchedLocation: refLoc, error: null, geoCode: 0
      };

      el.gpsStatusBox.className = 'gps-status-box ' + (inArea ? 'in-area' : 'out-area');
      el.gpsIcon.textContent = inArea ? '✅' : '🚫';
      el.gpsStatusText.textContent = inArea
        ? `อยู่ในพื้นที่ (${refLoc.name})`
        : 'อยู่นอกพื้นที่';
      el.gpsDistanceText.textContent = inArea
        ? `ห่างจาก ${refLoc.name} ${distance} เมตร (ไม่เกิน ${refLoc.radiusMeters} ม.)`
        : `ใกล้สุด: ${refLoc.name} ${distance} เมตร (เกิน ${refLoc.radiusMeters} ม.${locs.length > 1 ? ' · อนุญาต ' + locs.length + ' จุด' : ''})`;
      return state.gps;
    } catch (err) {
      state.gps = { latitude: null, longitude: null, distance: null, inArea: false, error: err.message, geoCode: err.geoCode || 0 };
      el.gpsStatusBox.className = 'gps-status-box out-area';
      el.gpsIcon.textContent = '⚠️';
      el.gpsStatusText.textContent = 'ไม่สามารถระบุตำแหน่งได้';
      el.gpsDistanceText.textContent = err.message;
      return state.gps;
    }
  }

  async function requestGpsPermission() {
    if (el.requestGpsPermBtn) {
      el.requestGpsPermBtn.disabled = true;
      el.requestGpsPermBtn.textContent = 'กำลังขอสิทธิ์...';
    }
    try {
      const gpsRes = await checkGpsStatus();
      if (!gpsRes.error) {
        const statusMsg = gpsRes.inArea
          ? `อยู่ในพื้นที่ (ห่าง ${gpsRes.distance} เมตร)`
          : `อยู่นอกพื้นที่ (ห่าง ${gpsRes.distance} เมตร)`;
        showAlert('เปิดตำแหน่ง GPS สำเร็จ', `ระบบสามารถอ่านพิกัดของคุณได้แล้ว\n${statusMsg}`, 'success');
      } else {
        const iosTip = gpsRes.geoCode === 1
          ? '• iPhone (iOS): ไปที่ การตั้งค่า → ความเป็นส่วนตัวฯ → บริการหาตำแหน่งที่ตั้ง → เปิด ON → เลือก LINE → "ในระหว่างใช้แอป" + เปิด "ตำแหน่งที่ตั้งจริง"\n• สำคัญสำหรับ iPhone: ถ้าเคยกดไม่อนุญาตมาก่อน ให้ปัดปิดแอป LINE ทิ้งแล้วเปิดใหม่ ระบบถึงจะเด้งถามสิทธิ์อีกครั้ง'
          : '• iPhone (iOS): ลองเปิด Wi-Fi ทิ้งไว้ (ช่วยให้จับพิกัดในอาคารได้แม่นขึ้น) แล้วกด "รีเฟรช" อีกครั้ง';
        showAlert(
          'ยังดึงตำแหน่ง GPS ไม่ได้',
          `${gpsRes.error}\n\n${iosTip}\n• Android: การตั้งค่า → แอป → LINE → การอนุญาต → ตำแหน่ง → อนุญาตขณะใช้แอป (และเปิด GPS ในเครื่อง)`,
          'danger'
        );
      }
    } finally {
      if (el.requestGpsPermBtn) {
        el.requestGpsPermBtn.disabled = false;
        el.requestGpsPermBtn.textContent = '📍 เปิด GPS';
      }
    }
  }

  async function handleAttendanceButtonClick(type) {
    const gpsResult = await checkGpsStatus();
    const isPrivileged = state.user.role === 'Super' || state.user.role === 'HR';
    if (!isPrivileged) {
      if (gpsResult.error) {
        showAlert('ไม่สามารถเช็กพิกัดได้', gpsResult.error, 'danger');
        return;
      }
      if (!gpsResult.inArea) {
        showAlert('อยู่นอกพื้นที่', `ระยะห่างจาก${state.settings.locationName} ${gpsResult.distance} เมตร (เกิน ${state.settings.radiusMeters} เมตร) ไม่สามารถบันทึกเวลาได้`, 'danger');
        return;
      }
    }

    state.pendingActionType = type;
    const now = new Date();
    el.confirmSummary.textContent = `${type} เวลา ${formatTimeHHMM(now)} น.`;
    el.confirmSummary.className = 'modal-highlight' + (type.startsWith('ออก') ? ' checkout' : '');
    const areaText = state.gps.distance !== null ? `${state.gps.inArea ? 'อยู่ในพื้นที่' : 'อยู่นอกพื้นที่'} (${state.gps.distance} เมตร)` : 'บันทึกด้วยสิทธิ์พิเศษ';
    el.confirmDetails.textContent = `${state.user.name} (${getRoleLabel(state.user.role)}) · ${formatThaiDate(now)} · ${areaText}`;
    el.confirmModal.classList.remove('hidden');
  }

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
        showAlert(res.code === 'OUT_OF_AREA' ? 'อยู่นอกพื้นที่' : 'บันทึกไม่สำเร็จ', res.error || 'กรุณาลองใหม่', 'danger');
        return;
      }

      if (res.todayLogs) state.todayLogs = res.todayLogs;
      if (res.todayPlan) state.todayPlan = res.todayPlan;
      renderSequentialButtons();
      renderTodayLogs();

      let lineNote = '';
      if (res.record) {
        const sendRes = await sendLiffAttendanceMessage(res.record);
        if (sendRes && sendRes.sent) lineNote = '\n📩 ส่งการ์ดยืนยันเข้าแชต LINE แล้ว';
      }

      const recType = String((res.record && res.record.type) || '');
      const scanHHMM = String((res.record && res.record.timestamp) || '').split(' ')[1]?.slice(0, 5) || '';
      const scanMin = scanHHMM ? timeToMinutes(scanHHMM) : (new Date().getHours() * 60 + new Date().getMinutes());
      const isLate = res.record && (Number(res.record.lateMinutes || 0) > 0 || String(res.record.timeStatus || '').includes('สาย'));
      const isNightOtIn = recType.startsWith('เข้า OT') && scanMin >= 1020; // หลัง 17:00 น.
      const isRound2Out = recType === 'ออก รอบ-2' || recType === 'ออกเย็น';

      if (isLate) {
        showAlert(
          'บันทึกเวลาสำเร็จ (เข้างานสาย!)',
          `${res.record.name} · ${res.record.type} (${res.record.timestamp})\n⏰ ${res.record.timeStatus || 'เข้างานสาย'}${lineNote}`,
          'warning',
          'late-checkin.jpg?v=20261224v6'
        );
      } else if (isNightOtIn) {
        showAlert(
          'บันทึกเวลาเข้า OT สำเร็จ! ⚡',
          `${res.record.name} · ${res.record.type} (${res.record.timestamp})\nสู้ๆ กับงาน OT ช่วงเย็นนะครับ!${lineNote}`,
          'success',
          'ot-night-checkin.jpg?v=20261224v6'
        );
      } else if (isRound2Out) {
        showAlert(
          'ออกงานรอบ-2 สำเร็จ! 👋',
          `${res.record.name} · ${res.record.type} (${res.record.timestamp})\nขอบคุณที่เหนื่อยมาทั้งวัน เดินทางกลับบ้านปลอดภัยนะครับ${lineNote}`,
          'success',
          'checkout-r2.jpg?v=20261224v6'
        );
      } else {
        showAlert('บันทึกเวลาสำเร็จ', `${res.record.name} · ${res.record.type} (${res.record.timestamp})${lineNote}`, 'success');
      }
    } finally {
      el.confirmOkBtn.disabled = false;
      el.confirmOkBtn.textContent = 'ตกลง';
      state.pendingActionType = null;
    }
  }

  // ==========================================================================
  // HR & Super: 1. ประวัติพนักงาน (ตารางเวลา 2 แถว + ประวัติบุคคล/GPS)
  // ==========================================================================
  async function ensureUsersDropdownsLoaded() {
    if (state.users.length) return;
    const res = await apiCall({ action: 'getUsers', userId: state.user.userId });
    if (res.ok && res.users) {
      state.users = res.users;
      populateEmployeeDropdowns();
    }
  }

  function syncSchedSearchLabel() {
    if (!el.schedUserSearchInput) return;
    const selOpt = el.schedUserSelect.options[el.schedUserSelect.selectedIndex];
    el.schedUserSearchInput.value = selOpt ? selOpt.textContent : '';
  }

  function filterUsersListByUid(uid) {
    state.profileFilterUid = uid || '';
    if (!el.usersList) return;
    el.usersList.querySelectorAll('.user-row').forEach((row) => {
      row.classList.toggle('hidden', !!state.profileFilterUid && row.dataset.uid !== state.profileFilterUid);
    });
  }

  function setupSearchableUserDropdown({ inputEl, toggleBtn, dropdownEl, getItems, getSelectedValue, onSelect, includeAllLabel }) {
    if (!inputEl || !dropdownEl || inputEl.dataset.comboWired === '1') return;
    inputEl.dataset.comboWired = '1';
    let isOpen = false;

    const renderList = (query) => {
      const q = String(query || '').trim().toLowerCase();
      const currentVal = getSelectedValue();
      const items = getItems();
      const filtered = q
        ? items.filter((it) => `${it.name} ${it.department || ''} ${it.roleLabel || ''}`.toLowerCase().includes(q))
        : items;

      const htmlParts = [];
      if (includeAllLabel && (!q || includeAllLabel.toLowerCase().includes(q))) {
        htmlParts.push(`
          <button type="button" class="searchable-option ${currentVal === '' ? 'selected' : ''}" data-uid="" data-label="${escapeHtml(includeAllLabel)}">
            <span>${escapeHtml(includeAllLabel)}</span>
            <span class="searchable-option-sub">แสดงรายชื่อทั้งหมด (${items.length} คน)</span>
          </button>
        `);
      }

      filtered.forEach((it) => {
        const label = `${it.name} (${it.roleLabel})`;
        htmlParts.push(`
          <button type="button" class="searchable-option ${currentVal === it.userId ? 'selected' : ''}" data-uid="${escapeHtml(it.userId)}" data-label="${escapeHtml(label)}">
            <span>${escapeHtml(label)}</span>
            <span class="searchable-option-sub">แผนก: ${escapeHtml(it.department || '-')}</span>
          </button>
        `);
      });

      dropdownEl.innerHTML = htmlParts.length ? htmlParts.join('') : '<div class="searchable-empty">ไม่พบชื่อพนักงานที่ค้นหา</div>';
      dropdownEl.querySelectorAll('.searchable-option').forEach((btn) => {
        btn.addEventListener('mousedown', (ev) => {
          ev.preventDefault();
          const uid = btn.dataset.uid;
          inputEl.value = uid ? btn.dataset.label : '';
          closeMenu();
          onSelect(uid, btn.dataset.label);
        });
      });
    };

    const openMenu = (showAll) => {
      isOpen = true;
      renderList(showAll ? '' : inputEl.value);
      dropdownEl.classList.remove('hidden');
    };

    const closeMenu = () => {
      isOpen = false;
      dropdownEl.classList.add('hidden');
    };

    inputEl.addEventListener('focus', () => {
      inputEl.select();
      openMenu(true);
    });
    inputEl.addEventListener('input', () => openMenu(false));
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        if (isOpen) { closeMenu(); } else { inputEl.focus(); openMenu(true); }
      });
    }
    document.addEventListener('click', (ev) => {
      if (!isOpen) return;
      if (!inputEl.closest('.searchable-select').contains(ev.target)) {
        closeMenu();
        if (!includeAllLabel) syncSchedSearchLabel();
      }
    });
  }

  function populateEmployeeDropdowns() {
    const approved = state.users.filter((u) => u.status === 'approved');
    const opts = approved.map((u) => `<option value="${escapeHtml(u.userId)}">${escapeHtml(u.name)} (${escapeHtml(getRoleLabel(u.role))})</option>`).join('');
    [el.schedUserSelect, el.retroUserSelect].forEach((sel) => {
      const prev = sel.value;
      sel.innerHTML = opts || '<option value="">ไม่มีพนักงาน</option>';
      if (prev) sel.value = prev;
    });
    syncSchedSearchLabel();

    setupSearchableUserDropdown({
      inputEl: el.schedUserSearchInput,
      toggleBtn: el.schedUserToggleBtn,
      dropdownEl: el.schedUserDropdown,
      getItems: () => state.users.filter((u) => u.status === 'approved').map((u) => ({ userId: u.userId, name: u.name, department: u.department, roleLabel: getRoleLabel(u.role) })),
      getSelectedValue: () => el.schedUserSelect.value,
      onSelect: (uid) => {
        el.schedUserSelect.value = uid;
        syncSchedSearchLabel();
        loadScheduleTable();
      }
    });

    setupSearchableUserDropdown({
      inputEl: el.profileUserSearchInput,
      toggleBtn: el.profileUserToggleBtn,
      dropdownEl: el.profileUserDropdown,
      getItems: () => state.users.map((u) => ({ userId: u.userId, name: u.name, department: u.department, roleLabel: getRoleLabel(u.role) })),
      getSelectedValue: () => state.profileFilterUid || '',
      includeAllLabel: '👥 แสดงพนักงานทุกคน',
      onSelect: (uid) => filterUsersListByUid(uid)
    });

    el.otRowsContainer.querySelectorAll('.ot-row-user').forEach((sel) => {
      const prev = sel.value;
      sel.innerHTML = opts || '<option value="">ไม่มีพนักงาน</option>';
      if (prev) sel.value = prev;
    });
    const prevFilter = el.adminDashUserFilter.value;
    el.adminDashUserFilter.innerHTML = '<option value="">พนักงานทุกคน</option>' + opts;
    if (prevFilter) el.adminDashUserFilter.value = prevFilter;
  }

  async function loadScheduleTable() {
    await ensureUsersDropdownsLoaded();
    el.scheduleTableWrap.innerHTML = '<div class="empty-state">กำลังโหลดตารางเวลา...</div>';

    const res = await apiCall({
      action: 'getSchedules',
      userId: state.user.userId,
      targetUserId: el.schedUserSelect.value,
      month: el.schedMonthInput.value
    });

    if (!res.ok) {
      el.scheduleTableWrap.innerHTML = `<div class="empty-state">${escapeHtml(res.error || 'โหลดตารางไม่สำเร็จ')}</div>`;
      return;
    }

    const rows = res.rows || [];
    if (!rows.length) {
      el.scheduleTableWrap.innerHTML = '<div class="empty-state">ไม่พบข้อมูลตารางเวลา</div>';
      return;
    }

    const canEdit = !!res.canEdit;
    const tbody = rows
      .map((r) => `
        <tr class="sched-row-plan" data-date="${escapeHtml(r.date)}" data-r1in="${escapeHtml(r.plan.r1In)}" data-r1out="${escapeHtml(r.plan.r1Out)}" data-r2in="${escapeHtml(r.plan.r2In)}" data-r2out="${escapeHtml(r.plan.r2Out)}">
          <td rowspan="2" class="sched-date-cell sched-sticky-col1">${escapeHtml(r.date.slice(5))}${canEdit ? '<br/><button type="button" class="btn btn-outline btn-sm pick-sched-btn" style="padding:1px 5px; font-size:10px; margin-top:2px;">แก้</button>' : ''}</td>
          <td class="sched-sticky-col2">กำหนดเวลา</td>
          <td>${escapeHtml(r.plan.r1In)}</td><td>${escapeHtml(r.plan.r1Out)}</td>
          <td>${escapeHtml(r.plan.r2In)}</td><td>${escapeHtml(r.plan.r2Out)}</td>
          <td>${escapeHtml(r.plan.ot1In || '-')}</td><td>${escapeHtml(r.plan.ot1Out || '-')}</td><td>${escapeHtml(r.plan.ot1Note || '-')}</td>
          <td>${escapeHtml(r.plan.ot2In || '-')}</td><td>${escapeHtml(r.plan.ot2Out || '-')}</td><td>${escapeHtml(r.plan.ot2Note || '-')}</td>
        </tr>
        <tr class="sched-row-actual">
          <td class="sched-sticky-col2">บันทึกจริง</td>
          <td>${escapeHtml(r.actual.r1In || '-')}</td><td>${escapeHtml(r.actual.r1Out || '-')}</td>
          <td>${escapeHtml(r.actual.r2In || '-')}</td><td>${escapeHtml(r.actual.r2Out || '-')}</td>
          <td>${escapeHtml(r.actual.ot1In || '-')}</td><td>${escapeHtml(r.actual.ot1Out || '-')}</td><td>-</td>
          <td>${escapeHtml(r.actual.ot2In || '-')}</td><td>${escapeHtml(r.actual.ot2Out || '-')}</td><td>-</td>
        </tr>
      `)
      .join('');

    el.scheduleTableWrap.innerHTML = `
      <table class="sched-table">
        <thead>
          <tr>
            <th rowspan="2" class="sched-sticky-col1">วันที่</th>
            <th rowspan="2" class="sched-sticky-col2">รายการ</th>
            <th colspan="2">รอบ-1</th>
            <th colspan="2">รอบ-2</th>
            <th colspan="3">OT-1</th>
            <th colspan="3">OT-2</th>
          </tr>
          <tr>
            <th>เข้า</th><th>ออก</th>
            <th>เข้า</th><th>ออก</th>
            <th>เข้า</th><th>ออก</th><th>หมายเหตุ</th>
            <th>เข้า</th><th>ออก</th><th>หมายเหตุ</th>
          </tr>
        </thead>
        <tbody>${tbody}</tbody>
      </table>
    `;

    // แสดงแถบเลื่อนซ้าย-ขวาแบบลอยและซิงค์ความกว้างให้ตรงกับตาราง
    el.schedFloatingNav.classList.remove('hidden');
    const tbl = el.scheduleTableWrap.querySelector('table');
    if (tbl) {
      el.schedTopScrollInner.style.width = tbl.scrollWidth + 'px';
    }

    el.scheduleTableWrap.querySelectorAll('.pick-sched-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tr = btn.closest('tr');
        el.editSchedDate.value = tr.dataset.date;
        setTime24Value(el.editR1In, tr.dataset.r1in);
        setTime24Value(el.editR1Out, tr.dataset.r1out);
        setTime24Value(el.editR2In, tr.dataset.r2in);
        setTime24Value(el.editR2Out, tr.dataset.r2out);
        el.superScheduleEditor.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
  }

  async function loadUsersList() {
    el.usersList.innerHTML = '<div class="empty-state">กำลังโหลดรายชื่อพนักงาน...</div>';
    const [res, locRes] = await Promise.all([
      apiCall({ action: 'getUsers', userId: state.user.userId }),
      state.locations && state.locations.length
        ? Promise.resolve({ ok: true, locations: state.locations })
        : apiCall({ action: 'getLocations', userId: state.user.userId })
    ]);
    if (!res.ok) {
      el.usersList.innerHTML = `<div class="empty-state">${escapeHtml(res.error || 'โหลดไม่สำเร็จ')}</div>`;
      return;
    }
    if (locRes && locRes.ok && locRes.locations) state.locations = locRes.locations;
    const activeLocs = (state.locations || []).filter((l) => l.status !== 'inactive');
    state.users = res.users || [];
    populateEmployeeDropdowns();

    const sorted = [...state.users].sort((a, b) => (a.status === 'pending' ? -1 : 1));
    el.usersList.innerHTML = sorted
      .map((u) => {
        const statusText = u.status === 'approved' ? 'อนุมัติแล้ว' : (u.status === 'pending' ? 'รออนุมัติ' : 'ระงับใช้งาน');
        const payType = u.payType === 'daily' ? 'daily' : 'monthly';
        const basePay = Number(u.basePay || 0);
        const extraPay = Number(u.extraPay || 0);
        const otRate = Number(u.otRate || 0);
        return `
          <div class="user-row" data-uid="${escapeHtml(u.userId)}">
            <div class="user-row-top">
              <div class="daily-emp-identity">
                <img class="emp-avatar" src="${escapeHtml(u.pictureUrl || createAvatarSvg((u.name || 'U').charAt(0), '#059669'))}" alt="" />
                <div>
                  <div class="log-main">${escapeHtml(u.name)}</div>
                  <div class="log-sub">แผนก: ${escapeHtml(u.department || '-')} · ${escapeHtml(getRoleLabel(u.role))}</div>
                </div>
              </div>
              <span class="status-pill ${escapeHtml(u.status)}">${statusText}</span>
            </div>

            <div class="user-row-actions">
              <div class="shift-time-field"><label>ชื่อพนักงาน</label><input type="text" class="form-input user-name-input" style="padding:6px 8px;font-size:12px;" value="${escapeHtml(u.name)}" /></div>
              <div class="shift-time-field"><label>แผนก</label><input type="text" class="form-input user-dept-input" style="padding:6px 8px;font-size:12px;" value="${escapeHtml(u.department || '')}" /></div>
              <select class="form-select user-role-select" style="padding:6px 8px;font-size:12px;">
                <option value="User" ${u.role === 'User' ? 'selected' : ''}>พนักงานทั่วไป</option>
                <option value="HR" ${u.role === 'HR' ? 'selected' : ''}>HR</option>
                <option value="Super" ${u.role === 'Super' ? 'selected' : ''}>Super</option>
              </select>
              <select class="form-select user-status-select" style="padding:6px 8px;font-size:12px;">
                <option value="approved" ${u.status === 'approved' ? 'selected' : ''}>อนุมัติแล้ว</option>
                <option value="pending" ${u.status === 'pending' ? 'selected' : ''}>รออนุมัติ</option>
                <option value="disabled" ${u.status === 'disabled' ? 'selected' : ''}>ระงับใช้งาน</option>
              </select>
            </div>

            <div class="payroll-box">
              <div class="payroll-box-label">💰 รายได้ &amp; OT (เฉพาะ Super)</div>
              <div class="payroll-grid">
                <div class="payroll-field">
                  <label>ประเภทค่าจ้าง</label>
                  <select class="pay-type-select">
                    <option value="monthly" ${payType === 'monthly' ? 'selected' : ''}>แบบเงินเดือน</option>
                    <option value="daily" ${payType === 'daily' ? 'selected' : ''}>แบบรายวัน</option>
                  </select>
                </div>
                <div class="payroll-field"><label>ฐานรายได้ (฿)</label><input type="number" min="0" class="base-pay-input" value="${basePay}" /></div>
                <div class="payroll-field"><label>เงินพิเศษ (฿/เดือน)</label><input type="number" min="0" class="extra-pay-input" value="${extraPay}" /></div>
                <div class="payroll-field"><label>OT (฿/ชม.)</label><input type="number" min="0" step="0.5" class="ot-rate-input" value="${otRate}" /></div>
              </div>
            </div>

            <div class="payroll-box bank-box">
              <div class="payroll-box-label">🏦 บัญชีธนาคาร (เฉพาะ Super)</div>
              <div class="payroll-grid">
                <div class="payroll-field"><label>ธนาคาร</label><select class="bank-name-select">${buildBankOptionsHtml(u.bankName || '')}</select></div>
                <div class="payroll-field"><label>เลขบัญชี</label><input type="text" inputmode="numeric" maxlength="20" class="bank-account-input" value="${escapeHtml(u.bankAccount || '')}" placeholder="ยังไม่ระบุ" /></div>
              </div>
            </div>

            <div class="payroll-box" style="background:#f0fdfa; border-color:#99f6e4;">
              <div class="payroll-box-label" style="color:#0f766e;">📍 จุดเช็กอินที่อนุญาต (Multi-Location)</div>
              <div class="loc-check-list">
                ${(activeLocs.length ? activeLocs : [{ locId: 'LOC-001', name: state.settings.locationName || 'โรงงานปูคา' }]).map((loc) => {
                  const userLocIds = String(u.allowedLocations || '').split(',').map((s) => s.trim()).filter(Boolean);
                  const checked = userLocIds.length ? userLocIds.includes(loc.locId) : loc.locId === 'LOC-001';
                  return `<label class="loc-check-item"><input type="checkbox" class="user-loc-chk" value="${escapeHtml(loc.locId)}" ${checked ? 'checked' : ''} /><span>${escapeHtml(loc.name)}</span></label>`;
                }).join('')}
              </div>
            </div>

            <button class="btn btn-primary btn-sm btn-block save-user-btn" type="button">บันทึกข้อมูลพนักงาน</button>
          </div>
        `;
      })
      .join('');

    el.usersList.querySelectorAll('.save-user-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const row = btn.closest('.user-row');
        const bankName = row.querySelector('.bank-name-select').value;
        const bankAccount = cleanBankAccount(row.querySelector('.bank-account-input').value);
        const bankErr = validateBankInput(bankName, bankAccount);
        if (bankErr) { showAlert('บัญชีธนาคารไม่ถูกต้อง', bankErr, 'danger'); return; }

        const checkedLocs = Array.from(row.querySelectorAll('.user-loc-chk:checked')).map((c) => c.value);
        if (!checkedLocs.length) {
          showAlert('กรุณาเลือกจุดเช็กอิน', 'ต้องเลือกจุดเช็กอินอย่างน้อย 1 จุด', 'danger');
          return;
        }

        btn.disabled = true;
        btn.textContent = 'กำลังบันทึก...';
        const upd = await apiCall({
          action: 'updateUser',
          userId: state.user.userId,
          targetUserId: row.dataset.uid,
          name: row.querySelector('.user-name-input').value.trim(),
          department: row.querySelector('.user-dept-input').value.trim(),
          role: row.querySelector('.user-role-select').value,
          status: row.querySelector('.user-status-select').value,
          payType: row.querySelector('.pay-type-select').value,
          basePay: Number(row.querySelector('.base-pay-input').value) || 0,
          extraPay: Number(row.querySelector('.extra-pay-input').value) || 0,
          otRate: Number(row.querySelector('.ot-rate-input').value) || 0,
          bankName, bankAccount,
          allowedLocations: checkedLocs.join(',')
        });
        btn.disabled = false;
        btn.textContent = 'บันทึกข้อมูลพนักงาน';
        if (!upd.ok) { showAlert('ไม่สำเร็จ', upd.error, 'danger'); return; }
        showAlert('บันทึกสำเร็จ', 'อัปเดตข้อมูลพนักงานเรียบร้อยแล้ว', 'success');
        await loadUsersList();
      });
    });
  }

  // ==========================================================================
  // HR & Super: 2. ประวัติบันทึกเวลา (Filter วันที่ / ประเภท / สถานะ)
  // ==========================================================================
  async function loadReports() {
    el.allLogsList.innerHTML = '<div class="empty-state">กำลังโหลดประวัติ...</div>';
    const res = await apiCall({
      action: 'getLogs',
      userId: state.user.userId,
      date: el.filterDate.value,
      search: el.filterSearch.value.trim(),
      type: el.filterType.value,
      status: el.filterStatus.value
    });

    if (!res.ok) {
      el.allLogsList.innerHTML = `<div class="empty-state">${escapeHtml(res.error || 'โหลดไม่สำเร็จ')}</div>`;
      return;
    }

    state.allLogs = res.logs || [];
    if (!state.allLogs.length) {
      el.allLogsList.innerHTML = '<div class="empty-state">ไม่พบรายการตามตัวกรอง</div>';
      return;
    }

    el.allLogsList.innerHTML = state.allLogs
      .map((item) => {
        const isIn = item.type.startsWith('เข้า');
        return `
          <div class="log-item">
            <div>
              <div class="log-main">${escapeHtml(item.name)} ${renderTimeStatusTag(item.timeStatus)}</div>
              <div class="log-sub">${escapeHtml(item.timestamp)} · ${escapeHtml(item.areaStatus || '-')}${item.note ? ' · ' + escapeHtml(item.note) : ''}</div>
            </div>
            <span class="log-badge ${isIn ? 'in' : 'out'}">${escapeHtml(item.type)}</span>
          </div>
        `;
      })
      .join('');
  }

  function exportLogsToCsv() {
    if (!state.allLogs.length) { showAlert('ไม่มีข้อมูล', 'ไม่มีรายการสำหรับส่งออก CSV', 'danger'); return; }
    const headers = ['timeStamp', 'ชื่อ', 'ประเภท', 'สิทธิ์', 'ระยะทาง(ม.)', 'พื้นที่', 'สถานะเวลา/OT', 'หมายเหตุ'];
    const rows = state.allLogs.map((l) => [l.timestamp, l.name, l.type, l.roleLabel, l.distance, l.areaStatus, l.timeStatus, l.note || '']);
    downloadCsv(`attendance_logs_${el.filterDate.value || 'all'}.csv`, headers, rows);
  }

  // ==========================================================================
  // HR & Super: 3. บันทึกเวลาย้อนหลัง (ผูกกับตารางเวลา + OT ย้อนหลัง)
  // ==========================================================================
  async function loadRetroSlotOptions() {
    await ensureUsersDropdownsLoaded();
    const uid = el.retroUserSelect.value;
    const d = el.retroDateInput.value;
    if (!uid || !d) return;

    const res = await apiCall({ action: 'getRetroOptions', userId: state.user.userId, targetUserId: uid, date: d });
    if (!res.ok) return;

    const opts = res.options || [];
    el.retroSlotSelect.innerHTML = opts.map((o) => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`).join('');
    el.retroOtHint.textContent = res.hasApprovedOt
      ? '✅ วันนี้มี OT ที่อนุมัติแล้ว สามารถเลือก เข้า/ออก OT ในช่องด้านบนได้'
      : '* ยังไม่มีตัวเลือก OT ในวันนี้ — หากต้องการลงเวลา OT ย้อนหลัง ให้ทำ "เปิด OT ย้อนหลัง" และรอ Super อนุมัติก่อน';
  }

  async function loadRetroRequests() {
    await ensureUsersDropdownsLoaded();
    el.retroList.innerHTML = '<div class="empty-state">กำลังโหลด...</div>';
    const res = await apiCall({
      action: 'getRetroRequests',
      userId: state.user.userId,
      status: el.retroStatusFilter.value
    });
    if (!res.ok) { el.retroList.innerHTML = `<div class="empty-state">${escapeHtml(res.error)}</div>`; return; }

    const items = res.items || [];
    if (!items.length) { el.retroList.innerHTML = '<div class="empty-state">ยังไม่มีรายการบันทึกเวลาย้อนหลัง</div>'; return; }

    el.retroList.innerHTML = items
      .map((it) => `
        <div class="approval-card">
          <div class="user-row-top">
            <div class="log-main">${escapeHtml(it.name)} · ${escapeHtml(it.slotType)} (${escapeHtml(it.timeVal)} น.)</div>
            <span class="status-pill ${statusToPillClass(it.status)}">${escapeHtml(it.status)}</span>
          </div>
          <div class="approval-meta">
            วันที่: ${escapeHtml(it.date)} · หมายเหตุ: ${escapeHtml(it.note)}<br/>
            ผู้สร้าง (HR): ${escapeHtml(it.hrName || '-')} · ผู้อนุมัติ (Super): ${escapeHtml(it.superName || 'รออนุมัติ')}
          </div>
        </div>
      `)
      .join('');
  }

  // ==========================================================================
  // HR & Super: 4. เปิด OT & เปิด OT ย้อนหลัง (เพิ่มได้ทีละหลายคน กดบันทึกรอบเดียว)
  // ==========================================================================
  function getApprovedEmployeeOptionsHtml(selectedUid) {
    const approved = state.users.filter((u) => u.status === 'approved');
    if (!approved.length) return '<option value="">ไม่มีพนักงาน</option>';
    return approved
      .map((u) => `<option value="${escapeHtml(u.userId)}" ${u.userId === selectedUid ? 'selected' : ''}>${escapeHtml(u.name)} (${escapeHtml(getRoleLabel(u.role))})</option>`)
      .join('');
  }

  function buildTime24PickerHtml(hiddenClass, valueStr, allow24, step1) {
    const clean = /^\d{1,2}:\d{2}$/.test(String(valueStr || '').trim()) ? String(valueStr).trim() : '17:00';
    const parts = clean.split(':');
    let hh = Math.max(0, Math.min(allow24 ? 24 : 23, Number(parts[0]) || 0));
    let mm = hh === 24 ? 0 : Math.max(0, Math.min(59, Number(parts[1]) || 0));
    const hhStr = String(hh).padStart(2, '0');
    const mmStr = String(mm).padStart(2, '0');
    const normVal = `${hhStr}:${mmStr}`;

    const maxH = allow24 ? 24 : 23;
    const hourOpts = [];
    for (let h = 0; h <= maxH; h++) {
      const hs = String(h).padStart(2, '0');
      hourOpts.push(`<option value="${hs}" ${hs === hhStr ? 'selected' : ''}>${hs}</option>`);
    }

    const mins = [];
    if (step1) {
      for (let m = 0; m < 60; m++) mins.push(m);
    } else {
      for (let m = 0; m < 60; m += 5) mins.push(m);
      if (mins.indexOf(mm) === -1) {
        mins.push(mm);
        mins.sort((a, b) => a - b);
      }
    }
    const minOpts = mins
      .map((m) => {
        const ms = String(m).padStart(2, '0');
        return `<option value="${ms}" ${ms === mmStr ? 'selected' : ''}>${ms}</option>`;
      })
      .join('');

    return `
      <div class="time24-picker" data-allow24="${allow24 ? '1' : '0'}">
        <select class="time24-hh" aria-label="ชั่วโมง (00-24)">${hourOpts.join('')}</select>
        <span class="time24-sep">:</span>
        <select class="time24-mm" aria-label="นาที" ${hh === 24 ? 'disabled' : ''}>${minOpts}</select>
        <span class="time24-unit">น.</span>
        ${hiddenClass ? `<input type="hidden" class="${hiddenClass}" value="${normVal}" />` : ''}
      </div>
    `;
  }

  function wireTime24Pickers(container) {
    container.querySelectorAll('.time24-picker').forEach((picker) => {
      if (picker.dataset.wired === '1') return;
      picker.dataset.wired = '1';
      const hhSel = picker.querySelector('.time24-hh');
      const mmSel = picker.querySelector('.time24-mm');
      const hidden = picker.querySelector('input[type="hidden"]');
      const sync = () => {
        if (hhSel.value === '24') {
          mmSel.value = '00';
          mmSel.disabled = true;
        } else {
          mmSel.disabled = false;
        }
        if (hidden) hidden.value = `${hhSel.value}:${mmSel.value}`;
      };
      hhSel.addEventListener('change', sync);
      mmSel.addEventListener('change', sync);
      sync();
    });
  }

  function initStaticTime24Pickers() {
    document.querySelectorAll('input[data-time24="1"]').forEach((hidden) => {
      if (hidden.dataset.upgraded === '1') return;
      hidden.dataset.upgraded = '1';
      const allow24 = hidden.dataset.allow24 === '1';
      const step1 = hidden.dataset.step1 === '1';
      const wrapper = document.createElement('div');
      wrapper.innerHTML = buildTime24PickerHtml('', hidden.value || '08:00', allow24, step1);
      const picker = wrapper.firstElementChild;
      hidden.parentNode.insertBefore(picker, hidden);
      picker.appendChild(hidden);
      wireTime24Pickers(picker.parentNode);
    });
  }

  function setTime24Value(hiddenEl, valStr) {
    if (!hiddenEl) return;
    const clean = /^\d{1,2}:\d{2}$/.test(String(valStr || '').trim()) ? String(valStr).trim() : '08:00';
    const [rawH, rawM] = clean.split(':');
    const hh = String(Math.max(0, Math.min(24, Number(rawH) || 0))).padStart(2, '0');
    const mm = hh === '24' ? '00' : String(Math.max(0, Math.min(59, Number(rawM) || 0))).padStart(2, '0');
    const picker = hiddenEl.closest('.time24-picker');
    if (picker) {
      const hhSel = picker.querySelector('.time24-hh');
      const mmSel = picker.querySelector('.time24-mm');
      if (hhSel) hhSel.value = hh;
      if (mmSel) {
        if (!Array.from(mmSel.options).some((o) => o.value === mm)) {
          const opt = document.createElement('option');
          opt.value = mm;
          opt.textContent = mm;
          mmSel.appendChild(opt);
        }
        mmSel.value = mm;
        mmSel.disabled = hh === '24';
      }
    }
    hiddenEl.value = `${hh}:${mm}`;
  }

  function openSignatureModal(summaryText) {
    return new Promise((resolve) => {
      el.sigSummaryText.textContent = summaryText || 'กรุณาลงลายเซ็นเพื่อยืนยันการอนุมัติ';
      el.sigHintText.textContent = 'ใช้นิ้วหรือเมาส์เซ็นชื่อในกรอบด้านบน (เซ็นอะไรก็ได้)';
      el.sigHintText.classList.remove('error');

      const canvas = el.sigCanvas;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      let drawing = false;
      let hasStroke = false;

      const getPos = (ev) => {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        return { x: (ev.clientX - rect.left) * scaleX, y: (ev.clientY - rect.top) * scaleY };
      };

      const onDown = (ev) => {
        ev.preventDefault();
        drawing = true;
        hasStroke = true;
        el.sigHintText.classList.remove('error');
        const p = getPos(ev);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + 0.1, p.y + 0.1);
        ctx.stroke();
        if (canvas.setPointerCapture) {
          try { canvas.setPointerCapture(ev.pointerId); } catch (_) {}
        }
      };
      const onMove = (ev) => {
        if (!drawing) return;
        ev.preventDefault();
        const p = getPos(ev);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      };
      const onUp = () => { drawing = false; };

      const onClear = () => {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        hasStroke = false;
      };

      const cleanup = (result) => {
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerup', onUp);
        canvas.removeEventListener('pointercancel', onUp);
        el.sigClearBtn.removeEventListener('click', onClear);
        el.sigCancelBtn.removeEventListener('click', onCancel);
        el.sigConfirmBtn.removeEventListener('click', onConfirm);
        el.signatureModal.classList.add('hidden');
        resolve(result);
      };

      const onCancel = () => cleanup(null);
      const onConfirm = () => {
        if (!hasStroke) {
          el.sigHintText.textContent = '⚠️ กรุณาวาดลายเซ็นในกรอบด้านบนก่อนกดยืนยัน';
          el.sigHintText.classList.add('error');
          return;
        }
        const dataUrl = canvas.toDataURL('image/png');
        cleanup(dataUrl);
      };

      canvas.addEventListener('pointerdown', onDown);
      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerup', onUp);
      canvas.addEventListener('pointercancel', onUp);
      el.sigClearBtn.addEventListener('click', onClear);
      el.sigCancelBtn.addEventListener('click', onCancel);
      el.sigConfirmBtn.addEventListener('click', onConfirm);
      el.signatureModal.classList.remove('hidden');
    });
  }

  function renderSignaturePreviewHtml(sigData) {
    if (!sigData) return '';
    if (String(sigData).startsWith('data:image/')) {
      return `<div><span class="sig-badge">✍️ ลงลายเซ็น Super แล้ว</span><img class="sig-thumb" src="${escapeHtml(sigData)}" alt="ลายเซ็นผู้อนุมัติ" /></div>`;
    }
    return `<div><span class="sig-badge">✍️ อนุมัติโดย Super แล้ว</span></div>`;
  }

  function addOtRow(prefill) {
    const rows = el.otRowsContainer.querySelectorAll('.ot-row-item');
    const lastRow = rows.length ? rows[rows.length - 1] : null;
    const today = getLocalDateIso(new Date());
    const dateVal = (prefill && prefill.date) || (lastRow ? lastRow.querySelector('.ot-row-date').value : today);
    const startVal = (prefill && prefill.startTime) || (lastRow ? lastRow.querySelector('.ot-row-start').value : '17:00');
    const endVal = (prefill && prefill.endTime) || (lastRow ? lastRow.querySelector('.ot-row-end').value : '19:00');
    const noteVal = (prefill && prefill.note) || '';
    const uidVal = (prefill && prefill.userId) || '';

    const div = document.createElement('div');
    div.className = 'ot-row-item';
    div.innerHTML = `
      <div class="ot-row-head">
        <span class="ot-row-idx">รายการที่ ${rows.length + 1}</span>
        <button type="button" class="btn btn-outline btn-sm remove-ot-row-btn" style="padding:2px 7px; font-size:11px; color:#dc2626; border-color:#fecaca;">ลบ</button>
      </div>
      <div class="filter-row" style="margin-bottom:0;">
        <div>
          <label class="form-label" style="font-size:11px;">ชื่อพนักงาน *</label>
          <select class="form-select ot-row-user" style="padding:6px 8px; font-size:12px;" required>${getApprovedEmployeeOptionsHtml(uidVal)}</select>
        </div>
        <div>
          <label class="form-label" style="font-size:11px;">วันที่ *</label>
          <input class="form-input ot-row-date" type="date" style="padding:6px 8px; font-size:12px;" value="${escapeHtml(dateVal)}" required />
        </div>
      </div>
      <div class="shift-time-grid">
        <div class="shift-time-field"><label>เวลาเข้า OT * (00:00–24:00)</label>${buildTime24PickerHtml('ot-row-start', startVal, false)}</div>
        <div class="shift-time-field"><label>เวลาออก OT * (00:00–24:00)</label>${buildTime24PickerHtml('ot-row-end', endVal, true)}</div>
      </div>
      <div>
        <input class="form-input ot-row-note" type="text" style="padding:6px 8px; font-size:12px;" value="${escapeHtml(noteVal)}" placeholder="หมายเหตุ เช่น ไม่พักกลางวัน / อยู่ช่วยแพ็ค" />
      </div>
    `;

    wireTime24Pickers(div);
    div.querySelector('.remove-ot-row-btn').addEventListener('click', () => {
      if (el.otRowsContainer.querySelectorAll('.ot-row-item').length <= 1) return;
      div.remove();
      renumberOtRows();
    });

    el.otRowsContainer.appendChild(div);
    renumberOtRows();
  }

  function renumberOtRows() {
    const items = el.otRowsContainer.querySelectorAll('.ot-row-item');
    items.forEach((row, idx) => {
      row.querySelector('.ot-row-idx').textContent = `รายการที่ ${idx + 1}`;
      row.querySelector('.remove-ot-row-btn').classList.toggle('hidden', items.length <= 1);
    });
  }

  function resetOtRows(prefill) {
    el.otEditId.value = '';
    el.otRowsContainer.innerHTML = '';
    el.addOtRowBtn.classList.remove('hidden');
    el.otFormTitle.textContent = state.otMode === 'ปกติ'
      ? 'เปิด OT หลายคนพร้อมกัน (กดบันทึกรอบเดียว)'
      : 'เปิด OT ย้อนหลังหลายคนพร้อมกัน (กดบันทึกรอบเดียว)';
    el.otSaveBtn.textContent = 'บันทึกทั้งหมด';
    addOtRow(prefill);
  }

  async function loadOtRequests() {
    await ensureUsersDropdownsLoaded();
    if (!el.otRowsContainer.querySelectorAll('.ot-row-item').length) {
      resetOtRows();
    }
    el.otList.innerHTML = '<div class="empty-state">กำลังโหลดรายการ OT...</div>';
    const res = await apiCall({
      action: 'getOtRequests',
      userId: state.user.userId,
      category: state.otMode,
      status: el.otStatusFilter.value
    });
    if (!res.ok) { el.otList.innerHTML = `<div class="empty-state">${escapeHtml(res.error)}</div>`; return; }

    const items = res.items || [];
    const hrPendingCount = items.filter((it) => it.status === 'รอ HR ตรวจสอบ').length;
    if (!el.otStatusFilter.value && state.otMode === 'ปกติ') {
      state.hrPendingOtCount = hrPendingCount;
      if (el.menuOtBadge) {
        el.menuOtBadge.textContent = hrPendingCount;
        el.menuOtBadge.classList.toggle('hidden', hrPendingCount <= 0);
      }
    }
    if (!items.length) { el.otList.innerHTML = `<div class="empty-state">ยังไม่มีรายการเปิด OT (${escapeHtml(state.otMode)})</div>`; return; }

    // ดันรายการ "รอ HR ตรวจสอบ" ขึ้นด้านบนสุดเพื่อให้ HR เห็นทันที
    const sortedItems = [...items].sort((a, b) => (a.status === 'รอ HR ตรวจสอบ' ? -1 : 0) - (b.status === 'รอ HR ตรวจสอบ' ? -1 : 0));
    const hrReviewItems = sortedItems.filter((it) => it.status === 'รอ HR ตรวจสอบ');

    const batchBarHtml = hrReviewItems.length > 0
      ? `
        <div class="batch-approve-bar" style="background:#fffbeb; border-color:#fcd34d;">
          <div class="batch-approve-top" style="color:#b45309;">
            <label class="ot-check-label">
              <input type="checkbox" id="selectAllHrOtChk" checked />
              <span>เลือกคำขอจากพนักงานทั้งหมด (${hrReviewItems.length} รายการ)</span>
            </label>
            <span id="selectedHrOtCountText" style="font-size:11px;">เลือกอยู่ ${hrReviewItems.length}</span>
          </div>
          <div class="modal-actions">
            <button type="button" id="batchRejectHrOtBtn" class="btn btn-danger btn-sm">❌ ปฏิเสธที่เลือก</button>
            <button type="button" id="batchForwardHrOtBtn" class="btn btn-primary btn-sm">📤 ส่งต่อ Super ที่เลือก</button>
          </div>
        </div>
      `
      : '';

    el.otList.innerHTML = batchBarHtml + sortedItems
      .map((it) => {
        const isHrReview = it.status === 'รอ HR ตรวจสอบ';
        const stLabel = it.status === 'รออนุมัติ' ? 'รอ Super อนุมัติ' : it.status;
        return `
        <div class="approval-card ${isHrReview ? 'hr-review-card' : ''}">
          <div class="user-row-top">
            ${isHrReview
              ? `<label class="ot-check-label"><input type="checkbox" class="hr-ot-select-chk" value="${escapeHtml(it.otId)}" checked /><span class="log-main">${escapeHtml(it.name)} · ${escapeHtml(it.otSlot)} (${escapeHtml(it.startTime)}–${escapeHtml(it.endTime)} น.)</span></label>`
              : `<div class="log-main">${escapeHtml(it.name)} · ${escapeHtml(it.otSlot)} (${escapeHtml(it.startTime)}–${escapeHtml(it.endTime)} น.)</div>`
            }
            <span class="status-pill ${statusToPillClass(it.status)}">${escapeHtml(stLabel)}</span>
          </div>
          <div class="approval-meta">
            วันที่: ${escapeHtml(it.date)} (${escapeHtml(it.category)}) · หมายเหตุ: ${escapeHtml(it.note || '-')}<br/>
            ผู้เปิด (HR): ${escapeHtml(it.hrName || '-')} · ผู้อนุมัติ (Super): ${escapeHtml(it.superName || 'รออนุมัติ')}
            ${it.status === 'อนุมัติแล้ว' ? renderSignaturePreviewHtml(it.signatureData) : ''}
          </div>
          ${isHrReview ? `
            <div class="modal-actions" style="margin-top:4px;">
              <button type="button" class="btn btn-danger btn-sm forward-ot-btn" data-id="${escapeHtml(it.otId)}" data-dec="reject">❌ ปฏิเสธ</button>
              <button type="button" class="btn btn-primary btn-sm forward-ot-btn" data-id="${escapeHtml(it.otId)}" data-dec="forward">📤 ส่งต่อให้ Super</button>
            </div>
          ` : ''}
          ${(it.status === 'รออนุมัติ' || isHrReview) ? `<button type="button" class="btn btn-outline btn-sm edit-ot-btn" data-ot='${escapeHtml(JSON.stringify(it))}'>✏️ แก้ไขรายการนี้</button>` : ''}
        </div>
      `;
      })
      .join('');

    // Wire up Select All & Batch Forward/Reject for HR review items
    const selectAllHrChk = $('selectAllHrOtChk');
    const selectedHrText = $('selectedHrOtCountText');
    const getSelectedHrOtIds = () => Array.from(el.otList.querySelectorAll('.hr-ot-select-chk:checked')).map((c) => c.value);
    const updateHrSelectedCount = () => {
      const chks = el.otList.querySelectorAll('.hr-ot-select-chk');
      const count = getSelectedHrOtIds().length;
      if (selectedHrText) selectedHrText.textContent = `เลือกอยู่ ${count}`;
      if (selectAllHrChk) selectAllHrChk.checked = chks.length > 0 && count === chks.length;
    };
    if (selectAllHrChk) {
      selectAllHrChk.addEventListener('change', () => {
        el.otList.querySelectorAll('.hr-ot-select-chk').forEach((c) => { c.checked = selectAllHrChk.checked; });
        updateHrSelectedCount();
      });
    }
    el.otList.querySelectorAll('.hr-ot-select-chk').forEach((c) => c.addEventListener('change', updateHrSelectedCount));

    const runBatchHrForward = async (decision, btn) => {
      const ids = getSelectedHrOtIds();
      if (!ids.length) { showAlert('ยังไม่ได้เลือกรายการ', 'กรุณาติ๊กเลือกรายการคำขอ OT อย่างน้อย 1 รายการ', 'danger'); return; }
      btn.disabled = true;
      const r = await apiCall({ action: 'forwardOtToSuperBatch', userId: state.user.userId, otIds: JSON.stringify(ids), decision });
      btn.disabled = false;
      showAlert(r.ok ? 'ดำเนินการสำเร็จ' : 'ผิดพลาด', r.message || r.error, r.ok ? 'success' : 'danger');
      await loadOtRequests();
    };
    const batchFwdBtn = $('batchForwardHrOtBtn');
    const batchRejHrBtn = $('batchRejectHrOtBtn');
    if (batchFwdBtn) batchFwdBtn.addEventListener('click', () => runBatchHrForward('forward', batchFwdBtn));
    if (batchRejHrBtn) batchRejHrBtn.addEventListener('click', () => runBatchHrForward('reject', batchRejHrBtn));

    el.otList.querySelectorAll('.forward-ot-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        const r = await apiCall({ action: 'forwardOtToSuper', userId: state.user.userId, otId: btn.dataset.id, decision: btn.dataset.dec });
        showAlert(r.ok ? 'ดำเนินการสำเร็จ' : 'ผิดพลาด', r.message || r.error, r.ok ? 'success' : 'danger');
        await loadOtRequests();
      });
    });

    el.otList.querySelectorAll('.edit-ot-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const it = JSON.parse(btn.dataset.ot);
        el.otEditId.value = it.otId;
        el.otRowsContainer.innerHTML = '';
        el.addOtRowBtn.classList.add('hidden');
        addOtRow({ userId: it.userId, date: it.date, startTime: it.startTime, endTime: it.endTime, note: it.note || '' });
        el.otFormTitle.textContent = `✏️ กำลังแก้ไขคำขอ ${it.otSlot} (${it.name})`;
        el.otSaveBtn.textContent = 'บันทึกการแก้ไข';
        el.otForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
  }

  // ==========================================================================
  // Super-Only: 5. ศูนย์รวมรายการรออนุมัติ (อนุมัติ OT หลายคนพร้อมกันในรอบเดียวได้!)
  // ==========================================================================
  async function loadPendingApprovals() {
    if (state.user.role !== 'Super') return;
    el.approvalsList.innerHTML = '<div class="empty-state">กำลังโหลดรายการรออนุมัติ...</div>';
    const res = await apiCall({ action: 'getPendingApprovals', userId: state.user.userId });
    if (!res.ok) { el.approvalsList.innerHTML = `<div class="empty-state">${escapeHtml(res.error)}</div>`; return; }

    const ots = res.pendingOts || [];
    const retros = res.pendingRetros || [];
    const leaves = res.pendingLeaves || [];
    const users = res.pendingUsers || [];
    const total = ots.length + retros.length + leaves.length + users.length;
    state.pendingCount = total;
    el.menuApprovalBadge.textContent = total;
    el.menuApprovalBadge.classList.toggle('hidden', total === 0);

    if (!total) {
      el.approvalsList.innerHTML = '<div class="empty-state">✅ ไม่มีรายการค้างรออนุมัติ</div>';
      return;
    }

    const parts = [];

    // แถบอนุมัติ OT หลายรายการพร้อมกันในรอบเดียว
    if (ots.length > 0) {
      parts.push(`
        <div class="batch-approve-bar">
          <div class="batch-approve-top">
            <label class="ot-check-label">
              <input type="checkbox" id="selectAllOtChk" checked />
              <span>เลือก OT ทั้งหมด (${ots.length} รายการ)</span>
            </label>
            <span id="selectedOtCountText" style="font-size:11px;">เลือกอยู่ ${ots.length}</span>
          </div>
          <div class="modal-actions">
            <button type="button" id="batchRejectOtBtn" class="btn btn-danger btn-sm">ไม่อนุมัติที่เลือก</button>
            <button type="button" id="batchApproveOtBtn" class="btn btn-primary btn-sm">✓ อนุมัติ OT ที่เลือกทั้งหมด</button>
          </div>
        </div>
      `);
    }

    ots.forEach((it) => {
      parts.push(`
        <div class="approval-card">
          <div class="user-row-top">
            <label class="ot-check-label">
              <input type="checkbox" class="ot-select-chk" value="${escapeHtml(it.otId)}" checked />
              <span class="log-main">⚡ เปิด ${escapeHtml(it.otSlot)} (${escapeHtml(it.category)}) · ${escapeHtml(it.name)}</span>
            </label>
            <span class="status-pill pending">รออนุมัติ</span>
          </div>
          <div class="approval-meta">
            วันที่ ${escapeHtml(it.date)} เวลา ${escapeHtml(it.startTime)}–${escapeHtml(it.endTime)} น.<br/>
            หมายเหตุ: ${escapeHtml(it.note || '-')} · HR ผู้สร้าง: ${escapeHtml(it.hrName)}
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-danger btn-sm decide-ot-btn" data-id="${escapeHtml(it.otId)}" data-dec="reject">ไม่อนุมัติ</button>
            <button type="button" class="btn btn-primary btn-sm decide-ot-btn" data-id="${escapeHtml(it.otId)}" data-dec="approve">อนุมัติ OT</button>
          </div>
        </div>
      `);
    });

    retros.forEach((it) => {
      parts.push(`
        <div class="approval-card">
          <div class="user-row-top">
            <div class="log-main">⏪ เวลาย้อนหลัง · ${escapeHtml(it.name)}</div>
            <span class="status-pill pending">รออนุมัติ</span>
          </div>
          <div class="approval-meta">
            วันที่ ${escapeHtml(it.date)} · ${escapeHtml(it.slotType)} เวลา ${escapeHtml(it.timeVal)} น.<br/>
            หมายเหตุ: ${escapeHtml(it.note)} · HR ผู้สร้าง: ${escapeHtml(it.hrName)}
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-danger btn-sm decide-retro-btn" data-id="${escapeHtml(it.reqId)}" data-dec="reject">ไม่อนุมัติ</button>
            <button type="button" class="btn btn-primary btn-sm decide-retro-btn" data-id="${escapeHtml(it.reqId)}" data-dec="approve">อนุมัติเวลา</button>
          </div>
        </div>
      `);
    });

    leaves.forEach((lv) => {
      const dateStr = lv.startDate === lv.endDate ? lv.startDate : `${lv.startDate} – ${lv.endDate}`;
      const durStr = lv.durationType === 'ระบุเวลาเอง' && lv.startTime ? `${lv.durationType} (${lv.startTime}–${lv.endTime} น.)` : lv.durationType;
      parts.push(`
        <div class="approval-card" style="background:#f0f9ff; border-color:#bae6fd;">
          <div class="user-row-top">
            <div class="log-main">🏖️ ขอลางาน (${escapeHtml(lv.leaveType)}) · ${escapeHtml(lv.name)}</div>
            <span class="status-pill pending">รออนุมัติ</span>
          </div>
          <div class="approval-meta">
            วันที่ ${escapeHtml(dateStr)} · ${escapeHtml(durStr)}<br/>
            เหตุผล: ${escapeHtml(lv.reason || '-')}
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-danger btn-sm decide-leave-btn" data-id="${escapeHtml(lv.leaveId)}" data-dec="reject">ไม่อนุมัติ</button>
            <button type="button" class="btn btn-primary btn-sm decide-leave-btn" data-id="${escapeHtml(lv.leaveId)}" data-dec="approve">อนุมัติลางาน</button>
          </div>
        </div>
      `);
    });

    users.forEach((u) => {
      parts.push(`
        <div class="approval-card">
          <div class="user-row-top">
            <div class="log-main">👤 พนักงานใหม่ · ${escapeHtml(u.name)}</div>
            <span class="status-pill pending">รออนุมัติ</span>
          </div>
          <div class="approval-meta">แผนก: ${escapeHtml(u.department || '-')} · ลงทะเบียนเมื่อ ${escapeHtml(u.createdAt)}</div>
          <button type="button" class="btn btn-primary btn-sm quick-approve-user-btn" data-uid="${escapeHtml(u.userId)}">อนุมัติเป็นพนักงานทั่วไป</button>
        </div>
      `);
    });

    el.approvalsList.innerHTML = parts.join('');

    // Wire up Select All & Batch Approve/Reject OT
    const selectAllChk = $('selectAllOtChk');
    const selectedText = $('selectedOtCountText');
    const getSelectedOtIds = () => Array.from(el.approvalsList.querySelectorAll('.ot-select-chk:checked')).map((c) => c.value);
    const updateSelectedCount = () => {
      const chks = el.approvalsList.querySelectorAll('.ot-select-chk');
      const checkedCount = getSelectedOtIds().length;
      if (selectedText) selectedText.textContent = `เลือกอยู่ ${checkedCount}`;
      if (selectAllChk) selectAllChk.checked = chks.length > 0 && checkedCount === chks.length;
    };

    if (selectAllChk) {
      selectAllChk.addEventListener('change', () => {
        el.approvalsList.querySelectorAll('.ot-select-chk').forEach((c) => { c.checked = selectAllChk.checked; });
        updateSelectedCount();
      });
    }
    el.approvalsList.querySelectorAll('.ot-select-chk').forEach((c) => c.addEventListener('change', updateSelectedCount));

    const runBatchOtDecision = async (decision, btn) => {
      const ids = getSelectedOtIds();
      if (!ids.length) { showAlert('ยังไม่ได้เลือกรายการ', 'กรุณาติ๊กเลือกรายการ OT อย่างน้อย 1 รายการ', 'danger'); return; }
      let signatureData = '';
      if (decision === 'approve') {
        signatureData = await openSignatureModal(`ยืนยันอนุมัติคำขอ OT ทั้งหมด ${ids.length} รายการ`);
        if (!signatureData) return;
      }
      btn.disabled = true;
      const r = await apiCall({ action: 'decideOtRequestsBatch', userId: state.user.userId, otIds: JSON.stringify(ids), decision, signatureData });
      btn.disabled = false;
      showAlert(r.ok ? 'ดำเนินการสำเร็จ' : 'ผิดพลาด', r.message || r.error, r.ok ? 'success' : 'danger');
      await loadPendingApprovals();
    };

    const batchApproveBtn = $('batchApproveOtBtn');
    const batchRejectBtn = $('batchRejectOtBtn');
    if (batchApproveBtn) batchApproveBtn.addEventListener('click', () => runBatchOtDecision('approve', batchApproveBtn));
    if (batchRejectBtn) batchRejectBtn.addEventListener('click', () => runBatchOtDecision('reject', batchRejectBtn));

    el.approvalsList.querySelectorAll('.decide-ot-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const decision = btn.dataset.dec;
        let signatureData = '';
        if (decision === 'approve') {
          signatureData = await openSignatureModal('ยืนยันอนุมัติคำขอเปิด OT รายการนี้');
          if (!signatureData) return;
        }
        btn.disabled = true;
        const r = await apiCall({ action: 'decideOtRequest', userId: state.user.userId, otId: btn.dataset.id, decision, signatureData });
        showAlert(r.ok ? 'ดำเนินการสำเร็จ' : 'ผิดพลาด', r.message || r.error, r.ok ? 'success' : 'danger');
        await loadPendingApprovals();
      });
    });

    el.approvalsList.querySelectorAll('.decide-retro-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const decision = btn.dataset.dec;
        let signatureData = '';
        if (decision === 'approve') {
          signatureData = await openSignatureModal('ยืนยันอนุมัติคำขอบันทึกเวลาย้อนหลังรายการนี้');
          if (!signatureData) return;
        }
        btn.disabled = true;
        const r = await apiCall({ action: 'decideRetroRequest', userId: state.user.userId, reqId: btn.dataset.id, decision, signatureData });
        showAlert(r.ok ? 'ดำเนินการสำเร็จ' : 'ผิดพลาด', r.message || r.error, r.ok ? 'success' : 'danger');
        await loadPendingApprovals();
      });
    });

    el.approvalsList.querySelectorAll('.decide-leave-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const decision = btn.dataset.dec;
        let signatureData = '';
        if (decision === 'approve') {
          signatureData = await openSignatureModal('ยืนยันอนุมัติคำขอลางานรายการนี้');
          if (!signatureData) return;
        }
        btn.disabled = true;
        const r = await apiCall({ action: 'decideLeaveRequest', userId: state.user.userId, leaveId: btn.dataset.id, decision, signatureData });
        showAlert(r.ok ? 'ดำเนินการสำเร็จ' : 'ผิดพลาด', r.message || r.error, r.ok ? 'success' : 'danger');
        await loadPendingApprovals();
      });
    });

    el.approvalsList.querySelectorAll('.quick-approve-user-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        const r = await apiCall({ action: 'updateUser', userId: state.user.userId, targetUserId: btn.dataset.uid, status: 'approved', role: 'User' });
        showAlert(r.ok ? 'อนุมัติสำเร็จ' : 'ผิดพลาด', r.message || r.error, r.ok ? 'success' : 'danger');
        await loadPendingApprovals();
      });
    });
  }

  // ==========================================================================
  // Dashboards (Personal & Super-Only Payroll + Payout History)
  // ==========================================================================
  async function loadMyDashboard() {
    if (!state.user) return;
    el.myDashDaysList.innerHTML = '<div class="empty-state">กำลังโหลดข้อมูลสรุป...</div>';
    const mode = state.myDashMode;
    const dateVal = el.myDashDate.value || getLocalDateIso(new Date());
    const monthVal = el.myDashMonth.value || dateVal.slice(0, 7);

    const res = await apiCall({ action: 'getDashboard', userId: state.user.userId, scope: 'self', mode, date: dateVal, month: monthVal });
    if (!res.ok || !res.dashboard) { el.myDashDaysList.innerHTML = `<div class="empty-state">${escapeHtml(res.error || 'โหลดไม่สำเร็จ')}</div>`; return; }

    const d = res.dashboard;
    const me = (d.employees && d.employees[0]) || { workDays: 0, lateDays: 0, lateMinutes: 0, otHours: 0, days: [] };
    const isHalf = mode === 'half1' || mode === 'half2';

    el.myDashPeriodLabel.textContent = formatPeriodLabel(mode, d.period);
    el.myStatWorkDays.textContent = me.workDays;
    el.myStatLate.textContent = me.lateDays;
    el.myStatOtHours.textContent = me.otHours;
    el.myStatIncome.textContent = formatMoney(me.estimatedPay || 0);

    if (me.workDays > 0 || ((mode === 'month' || isHalf) && (me.estimatedPay || 0) > 0)) {
      el.myDashIncomeBar.classList.remove('hidden');
      const dedBadge = (me.lateDeduction || 0) > 0 ? ` <small style="font-weight:500;color:#fecaca;">(หักมาสาย -${formatMoney(me.lateDeduction)} ฿)</small>` : '';
      el.myDashIncomeBar.innerHTML = `<span>💰 รายได้สุทธิ${escapeHtml(formatPeriodLabel(mode, d.period))}${dedBadge}</span><span>${formatMoney(me.estimatedPay || 0)} ฿</span>`;
    } else {
      el.myDashIncomeBar.classList.add('hidden');
    }

    el.myDashLateInfo.classList.toggle('hidden', me.workDays === 0);
    el.myDashLateInfo.className = 'admin-alert-inline ' + ((me.lateDeduction || 0) > 0 ? '' : 'all-ok');
    if (me.lateMinutes > 0) {
      if (me.payType === 'monthly') {
        el.myDashLateInfo.textContent = `⏰ ช่วงนี้สาย ${me.lateDays} ครั้ง รวม ${me.lateMinutes} นาที (พนักงานเงินเดือน · ไม่หักเงิน)`;
      } else if ((me.lateDeduction || 0) > 0) {
        el.myDashLateInfo.textContent = `⏰ ช่วงนี้สาย ${me.lateDays} ครั้ง รวม ${me.lateMinutes} นาที (เกิน 10 นาที/วีค · หักเต็ม ${me.billableLateMinutes || me.lateMinutes} นาที = -${formatMoney(me.lateDeduction)} ฿)`;
      } else {
        el.myDashLateInfo.textContent = `⏰ ช่วงนี้สาย ${me.lateDays} ครั้ง รวม ${me.lateMinutes} นาที (ไม่เกิน 10 นาที ผ่อนผันไม่หักเงิน)`;
      }
    } else {
      el.myDashLateInfo.textContent = '✅ เข้างานตรงเวลาครบทุกวันในช่วงนี้';
    }

    if (!me.days || !me.days.length) {
      el.myDashDaysList.innerHTML = '<div class="empty-state">ยังไม่มีประวัติในช่วงที่เลือก</div>';
      return;
    }

    el.myDashDaysList.innerHTML = me.days
      .map((day) => `
        <div class="day-card">
          <div class="day-card-top">
            <div>
              <div class="log-main">${escapeHtml(day.date)} ${day.otHours > 0 ? `<span class="time-status-tag ot">OT ${day.otHours} ชม.</span>` : ''}</div>
              <div class="log-sub">รอบ-1: ${escapeHtml(day.checkInTime)}-${escapeHtml(day.breakOutTime)} · รอบ-2: ${escapeHtml(day.afternoonInTime)}-${escapeHtml(day.checkOutTime)}</div>
            </div>
            <span class="time-status-tag ${day.lateMinutes > 0 || !day.hasMorningAndEvening ? 'late' : 'ok'}">${escapeHtml(day.statusText)}</span>
          </div>
          ${day.incompleteScan ? `<div class="day-late-line" style="background:#fffbeb;border-color:#fde68a;color:#92400e;">⚠️ สแกนไม่ครบ ${day.normalScanCount}/4 รอบ (ขาด: ${escapeHtml((day.missingScans || []).join(', '))})</div>` : ''}
          <div class="day-income-row"><span>รายได้วันนี้</span><strong>${formatMoney(day.dayIncome || 0)} ฿</strong></div>
        </div>
      `)
      .join('');
  }

  async function loadAdminDailySummary() {
    if (state.user.role !== 'Super') return;
    await ensureUsersDropdownsLoaded();
    el.adminDailyList.innerHTML = '<div class="empty-state">กำลังโหลดสรุปเงินเดือน...</div>';

    const mode = state.adminDashMode;
    const dateVal = el.adminDailyDate.value || getLocalDateIso(new Date());
    const monthVal = el.adminDailyMonth.value || dateVal.slice(0, 7);

    const res = await apiCall({
      action: 'getDashboard',
      userId: state.user.userId,
      scope: 'all',
      mode,
      date: dateVal,
      month: monthVal,
      targetUserId: el.adminDashUserFilter.value
    });

    if (!res.ok || !res.dashboard) { el.adminDailyList.innerHTML = `<div class="empty-state">${escapeHtml(res.error || 'โหลดไม่สำเร็จ')}</div>`; return; }

    const d = res.dashboard;
    state.adminDashboard = d;
    const isHalf = mode === 'half1' || mode === 'half2';

    el.adminStatWorkDays.textContent = d.totals.totalWorkDays;
    el.adminStatLate.textContent = d.totals.totalLateDays;
    el.adminStatOtHours.textContent = d.totals.totalOtHours;
    el.adminStatOtPay.textContent = formatMoney(d.totals.totalOtPay || 0);

    el.adminTotalPayrollBar.classList.remove('hidden');
    const totalDedNote = (d.totals.totalLateDeduction || 0) > 0
      ? ` <small style="font-weight:500;color:#fecaca;">(หักมาสายรวม -${formatMoney(d.totals.totalLateDeduction)} ฿)</small>`
      : '';
    el.adminTotalPayrollBar.innerHTML = `<span>💰 ยอดทำจ่ายรวม (${escapeHtml(formatPeriodLabel(mode, d.period))})${totalDedNote}</span><span>${formatMoney(d.totals.totalEstimatedPay || 0)} ฿</span>`;

    if (mode === 'day' && d.lateAlerts && d.lateAlerts.length) {
      el.adminDailyAlertBox.classList.remove('hidden');
      el.adminDailyAlertBox.className = 'admin-alert-inline';
      const renderInlineAlerts = (cat) => {
        const filtered = cat === 'all' ? d.lateAlerts : d.lateAlerts.filter((a) => (a.category || 'other') === cat);
        const rowsHtml = filtered.length
          ? filtered.map((a) => `• <strong>${escapeHtml(a.name)}</strong>: ${escapeHtml(a.alertText)}`).join('<br/>')
          : '<span style="color:#64748b;">ไม่มีรายการในหมวดนี้</span>';
        const bodyEl = el.adminDailyAlertBox.querySelector('.inline-alert-rows');
        if (bodyEl) bodyEl.innerHTML = rowsHtml;
      };
      el.adminDailyAlertBox.innerHTML = `
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
          <strong>🔔 แจ้งเตือนวันที่ ${escapeHtml(d.period)} (${d.lateAlerts.length} รายการ)</strong>
          <select class="form-select inline-alert-filter" style="width:auto; padding:3px 8px; font-size:11.5px;">
            <option value="all">ทุกประเภท</option>
            <option value="no_scan">🚫 ยังไม่สแกนเลย</option>
            <option value="late">⏰ เข้าสาย</option>
            <option value="early_out">🏃 ออกก่อนเวลา</option>
            <option value="missed_slot">❌ เลยช่วงเวลา</option>
            <option value="leave">🏖️ ลางาน</option>
          </select>
        </div>
        <div class="inline-alert-rows"></div>
      `;
      renderInlineAlerts('all');
      const sel = el.adminDailyAlertBox.querySelector('.inline-alert-filter');
      if (sel) sel.addEventListener('change', () => renderInlineAlerts(sel.value));
    } else {
      el.adminDailyAlertBox.classList.add('hidden');
    }

    el.adminDailyList.innerHTML = (d.employees || [])
      .map((emp) => {
        const avatarSrc = emp.pictureUrl || createAvatarSvg((emp.name || 'U').charAt(0), '#059669');
        const bankHtml = emp.bankAccount
          ? `<div style="display:flex;justify-content:space-between;align-items:center;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:6px 9px;font-size:11.5px;color:#1e40af;">
               <span>🏦 ${escapeHtml(emp.bankName || 'บัญชี')}: <strong>${escapeHtml(emp.bankAccount)}</strong></span>
               <button type="button" class="btn btn-outline btn-sm copy-bank-btn" data-acc="${escapeHtml(emp.bankAccount)}" style="padding:2px 8px;font-size:11px;">คัดลอก</button>
             </div>`
          : `<div style="background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;padding:5px 9px;font-size:11px;color:#64748b;">🏦 ยังไม่ระบุเลขบัญชีธนาคาร</div>`;

        const payTypeLabel = mode === 'half1' ? 'งวด 1' : (mode === 'half2' ? 'งวด 2' : 'ทั้งเดือน');
        const lateMins = Number(emp.lateMinutes || 0);
        const lateDed = Number(emp.lateDeduction || 0);
        const billMins = Number(emp.billableLateMinutes || 0);
        const isMonthly = emp.payType === 'monthly';
        const lateChipHtml = isMonthly
          ? (lateMins > 0
            ? `<span class="metric-chip" style="background:#fffbeb;color:#92400e;border:1px solid #fde68a;">⏰ สายรวม ${lateMins} นาที (เงินเดือน · ไม่หักสาย)</span>`
            : `<span class="metric-chip" style="background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;">✅ สายรวม 0 นาที</span>`)
          : (lateDed > 0
            ? `<span class="metric-chip" style="background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;">⏰ สายรวม ${lateMins} นาที · หักเต็ม ${billMins} นาที (-${formatMoney(lateDed)} ฿)</span>`
            : (lateMins > 0
              ? `<span class="metric-chip" style="background:#fffbeb;color:#92400e;border:1px solid #fde68a;">⏰ สายรวม ${lateMins} นาที (ผ่อนผัน ≤10 นาที · ไม่หัก)</span>`
              : `<span class="metric-chip" style="background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;">✅ สายรวม 0 นาที</span>`));
        const payoutNote = isMonthly
          ? (lateMins > 0 ? `สายรวม ${lateMins} นาที (เงินเดือน · ไม่หักสาย)` : '')
          : (lateDed > 0
            ? `หักมาสายรวม ${lateMins} นาที (เกิน 10 นาที/วีค · หักเต็ม ${billMins} นาที = -${formatMoney(lateDed)} ฿)`
            : (lateMins > 0 ? `สายรวม ${lateMins} นาที (อยู่ในเกณฑ์ผ่อนผัน ≤10 นาที)` : ''));
        return `
          <div class="daily-emp-card">
            <div class="daily-emp-top">
              <div class="daily-emp-identity">
                <img class="emp-avatar" src="${escapeHtml(avatarSrc)}" alt="" />
                <div>
                  <div class="log-main">${escapeHtml(emp.name)} <span style="font-weight:400;color:#64748b;">(${escapeHtml(emp.department)})</span></div>
                  <div class="log-sub">มาทำงาน ${emp.workDays} วัน · สาย ${emp.lateDays} ครั้ง (รวม ${lateMins} นาที) · OT ${emp.otHours} ชม.</div>
                </div>
              </div>
              <span class="metric-chip money">${formatMoney(emp.estimatedPay || 0)} ฿</span>
            </div>
            ${bankHtml}
            <div class="daily-emp-metrics">
              <span class="metric-chip">ฐาน: ${formatMoney(emp.baseEarned || 0)} ฿</span>
              <span class="metric-chip ot">ค่า OT: ${formatMoney(emp.otPay || 0)} ฿</span>
              <span class="metric-chip">พิเศษ: ${formatMoney(emp.extraEarned || 0)} ฿</span>
              ${lateChipHtml}
              ${mode !== 'day' ? `<button type="button" class="btn btn-primary btn-sm record-payout-btn" data-uid="${escapeHtml(emp.userId)}" data-period="${escapeHtml(d.period)}" data-type="${payTypeLabel}" data-base="${emp.baseEarned || 0}" data-ot="${emp.otPay || 0}" data-extra="${emp.extraEarned || 0}" data-net="${emp.estimatedPay || 0}" data-note="${escapeHtml(payoutNote)}">บันทึกจ่ายแล้ว</button>` : ''}
            </div>
          </div>
        `;
      })
      .join('');

    el.adminDailyList.querySelectorAll('.copy-bank-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(btn.dataset.acc); btn.textContent = 'คัดลอกแล้ว ✓'; setTimeout(() => { btn.textContent = 'คัดลอก'; }, 1500); }
        catch (_) { showAlert('เลขบัญชี', btn.dataset.acc, 'success'); }
      });
    });

    el.adminDailyList.querySelectorAll('.record-payout-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        const r = await apiCall({
          action: 'savePayout',
          userId: state.user.userId,
          targetUserId: btn.dataset.uid,
          period: btn.dataset.period,
          type: btn.dataset.type,
          baseEarned: btn.dataset.base,
          otPay: btn.dataset.ot,
          extraEarned: btn.dataset.extra,
          netPay: btn.dataset.net,
          note: btn.dataset.note || '',
          status: 'จ่ายแล้ว'
        });
        btn.disabled = false;
        showAlert(r.ok ? 'บันทึกการจ่ายเงินแล้ว' : 'ผิดพลาด', r.message || r.error, r.ok ? 'success' : 'danger');
      });
    });
  }

  async function loadPayoutsHistory() {
    el.payoutsList.innerHTML = '<div class="empty-state">กำลังโหลดประวัติการจ่ายเงิน...</div>';
    const res = await apiCall({
      action: 'getPayouts',
      userId: state.user.userId,
      date: el.payoutFilterDate.value,
      type: el.payoutFilterType.value,
      status: el.payoutFilterStatus.value
    });
    if (!res.ok) { el.payoutsList.innerHTML = `<div class="empty-state">${escapeHtml(res.error)}</div>`; return; }

    const items = res.items || [];
    if (!items.length) { el.payoutsList.innerHTML = '<div class="empty-state">ยังไม่มีประวัติการจ่ายเงินตามตัวกรอง</div>'; return; }

    el.payoutsList.innerHTML = items
      .map((p) => `
        <div class="approval-card">
          <div class="user-row-top">
            <div class="log-main">${escapeHtml(p.name)} · ${formatMoney(p.netPay)} ฿</div>
            <span class="status-pill approved">${escapeHtml(p.status)}</span>
          </div>
          <div class="approval-meta">
            งวด: ${escapeHtml(p.period)} (${escapeHtml(p.type)}) · ฐาน ${formatMoney(p.baseEarned)} + OT ${formatMoney(p.otPay)} + พิเศษ ${formatMoney(p.extraEarned)} ฿<br/>
            วันที่จ่าย: ${escapeHtml(p.paidDate)} · โดย Super: ${escapeHtml(p.superName)}
          </div>
        </div>
      `)
      .join('');
  }

  function exportAdminDailyCsv() {
    const d = state.adminDashboard;
    if (!d || !d.employees || !d.employees.length) { showAlert('ไม่มีข้อมูล', 'ไม่มีข้อมูลสำหรับส่งออก', 'danger'); return; }
    const headers = ['ช่วงเวลา', 'ชื่อ', 'แผนก', 'ธนาคาร', 'เลขบัญชี', 'วันทำงาน', 'สาย(ครั้ง)', 'OT(ชม.)', 'ฐานรายได้', 'ค่าOT', 'เงินพิเศษ', 'ยอดสุทธิ'];
    const rows = d.employees.map((e) => [d.period, e.name, e.department, e.bankName || '', e.bankAccount || '', e.workDays, e.lateDays, e.otHours, e.baseEarned || 0, e.otPay || 0, e.extraEarned || 0, e.estimatedPay || 0]);
    downloadCsv(`super_payroll_${d.mode}_${d.period}.csv`, headers, rows);
  }

  // ==========================================================================
  // Event Bindings
  // ==========================================================================
  function bindEvents() {
    el.demoRoleSelect.addEventListener('change', async (e) => { state.demoRole = e.target.value; await initDemoSession(); });
    el.demoGpsSelect.addEventListener('change', async (e) => { state.demoGpsMode = e.target.value; if (!el.mainApp.classList.contains('hidden')) await checkGpsStatus(); });

    el.registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = el.regName.value.trim();
      const bankName = el.regBank.value;
      const bankAccount = cleanBankAccount(el.regBankAccount.value);
      const bankErr = validateBankInput(bankName, bankAccount);
      if (bankErr) { showAlert('ข้อมูลบัญชีธนาคารไม่ถูกต้อง', bankErr, 'danger'); return; }

      el.regSubmitBtn.disabled = true;
      const res = await apiCall({ action: 'register', userId: state.lineProfile.userId, name, department: el.regDept.value.trim(), bankName, bankAccount, pictureUrl: state.lineProfile.pictureUrl });
      el.regSubmitBtn.disabled = false;
      if (!res.ok) { showAlert('ลงทะเบียนไม่สำเร็จ', res.error, 'danger'); return; }
      await loadUserAndAppState();
    });

    el.recheckStatusBtn.addEventListener('click', loadUserAndAppState);
    el.refreshGpsBtn.addEventListener('click', checkGpsStatus);
    if (el.requestGpsPermBtn) {
      el.requestGpsPermBtn.addEventListener('click', requestGpsPermission);
    }
    el.confirmCancelBtn.addEventListener('click', () => { state.pendingActionType = null; el.confirmModal.classList.add('hidden'); });
    el.confirmOkBtn.addEventListener('click', handleConfirmSubmit);
    el.alertCloseBtn.addEventListener('click', () => el.alertModal.classList.add('hidden'));

    // Bottom Navigation
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    el.goApprovalsBtn.addEventListener('click', () => {
      switchTab('tabManage');
      switchManagePanel('panelApprovals');
    });

    // Manage Hub Menu Buttons (HR 4 / Super 6)
    document.querySelectorAll('.manage-menu-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchManagePanel(btn.dataset.panel));
    });

    // Employees Subtabs
    const setEmpSub = (which) => {
      el.empTabScheduleBtn.classList.toggle('active', which === 'sched');
      el.empTabProfileBtn.classList.toggle('active', which === 'profile');
      el.empTabGpsBtn.classList.toggle('active', which === 'gps');
      el.empScheduleSection.classList.toggle('hidden', which !== 'sched');
      el.empProfileSection.classList.toggle('hidden', which !== 'profile');
      el.empGpsSection.classList.toggle('hidden', which !== 'gps');
    };
    el.empTabScheduleBtn.addEventListener('click', () => { setEmpSub('sched'); loadScheduleTable(); });
    el.empTabProfileBtn.addEventListener('click', () => { setEmpSub('profile'); loadUsersList(); });
    el.empTabGpsBtn.addEventListener('click', () => { setEmpSub('gps'); loadLocationsPanel(); });

    el.loadScheduleBtn.addEventListener('click', loadScheduleTable);
    el.schedUserSelect.addEventListener('change', loadScheduleTable);

    // ซิงค์แถบเลื่อนซ้าย-ขวาแบบลอยกับตารางเวลา
    let syncingScroll = false;
    el.schedTopScroll.addEventListener('scroll', () => {
      if (syncingScroll) return;
      syncingScroll = true;
      el.scheduleTableWrap.scrollLeft = el.schedTopScroll.scrollLeft;
      syncingScroll = false;
    });
    el.scheduleTableWrap.addEventListener('scroll', () => {
      if (syncingScroll) return;
      syncingScroll = true;
      el.schedTopScroll.scrollLeft = el.scheduleTableWrap.scrollLeft;
      syncingScroll = false;
    });
    el.schedScrollLeftBtn.addEventListener('click', () => {
      el.scheduleTableWrap.scrollBy({ left: -160, behavior: 'smooth' });
    });
    el.schedScrollRightBtn.addEventListener('click', () => {
      el.scheduleTableWrap.scrollBy({ left: 160, behavior: 'smooth' });
    });
    el.saveScheduleBtn.addEventListener('click', async () => {
      el.saveScheduleBtn.disabled = true;
      const r = await apiCall({
        action: 'saveSchedule',
        userId: state.user.userId,
        targetUserId: el.schedUserSelect.value,
        date: el.editSchedDate.value,
        r1In: el.editR1In.value, r1Out: el.editR1Out.value,
        r2In: el.editR2In.value, r2Out: el.editR2Out.value
      });
      el.saveScheduleBtn.disabled = false;
      showAlert(r.ok ? 'บันทึกตารางงานสำเร็จ' : 'ผิดพลาด', r.message || r.error, r.ok ? 'success' : 'danger');
      if (r.ok) loadScheduleTable();
    });

    el.reloadUsersBtn.addEventListener('click', loadUsersList);

    // Multi-Location GPS Settings (Super)
    if (el.resetLocFormBtn) {
      el.resetLocFormBtn.addEventListener('click', () => resetLocationForm());
    }
    el.useCurrentGpsBtn.addEventListener('click', async () => {
      try {
        const c = await getCurrentCoordinates();
        el.setLat.value = c.latitude.toFixed(6);
        el.setLng.value = c.longitude.toFixed(6);
      } catch (err) { showAlert('ดึงพิกัดไม่สำเร็จ', err.message, 'danger'); }
    });
    el.settingsForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      el.saveSettingsBtn.disabled = true;
      const r = await apiCall({
        action: 'saveLocation',
        userId: state.user.userId,
        locId: el.setLocId ? el.setLocId.value.trim() : '',
        name: el.setLocationName.value.trim(),
        latitude: Number(el.setLat.value),
        longitude: Number(el.setLng.value),
        radiusMeters: Number(el.setRadius.value),
        status: el.setLocStatus ? el.setLocStatus.value : 'active'
      });
      el.saveSettingsBtn.disabled = false;
      showAlert(r.ok ? 'บันทึกจุดเช็กอินสำเร็จ' : 'ผิดพลาด', r.message || r.error, r.ok ? 'success' : 'danger');
      if (r.ok && r.locations) {
        state.locations = r.locations;
        renderLocationsList();
        resetLocationForm();
      }
    });

    // History Filters
    el.applyFilterBtn.addEventListener('click', loadReports);
    el.exportCsvBtn.addEventListener('click', exportLogsToCsv);

    // Retro Attendance Form
    el.retroUserSelect.addEventListener('change', loadRetroSlotOptions);
    el.retroDateInput.addEventListener('change', loadRetroSlotOptions);
    el.retroCancelBtn.addEventListener('click', () => { el.retroNoteInput.value = ''; setTime24Value(el.retroTimeInput, '08:00'); });
    el.retroStatusFilter.addEventListener('change', loadRetroRequests);
    el.retroForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      el.retroSaveBtn.disabled = true;
      const r = await apiCall({
        action: 'saveRetroRequest',
        userId: state.user.userId,
        targetUserId: el.retroUserSelect.value,
        date: el.retroDateInput.value,
        timeVal: el.retroTimeInput.value,
        slotType: el.retroSlotSelect.value,
        note: el.retroNoteInput.value.trim()
      });
      el.retroSaveBtn.disabled = false;
      showAlert(r.ok ? 'บันทึกสำเร็จ' : 'ผิดพลาด', r.message || r.error, r.ok ? 'success' : 'danger');
      if (r.ok) { el.retroNoteInput.value = ''; loadRetroRequests(); }
    });

    // Leave Request Modal (ลางานวันนี้ / ลาล่วงหน้า)
    if (el.openLeaveTodayBtn) el.openLeaveTodayBtn.addEventListener('click', () => openLeaveModal('today'));
    if (el.openLeaveAdvanceBtn) el.openLeaveAdvanceBtn.addEventListener('click', () => openLeaveModal('advance'));
    if (el.leaveCancelBtn) el.leaveCancelBtn.addEventListener('click', () => el.leaveModal.classList.add('hidden'));
    if (el.leaveTypeSelect) {
      el.leaveTypeSelect.addEventListener('change', updateLeavePreviewImage);
    }
    if (el.leaveDurationSelect) {
      el.leaveDurationSelect.addEventListener('change', () => {
        el.leaveCustomTimeWrap.classList.toggle('hidden', el.leaveDurationSelect.value !== 'ระบุเวลาเอง');
      });
    }
    if (el.leaveStartDate && el.leaveEndDate) {
      el.leaveStartDate.addEventListener('change', () => {
        if (el.leaveEndDate.value < el.leaveStartDate.value) el.leaveEndDate.value = el.leaveStartDate.value;
      });
    }
    if (el.leaveForm) {
      el.leaveForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const chosenType = el.leaveTypeSelect.value;
        const durationVal = el.leaveDurationSelect.value;
        const startDateVal = el.leaveStartDate.value;
        const endDateVal = el.leaveEndDate.value;
        const startTimeVal = el.leaveStartTime ? el.leaveStartTime.value : '';
        const endTimeVal = el.leaveEndTime ? el.leaveEndTime.value : '';
        const reasonVal = el.leaveReasonInput.value.trim();
        el.leaveSubmitBtn.disabled = true;
        const r = await apiCall({
          action: 'requestLeave',
          userId: state.user.userId,
          leaveType: chosenType,
          durationType: durationVal,
          startDate: startDateVal,
          endDate: endDateVal,
          startTime: startTimeVal,
          endTime: endTimeVal,
          reason: reasonVal
        });
        el.leaveSubmitBtn.disabled = false;
        if (r.ok) {
          el.leaveModal.classList.add('hidden');
          if (r.todayPlan) { state.todayPlan = r.todayPlan; renderSequentialButtons(); }
          if (r.myLeaves) { state.myLeaves = r.myLeaves; renderMyLeaves(); }
          const dateRangeTxt = (endDateVal && endDateVal !== startDateVal) ? `${startDateVal} ถึง ${endDateVal}` : startDateVal;
          const durTxt = (durationVal === 'ระบุเวลาเอง' && startTimeVal && endTimeVal)
            ? `ระบุเวลา (${startTimeVal}–${endTimeVal} น.)`
            : durationVal;
          await sendLiffTextMessage(
            `🏖️ ส่งคำขอ${chosenType}สำเร็จ\nชื่อ: ${state.user.name}\nรหัส: ${r.leaveId || '-'}\nวันที่: ${dateRangeTxt}\nช่วงเวลา: ${durTxt}\nเหตุผล: ${reasonVal || '-'}\nสถานะ: รออนุมัติ`
          );
          const lvImg = getLeaveImageUrl(chosenType);
          const extraNote = chosenType === 'ลาป่วย'
            ? '\nพักผ่อนเยอะๆ หายไวๆ นะครับ 🤒'
            : (chosenType === 'ลาพักร้อน' ? '\nเที่ยวและพักผ่อนให้เต็มที่นะครับ 🏖️' : '');
          showAlert(`ส่งคำขอ${chosenType}สำเร็จ`, `${r.message || 'บันทึกคำขอลางานเรียบร้อยแล้ว'}${extraNote}`, 'success', lvImg);
        } else {
          showAlert('ไม่สำเร็จ', r.message || r.error, 'danger');
        }
      });
    }

    // Employee Self-Request OT Form (User -> HR -> Super)
    if (el.toggleUserOtFormBtn && el.userOtForm) {
      el.toggleUserOtFormBtn.addEventListener('click', () => {
        el.userOtForm.classList.toggle('hidden');
      });
      el.userOtCancelBtn.addEventListener('click', () => {
        el.userOtForm.classList.add('hidden');
        el.userOtNote.value = '';
      });
      el.userOtForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const otDate = el.userOtDate.value;
        const otStart = el.userOtStart.value;
        const otEnd = el.userOtEnd.value;
        const otNote = el.userOtNote.value.trim();
        el.userOtSubmitBtn.disabled = true;
        const r = await apiCall({
          action: 'requestOtByUser',
          userId: state.user.userId,
          date: otDate,
          startTime: otStart,
          endTime: otEnd,
          note: otNote
        });
        el.userOtSubmitBtn.disabled = false;
        if (r.ok) {
          el.userOtNote.value = '';
          el.userOtForm.classList.add('hidden');
          if (r.todayPlan) { state.todayPlan = r.todayPlan; renderSequentialButtons(); }
          if (r.myOtRequests) { state.myOtRequests = r.myOtRequests; renderMyOtRequests(); }
          await sendLiffTextMessage(
            `🕒 ส่งคำขอเปิด OT สำเร็จ\nชื่อ: ${state.user.name}\nรหัส: ${r.otId || '-'}\nวันที่: ${otDate}\nเวลา: ${otStart} – ${otEnd} น.\nเหตุผล/งาน: ${otNote || '-'}\nสถานะ: รอ HR ตรวจสอบ`
          );
        }
        showAlert(r.ok ? 'ส่งคำขอ OT สำเร็จ' : 'ไม่สามารถส่งคำขอได้', r.message || r.error, r.ok ? 'success' : 'danger');
      });
    }

    // OT Form (เปิด OT / เปิด OT ย้อนหลัง — รองรับเพิ่มหลายคนพร้อมกัน กดบันทึกรอบเดียว)
    const setOtMode = (m) => {
      state.otMode = m;
      el.otModeNormalBtn.classList.toggle('active', m === 'ปกติ');
      el.otModeRetroBtn.classList.toggle('active', m === 'ย้อนหลัง');
      resetOtRows();
      loadOtRequests();
    };
    el.otModeNormalBtn.addEventListener('click', () => setOtMode('ปกติ'));
    el.otModeRetroBtn.addEventListener('click', () => setOtMode('ย้อนหลัง'));
    el.otStatusFilter.addEventListener('change', loadOtRequests);
    el.addOtRowBtn.addEventListener('click', () => addOtRow());
    el.otCancelBtn.addEventListener('click', () => resetOtRows());

    el.otForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const rowNodes = Array.from(el.otRowsContainer.querySelectorAll('.ot-row-item'));
      if (!rowNodes.length) return;

      const items = rowNodes.map((node) => ({
        targetUserId: node.querySelector('.ot-row-user').value,
        date: node.querySelector('.ot-row-date').value,
        startTime: node.querySelector('.ot-row-start').value,
        endTime: node.querySelector('.ot-row-end').value,
        note: node.querySelector('.ot-row-note').value.trim()
      }));

      el.otSaveBtn.disabled = true;
      let r;
      if (el.otEditId.value) {
        const single = items[0];
        r = await apiCall({
          action: 'saveOtRequest',
          userId: state.user.userId,
          otId: el.otEditId.value,
          category: state.otMode,
          targetUserId: single.targetUserId,
          date: single.date,
          startTime: single.startTime,
          endTime: single.endTime,
          note: single.note
        });
      } else {
        r = await apiCall({
          action: 'saveOtRequestsBatch',
          userId: state.user.userId,
          category: state.otMode,
          items: JSON.stringify(items)
        });
      }
      el.otSaveBtn.disabled = false;
      showAlert(r.ok ? 'บันทึกสำเร็จ' : 'เวลาทับซ้อน / ผิดพลาด', r.message || r.error, r.ok ? 'success' : 'danger');
      if (r.ok) {
        resetOtRows();
        loadOtRequests();
      }
    });

    // Approvals
    el.reloadApprovalsBtn.addEventListener('click', loadPendingApprovals);

    // Personal Dashboard Modes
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

    // Super Payroll Subtabs & Modes
    el.paySubCalcBtn.addEventListener('click', () => {
      el.paySubCalcBtn.classList.add('active'); el.paySubHistoryBtn.classList.remove('active');
      el.payrollCalcSection.classList.remove('hidden'); el.payrollHistorySection.classList.add('hidden');
      loadAdminDailySummary();
    });
    el.paySubHistoryBtn.addEventListener('click', () => {
      el.paySubHistoryBtn.classList.add('active'); el.paySubCalcBtn.classList.remove('active');
      el.payrollHistorySection.classList.remove('hidden'); el.payrollCalcSection.classList.add('hidden');
      loadPayoutsHistory();
    });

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
    el.loadPayoutsBtn.addEventListener('click', loadPayoutsHistory);

    // Daily Alerts Center (HR & Super)
    if (el.reloadAlertsBtn) el.reloadAlertsBtn.addEventListener('click', loadDailyAlerts);
    if (el.alertsDateInput) el.alertsDateInput.addEventListener('change', loadDailyAlerts);
    if (el.alertsFilterBar) {
      el.alertsFilterBar.querySelectorAll('.alert-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          state.alertFilter = chip.dataset.cat || 'all';
          renderDailyAlerts();
        });
      });
    }
  }

  // ==========================================================================
  // Navigation & API Layer (Form Parameters + Retry)
  // ==========================================================================
  function showView(name, loadingMsg) {
    el.loadingView.classList.toggle('hidden', name !== 'loading');
    el.registerView.classList.toggle('hidden', name !== 'register');
    el.pendingView.classList.toggle('hidden', name !== 'pending');
    el.mainApp.classList.toggle('hidden', name !== 'main');
    if (loadingMsg) el.loadingText.textContent = loadingMsg;
  }

  function switchTab(tabId) {
    [el.tabAttendance, el.tabMyDashboard, el.tabManage].forEach((t) => t.classList.toggle('hidden', t.id !== tabId));
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabId));
    if (tabId === 'tabMyDashboard') loadMyDashboard();
    if (tabId === 'tabManage') switchManagePanel('panelEmployees');
  }

  // ==========================================================================
  // HR & Super: หน้าแจ้งเตือนรายวันพร้อม Filter แยกประเภท
  // ==========================================================================
  const ALERT_CAT_LABELS = {
    no_scan: '🚫 ยังไม่สแกนเลย',
    late: '⏰ เข้าสาย',
    early_out: '🏃 ออกก่อนเวลา',
    missed_slot: '❌ เลยช่วงเวลา',
    leave: '🏖️ ลางาน',
    ot_mismatch: '⚠️ OT ผิดปกติ'
  };

  async function loadDailyAlerts() {
    if (!el.alertsCenterList) return;
    el.alertsCenterList.innerHTML = '<div class="empty-state">กำลังโหลดรายการแจ้งเตือน...</div>';
    const dateVal = (el.alertsDateInput && el.alertsDateInput.value) || getLocalDateIso(new Date());
    const res = await apiCall({ action: 'getDailyAlerts', userId: state.user.userId, date: dateVal });
    if (!res.ok) {
      el.alertsCenterList.innerHTML = `<div class="empty-state">${escapeHtml(res.error || 'โหลดแจ้งเตือนไม่สำเร็จ')}</div>`;
      return;
    }
    state.dailyAlerts = res.alerts || [];
    renderDailyAlerts();
  }

  function renderDailyAlerts() {
    if (!el.alertsCenterList) return;
    const all = state.dailyAlerts || [];
    const counts = { all: all.length, no_scan: 0, late: 0, early_out: 0, missed_slot: 0, leave: 0, ot_mismatch: 0 };
    all.forEach((a) => {
      const c = a.category || 'missed_slot';
      if (counts[c] !== undefined) counts[c]++;
    });

    if (el.alertsTotalPill) el.alertsTotalPill.textContent = `${all.length} รายการ`;
    if (el.alertsFilterBar) {
      el.alertsFilterBar.querySelectorAll('.alert-chip').forEach((chip) => {
        const cat = chip.dataset.cat;
        chip.classList.toggle('active', cat === state.alertFilter);
        const cntEl = chip.querySelector('.chip-cnt');
        if (cntEl) cntEl.textContent = counts[cat] || 0;
      });
    }

    const filtered = state.alertFilter === 'all'
      ? all
      : all.filter((a) => (a.category || 'missed_slot') === state.alertFilter);

    if (!filtered.length) {
      el.alertsCenterList.innerHTML = '<div class="empty-state">✅ ไม่มีรายการแจ้งเตือนในหมวดนี้</div>';
      return;
    }

    el.alertsCenterList.innerHTML = filtered
      .map((a) => {
        const cat = a.category || 'missed_slot';
        const badge = ALERT_CAT_LABELS[cat] || '🔔 แจ้งเตือน';
        return `
          <div class="alert-item-card cat-${escapeHtml(cat)}">
            <div class="user-row-top">
              <div class="log-main">${escapeHtml(a.name)} <span style="font-size:11px; color:#64748b;">(${escapeHtml(a.department || '-')})</span></div>
              <span class="status-pill ${cat === 'leave' ? 'approved' : 'pending'}" style="font-size:10.5px;">${escapeHtml(badge)}</span>
            </div>
            <div class="approval-meta">${escapeHtml(a.alertText)}</div>
          </div>
        `;
      })
      .join('');
  }

  function switchManagePanel(panelId) {
    [el.panelEmployees, el.panelHistory, el.panelRetro, el.panelOt, el.panelAlerts, el.panelApprovals, el.panelPayroll].forEach((p) => {
      if (p) p.classList.toggle('hidden', p.id !== panelId);
    });
    document.querySelectorAll('.manage-menu-btn').forEach((b) => b.classList.toggle('active', b.dataset.panel === panelId));

    if (panelId === 'panelEmployees') loadScheduleTable();
    if (panelId === 'panelHistory') loadReports();
    if (panelId === 'panelRetro') { loadRetroSlotOptions(); loadRetroRequests(); }
    if (panelId === 'panelOt') loadOtRequests();
    if (panelId === 'panelAlerts') loadDailyAlerts();
    if (panelId === 'panelApprovals') loadPendingApprovals();
    if (panelId === 'panelPayroll') loadAdminDailySummary();
  }

  function populateSettingsForm() {
    resetLocationForm();
  }

  function resetLocationForm(loc) {
    if (!el.setLocId) return;
    if (loc) {
      el.setLocId.value = loc.locId;
      el.locFormTitle.textContent = `✏️ แก้ไขจุดเช็กอิน (${loc.locId})`;
      el.setLocationName.value = loc.name || '';
      el.setLat.value = loc.latitude;
      el.setLng.value = loc.longitude;
      el.setRadius.value = loc.radiusMeters || 100;
      el.setLocStatus.value = loc.status || 'active';
      el.setLocStatus.disabled = loc.locId === 'LOC-001';
      el.saveSettingsBtn.textContent = 'บันทึกการแก้ไขจุดเช็กอิน';
    } else {
      el.setLocId.value = '';
      el.locFormTitle.textContent = '➕ เพิ่มจุดเช็กอินใหม่';
      el.setLocationName.value = '';
      el.setLat.value = '';
      el.setLng.value = '';
      el.setRadius.value = 100;
      el.setLocStatus.value = 'active';
      el.setLocStatus.disabled = false;
      el.saveSettingsBtn.textContent = 'เพิ่มจุดเช็กอินใหม่';
    }
  }

  async function loadLocationsPanel() {
    if (el.locationsList) el.locationsList.innerHTML = '<div class="empty-state">กำลังโหลดจุดเช็กอิน...</div>';
    const r = await apiCall({ action: 'getLocations', userId: state.user.userId });
    if (r.ok && r.locations) state.locations = r.locations;
    renderLocationsList();
    resetLocationForm();
  }

  function renderLocationsList() {
    if (!el.locationsList) return;
    const list = state.locations || [];
    if (!list.length) {
      el.locationsList.innerHTML = '<div class="empty-state">ยังไม่มีจุดเช็กอิน</div>';
      return;
    }
    el.locationsList.innerHTML = list
      .map((loc) => `
        <div class="approval-card">
          <div class="user-row-top">
            <div class="log-main">📍 ${escapeHtml(loc.name)} <span style="font-size:11px; color:#64748b;">(${escapeHtml(loc.locId)}${loc.locId === 'LOC-001' ? ' · หลัก' : ''})</span></div>
            <span class="status-pill ${loc.status === 'inactive' ? 'disabled' : 'approved'}">${loc.status === 'inactive' ? 'ปิดชั่วคราว' : 'เปิดใช้งาน'}</span>
          </div>
          <div class="approval-meta">
            พิกัด: ${escapeHtml(String(loc.latitude))}, ${escapeHtml(String(loc.longitude))} · รัศมี ${escapeHtml(String(loc.radiusMeters))} เมตร
          </div>
          <button type="button" class="btn btn-outline btn-sm edit-loc-btn" data-loc='${escapeHtml(JSON.stringify(loc))}'>✏️ แก้ไขจุดนี้</button>
        </div>
      `)
      .join('');

    el.locationsList.querySelectorAll('.edit-loc-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const loc = JSON.parse(btn.dataset.loc);
        resetLocationForm(loc);
        el.settingsForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
  }

  async function apiCall(payload) {
    if (state.isDemo) return mockApiCall(payload);

    const formParams = new URLSearchParams();
    Object.keys(payload || {}).forEach((k) => {
      if (payload[k] !== undefined && payload[k] !== null) formParams.append(k, String(payload[k]));
    });

    const maxAttempts = payload && payload.action === 'checkin' ? 4 : 2;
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
          const jitterMs = 900 + attempt * 550 + Math.floor(Math.random() * 750);
          await new Promise((r) => setTimeout(r, jitterMs));
          continue;
        }
        return data;
      } catch (err) {
        lastError = err;
        if (attempt < maxAttempts) {
          const jitterMs = 800 + attempt * 500 + Math.floor(Math.random() * 600);
          await new Promise((r) => setTimeout(r, jitterMs));
        }
      }
    }
    return { ok: false, error: 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ: ' + (lastError ? lastError.message : 'กรุณาลองใหม่') };
  }

  // ==========================================================================
  // Demo Mode Mock Backend (v2)
  // ==========================================================================
  const DEMO_KEY = 'puka_v2_demo_db_3';
  function getDemoDb() {
    try { const raw = localStorage.getItem(DEMO_KEY); if (raw) return JSON.parse(raw); } catch (_) {}
    const today = getLocalDateIso(new Date());
    const init = {
      settings: Object.assign({}, state.settings),
      users: [
        { userId: 'U_DEMO_USER', name: 'นิว', role: 'User', status: 'approved', department: 'ฝ่ายผลิต', pictureUrl: createAvatarSvg('น', '#059669'), createdAt: today + ' 07:30:00', ...DEFAULT_SHIFT, payType: 'daily', basePay: 400, extraPay: 500, otRate: 75, bankName: 'ธนาคารกสิกรไทย (KBank)', bankAccount: '0123456789' },
        { userId: 'U_DEMO_HR', name: 'นนท์', role: 'HR', status: 'approved', department: 'ฝ่ายบุคคล', pictureUrl: createAvatarSvg('น', '#2563eb'), createdAt: today + ' 07:30:00', ...DEFAULT_SHIFT, payType: 'monthly', basePay: 18000, extraPay: 1500, otRate: 112.5, bankName: '', bankAccount: '' },
        { userId: 'U_DEMO_SUPER', name: 'พร้อม', role: 'Super', status: 'approved', department: 'ผู้บริหาร', pictureUrl: createAvatarSvg('พ', '#7c3aed'), createdAt: today + ' 07:30:00', ...DEFAULT_SHIFT, payType: 'monthly', basePay: 25000, extraPay: 2000, otRate: 150, bankName: '', bankAccount: '' },
        { userId: 'U_DEMO_PENDING', name: 'บอย', role: 'User', status: 'pending', department: 'คลังสินค้า', pictureUrl: createAvatarSvg('บ', '#d97706'), createdAt: today + ' 07:45:00', ...DEFAULT_SHIFT, payType: 'daily', basePay: 400, extraPay: 0, otRate: 75, bankName: '', bankAccount: '' }
      ],
      schedules: {},
      otRequests: [
        { otId: 'OT1001', category: 'ปกติ', userId: 'U_DEMO_USER', name: 'นิว', date: today, otSlot: 'OT-1', startTime: '17:00', endTime: '19:00', note: 'อยู่ช่วยแผนกรีดแพ็ค', status: 'รออนุมัติ', hrName: 'นนท์', superName: '', createdAt: today + ' 08:00:00', approvedAt: '' }
      ],
      retroRequests: [],
      logs: [],
      payouts: []
    };
    localStorage.setItem(DEMO_KEY, JSON.stringify(init));
    return init;
  }
  function saveDemoDb(db) { localStorage.setItem(DEMO_KEY, JSON.stringify(db)); }

  function buildDemoTodayPlan(db, user, dateIso) {
    const sc = db.schedules[dateIso + '_' + user.userId] || { r1In: '08:00', r1Out: '12:00', r2In: '13:00', r2Out: '17:00' };
    const ots = db.otRequests.filter((o) => o.userId === user.userId && o.date === dateIso && o.status !== 'ไม่อนุมัติ');
    const raw = [
      { key: 'เข้า รอบ-1', label: 'เข้า รอบ-1', scheduledTime: sc.r1In, orderMin: timeToMinutes(sc.r1In) * 10 + 3, isOt: false },
      { key: 'ออก รอบ-1', label: 'ออก รอบ-1', scheduledTime: sc.r1Out, orderMin: timeToMinutes(sc.r1Out) * 10 + 1, isOt: false },
      { key: 'เข้า รอบ-2', label: 'เข้า รอบ-2', scheduledTime: sc.r2In, orderMin: timeToMinutes(sc.r2In) * 10 + 3, isOt: false },
      { key: 'ออก รอบ-2', label: 'ออก รอบ-2', scheduledTime: sc.r2Out, orderMin: timeToMinutes(sc.r2Out) * 10 + 1, isOt: false }
    ];
    ots.forEach((ot) => {
      const otApproved = ot.status === 'อนุมัติแล้ว';
      raw.push({ key: 'เข้า ' + ot.otSlot, label: 'เข้า ' + ot.otSlot, scheduledTime: ot.startTime, orderMin: timeToMinutes(ot.startTime) * 10 + 4, isOt: true, otApproved, otNote: ot.note });
      raw.push({ key: 'ออก ' + ot.otSlot, label: 'ออก ' + ot.otSlot, scheduledTime: ot.endTime, orderMin: timeToMinutes(ot.endTime) * 10 + 2, isOt: true, otApproved, otNote: ot.note });
    });
    raw.sort((a, b) => a.orderMin - b.orderMin);
    const logs = db.logs.filter((l) => l.userId === user.userId && l.timestamp.startsWith(dateIso));
    const now = new Date();
    const nowMin = dateIso === getLocalDateIso(now) ? (now.getHours() * 60 + now.getMinutes()) : null;
    let activeFound = false;
    return raw.map((s, idx) => {
      const found = logs.find((l) => l.type === s.key);
      if (found) return { ...s, state: 'done', scannedTime: found.timestamp.split(' ')[1].slice(0, 5), timeStatus: found.timeStatus };
      if (s.isOt && !s.otApproved) return { ...s, state: 'pending_approval', scannedTime: '', timeStatus: 'รอ Super อนุมัติ' };
      if (nowMin !== null) {
        const sMin = timeToMinutes(s.scheduledTime);
        let nextLaterMin = null;
        for (let j = idx + 1; j < raw.length; j++) {
          const c = raw[j];
          if (c.isOt && !c.otApproved) continue;
          const cMin = timeToMinutes(c.scheduledTime);
          if (cMin > sMin) { nextLaterMin = cMin; break; }
        }
        if (nextLaterMin !== null && nowMin >= nextLaterMin) {
          return { ...s, state: 'missed', scannedTime: '', timeStatus: 'ขาดงาน' };
        }
      }
      if (!activeFound) { activeFound = true; return { ...s, state: 'active', scannedTime: '' }; }
      return { ...s, state: 'locked', scannedTime: '' };
    });
  }

  function mockApiCall(p) {
    const db = getDemoDb();
    const today = getLocalDateIso(new Date());
    const me = db.users.find((u) => u.userId === p.userId);

    switch (p.action) {
      case 'init': {
        if (!me) return { ok: true, registered: false, user: null, settings: db.settings, todayLogs: [], todayPlan: [], myOtRequests: [] };
        const todayLogs = db.logs.filter((l) => l.userId === me.userId && l.timestamp.startsWith(today));
        const pendingCount = db.users.filter((u) => u.status === 'pending').length + db.otRequests.filter((o) => o.status === 'รออนุมัติ').length + db.retroRequests.filter((r) => r.status === 'รออนุมัติ').length;
        const hrPendingOtCount = db.otRequests.filter((o) => o.status === 'รอ HR ตรวจสอบ').length;
        const myOtRequests = db.otRequests.filter((o) => o.userId === me.userId);
        return { ok: true, registered: true, user: me, settings: db.settings, todayLogs, todayPlan: buildDemoTodayPlan(db, me, today), myOtRequests, pendingCount, hrPendingOtCount };
      }
      case 'checkin': {
        const plan = buildDemoTodayPlan(db, me, today);
        const active = plan.find((s) => s.state === 'active');
        if (!active || active.key !== p.type) return { ok: false, error: 'กรุณาสแกนตามลำดับ' };
        const nowD = new Date();
        const nowMin = nowD.getHours() * 60 + nowD.getMinutes();
        const isInNormal = !active.isOt && String(p.type || '').startsWith('เข้า');
        const lateMin = isInNormal ? Math.max(0, nowMin - timeToMinutes(active.scheduledTime)) : 0;
        const tStatus = lateMin > 0 ? `สาย ${lateMin} นาที` : 'ตรงเวลา';
        const rec = { timestamp: formatDateTimeFull(nowD), name: me.name, type: p.type, userId: me.userId, roleLabel: getRoleLabel(me.role), distance: 35, areaStatus: 'อยู่ในพื้นที่', timeStatus: tStatus, otHours: 0, lateMinutes: lateMin };
        db.logs.unshift(rec);
        saveDemoDb(db);
        return { ok: true, record: rec, todayLogs: db.logs.filter((l) => l.userId === me.userId && l.timestamp.startsWith(today)), todayPlan: buildDemoTodayPlan(db, me, today) };
      }
      case 'getUsers': return { ok: true, users: db.users };
      case 'getLocations': {
        if (!db.locations) db.locations = [{ locId: 'LOC-001', name: db.settings.locationName, latitude: db.settings.latitude, longitude: db.settings.longitude, radiusMeters: db.settings.radiusMeters, status: 'active' }];
        return { ok: true, locations: db.locations };
      }
      case 'saveLocation': {
        if (!db.locations) db.locations = [{ locId: 'LOC-001', name: db.settings.locationName, latitude: db.settings.latitude, longitude: db.settings.longitude, radiusMeters: db.settings.radiusMeters, status: 'active' }];
        if (p.locId) {
          const found = db.locations.find((l) => l.locId === p.locId);
          if (found) Object.assign(found, { name: p.name, latitude: Number(p.latitude), longitude: Number(p.longitude), radiusMeters: Number(p.radiusMeters), status: p.status || 'active' });
        } else {
          db.locations.push({ locId: 'LOC-' + String(db.locations.length + 1).padStart(3, '0'), name: p.name, latitude: Number(p.latitude), longitude: Number(p.longitude), radiusMeters: Number(p.radiusMeters), status: p.status || 'active' });
        }
        saveDemoDb(db);
        return { ok: true, message: 'บันทึกจุดเช็กอินเรียบร้อยแล้ว', locations: db.locations };
      }
      case 'getLogs': return { ok: true, logs: db.logs };
      case 'getSchedules': {
        const t = db.users.find((u) => u.userId === p.targetUserId) || db.users[0];
        const sc = db.schedules[today + '_' + t.userId] || { r1In: '08:00', r1Out: '12:00', r2In: '13:00', r2Out: '17:00' };
        return { ok: true, canEdit: me.role === 'Super', users: db.users, targetUser: t, rows: [{ date: today, plan: { ...sc, ot1In: '', ot1Out: '', ot1Note: '', ot2In: '', ot2Out: '', ot2Note: '' }, actual: {} }] };
      }
      case 'saveSchedule': {
        db.schedules[p.date + '_' + p.targetUserId] = { r1In: p.r1In, r1Out: p.r1Out, r2In: p.r2In, r2Out: p.r2Out };
        saveDemoDb(db);
        return { ok: true, message: 'บันทึกตารางงานเรียบร้อยแล้ว' };
      }
      case 'getOtRequests': return { ok: true, items: db.otRequests.filter((o) => (!p.category || o.category === p.category) && (!p.status || o.status === p.status)) };
      case 'getMyOtRequests': return { ok: true, items: db.otRequests.filter((o) => o.userId === me.userId) };
      case 'requestOtByUser': {
        const rec = { otId: 'OT' + Date.now().toString().slice(-6), category: 'ปกติ', userId: me.userId, name: me.name, date: p.date, otSlot: 'OT-1', startTime: p.startTime, endTime: p.endTime, note: p.note, status: 'รอ HR ตรวจสอบ', hrName: 'พนักงานขอเอง', superName: '' };
        db.otRequests.unshift(rec);
        saveDemoDb(db);
        return { ok: true, message: 'ส่งคำขอทำ OT ไปยัง HR เรียบร้อยแล้ว', todayPlan: buildDemoTodayPlan(db, me, today), myOtRequests: db.otRequests.filter((o) => o.userId === me.userId) };
      }
      case 'forwardOtToSuper': {
        const o = db.otRequests.find((x) => x.otId === p.otId);
        if (o && o.status === 'รอ HR ตรวจสอบ') {
          o.status = p.decision === 'reject' ? 'ไม่อนุมัติ' : 'รออนุมัติ';
          o.hrName = me.name + ' (ส่งต่อจากพนักงาน)';
          saveDemoDb(db);
        }
        return { ok: true, message: p.decision === 'reject' ? 'ปฏิเสธคำขอ OT แล้ว' : 'ส่งต่อคำขอ OT ให้ Super อนุมัติแล้ว' };
      }
      case 'forwardOtToSuperBatch': {
        const ids = JSON.parse(p.otIds || '[]');
        let c = 0;
        db.otRequests.forEach((o) => {
          if (ids.includes(o.otId) && o.status === 'รอ HR ตรวจสอบ') {
            o.status = p.decision === 'reject' ? 'ไม่อนุมัติ' : 'รออนุมัติ';
            o.hrName = me.name + ' (ส่งต่อจากพนักงาน)';
            c++;
          }
        });
        saveDemoDb(db);
        return { ok: true, count: c, message: p.decision === 'reject' ? `ปฏิเสธคำขอ OT ทั้งหมด ${c} รายการแล้ว` : `ส่งต่อคำขอ OT ทั้งหมด ${c} รายการให้ Super อนุมัติแล้ว` };
      }
      case 'saveOtRequest': {
        const t = db.users.find((u) => u.userId === p.targetUserId);
        const rec = { otId: 'OT' + Date.now().toString().slice(-6), category: p.category, userId: t.userId, name: t.name, date: p.date, otSlot: 'OT-1', startTime: p.startTime, endTime: p.endTime, note: p.note, status: me.role === 'Super' ? 'อนุมัติแล้ว' : 'รออนุมัติ', hrName: me.name, superName: me.role === 'Super' ? me.name : '' };
        db.otRequests.unshift(rec);
        saveDemoDb(db);
        return { ok: true, message: 'บันทึกคำขอ OT เรียบร้อยแล้ว' };
      }
      case 'saveOtRequestsBatch': {
        const list = JSON.parse(p.items || '[]');
        list.forEach((it, idx) => {
          const t = db.users.find((u) => u.userId === it.targetUserId);
          if (!t) return;
          db.otRequests.unshift({
            otId: 'OT' + (Date.now() + idx).toString().slice(-6),
            category: p.category, userId: t.userId, name: t.name, date: it.date,
            otSlot: 'OT-' + (idx + 1), startTime: it.startTime, endTime: it.endTime, note: it.note,
            status: me.role === 'Super' ? 'อนุมัติแล้ว' : 'รออนุมัติ',
            hrName: me.name, superName: me.role === 'Super' ? me.name : ''
          });
        });
        saveDemoDb(db);
        return { ok: true, message: `บันทึกคำขอเปิด OT ทั้งหมด ${list.length} รายการเรียบร้อยแล้ว` };
      }
      case 'decideOtRequest': {
        const o = db.otRequests.find((x) => x.otId === p.otId);
        if (o) { o.status = p.decision === 'reject' ? 'ไม่อนุมัติ' : 'อนุมัติแล้ว'; o.superName = me.name; if (p.signatureData) o.signatureData = p.signatureData; saveDemoDb(db); }
        return { ok: true, message: 'อัปเดตสถานะแล้ว' };
      }
      case 'decideOtRequestsBatch': {
        const ids = JSON.parse(p.otIds || '[]');
        let c = 0;
        db.otRequests.forEach((o) => {
          if (ids.includes(o.otId)) { o.status = p.decision === 'reject' ? 'ไม่อนุมัติ' : 'อนุมัติแล้ว'; o.superName = me.name; if (p.signatureData) o.signatureData = p.signatureData; c++; }
        });
        saveDemoDb(db);
        return { ok: true, message: `${p.decision === 'reject' ? 'ไม่อนุมัติ' : 'อนุมัติแล้ว'} คำขอ OT ทั้งหมด ${c} รายการ` };
      }
      case 'getRetroOptions': {
        const ots = db.otRequests.filter((o) => o.userId === p.targetUserId && o.date === p.date && o.status === 'อนุมัติแล้ว');
        const options = [{ value: 'เข้า รอบ-1', label: 'เข้า รอบ-1 (08:00 น.)' }, { value: 'ออก รอบ-1', label: 'ออก รอบ-1 (12:00 น.)' }, { value: 'เข้า รอบ-2', label: 'เข้า รอบ-2 (13:00 น.)' }, { value: 'ออก รอบ-2', label: 'ออก รอบ-2 (17:00 น.)' }];
        ots.forEach((o) => { options.push({ value: 'เข้า ' + o.otSlot, label: 'เข้า ' + o.otSlot + ' (' + o.startTime + ' น.)' }); options.push({ value: 'ออก ' + o.otSlot, label: 'ออก ' + o.otSlot + ' (' + o.endTime + ' น.)' }); });
        return { ok: true, options, hasApprovedOt: ots.length > 0 };
      }
      case 'getRetroRequests': return { ok: true, items: db.retroRequests };
      case 'saveRetroRequest': {
        const t = db.users.find((u) => u.userId === p.targetUserId);
        db.retroRequests.unshift({ reqId: 'RT' + Date.now().toString().slice(-6), userId: t.userId, name: t.name, date: p.date, slotType: p.slotType, timeVal: p.timeVal, note: p.note, status: me.role === 'Super' ? 'อนุมัติแล้ว' : 'รออนุมัติ', hrName: me.name, superName: me.role === 'Super' ? me.name : '' });
        saveDemoDb(db);
        return { ok: true, message: 'บันทึกคำขอย้อนหลังเรียบร้อยแล้ว' };
      }
      case 'decideRetroRequest': {
        const r = db.retroRequests.find((x) => x.reqId === p.reqId);
        if (r) { r.status = p.decision === 'reject' ? 'ไม่อนุมัติ' : 'อนุมัติแล้ว'; r.superName = me.name; saveDemoDb(db); }
        return { ok: true, message: 'อัปเดตสถานะแล้ว' };
      }
      case 'requestLeave': {
        if (!db.leaves) db.leaves = [];
        const lv = { leaveId: 'LV' + Date.now().toString().slice(-6), userId: me.userId, name: me.name, leaveType: p.leaveType, durationType: p.durationType, startDate: p.startDate, endDate: p.endDate, startTime: p.startTime, endTime: p.endTime, reason: p.reason, status: 'รออนุมัติ' };
        db.leaves.unshift(lv);
        saveDemoDb(db);
        return { ok: true, message: 'บันทึกคำขอลางานเรียบร้อยแล้ว', todayPlan: buildDemoTodayPlan(db, me, today), myLeaves: db.leaves.filter((x) => x.userId === me.userId) };
      }
      case 'decideLeaveRequest': {
        const lv = (db.leaves || []).find((x) => x.leaveId === p.leaveId);
        if (lv) { lv.status = p.decision === 'reject' ? 'ไม่อนุมัติ' : 'อนุมัติแล้ว'; lv.superName = me.name; if (p.signatureData) lv.signatureData = p.signatureData; saveDemoDb(db); }
        return { ok: true, message: 'อัปเดตสถานะลางานแล้ว' };
      }
      case 'getPendingApprovals': return { ok: true, pendingUsers: db.users.filter((u) => u.status === 'pending'), pendingOts: db.otRequests.filter((o) => o.status === 'รออนุมัติ'), pendingRetros: db.retroRequests.filter((r) => r.status === 'รออนุมัติ'), pendingLeaves: (db.leaves || []).filter((l) => l.status === 'รออนุมัติ') };
      case 'getPayouts': return { ok: true, items: db.payouts };
      case 'savePayout': { db.payouts.unshift({ payId: 'PAY' + Date.now().toString().slice(-5), ...p, name: (db.users.find((u) => u.userId === p.targetUserId) || {}).name || '-', paidDate: formatDateTimeFull(new Date()), superName: me.name }); saveDemoDb(db); return { ok: true, message: 'บันทึกการจ่ายเงินแล้ว' }; }
      case 'getDailyAlerts': return { ok: true, date: p.date || today, alerts: [{ category: 'late', userId: 'U_DEMO_USER', name: 'นิว', department: 'ฝ่ายผลิต', alertText: 'เข้า 08:15 น. (สาย 15 นาที)' }, { category: 'no_scan', userId: 'U_DEMO_HR', name: 'นนท์', department: 'บุคคล (HR)', alertText: 'ยังไม่สแกนเลย (เลย 08:00 น. มาแล้ว 2 ชม.)' }] };
      case 'getDashboard': return { ok: true, dashboard: { scope: p.scope, mode: p.mode, period: p.date || p.month || today, totals: { totalWorkDays: 0, totalLateDays: 0, totalOtHours: 0, totalOtPay: 0, totalEstimatedPay: 0 }, lateAlerts: [], employees: db.users.filter((u) => u.status === 'approved').map((u) => ({ ...u, workDays: 0, lateDays: 0, lateMinutes: 0, otHours: 0, otPay: 0, baseEarned: 0, extraEarned: 0, estimatedPay: 0, days: [] })) } };
      default: return { ok: true };
    }
  }

  // ==========================================================================
  // Utilities & LINE Chat Confirmation (Free via liff.sendMessages)
  // ==========================================================================
  async function sendLiffTextMessage(text) {
    if (state.isDemo || typeof liff === 'undefined' || !liff.isInClient()) return { sent: false };
    const ctx = liff.getContext ? liff.getContext() : null;
    if (ctx && ctx.type && !['utou', 'group', 'room'].includes(ctx.type)) return { sent: false };
    try {
      await liff.sendMessages([{ type: 'text', text: String(text || '') }]);
      return { sent: true };
    } catch (_) { return { sent: false }; }
  }

  async function sendLiffAttendanceMessage(record) {
    return sendLiffTextMessage(
      `✅ บันทึก${record.type}สำเร็จ\nชื่อ: ${record.name}\nเวลา: ${record.timestamp}\nสถานะ: ${record.timeStatus || '-'}`
    );
  }

  function showAlert(title, message, type, imageUrl) {
    el.alertTitle.textContent = title;
    el.alertMessage.textContent = message;
    if (el.alertImage) {
      if (imageUrl) {
        el.alertImage.src = imageUrl;
        el.alertImage.classList.remove('hidden');
        el.alertIcon.classList.add('hidden');
      } else {
        el.alertImage.src = '';
        el.alertImage.classList.add('hidden');
        el.alertIcon.classList.remove('hidden');
      }
    }
    el.alertIcon.className = 'modal-icon ' + (type === 'danger' ? 'danger' : 'success') + (imageUrl ? ' hidden' : '');
    el.alertIcon.textContent = type === 'danger' ? '🚫' : '✅';
    el.alertModal.classList.remove('hidden');
  }

  function startClock() {
    let lastMinuteKey = '';
    const tick = () => {
      const now = new Date();
      el.liveClock.textContent = formatTimeHHMMSS(now);
      el.liveDate.textContent = formatThaiDate(now);
      el.headerDateShort.textContent = formatShortDate(now);
      const minKey = `${now.getHours()}:${now.getMinutes()}`;
      if (minKey !== lastMinuteKey) {
        lastMinuteKey = minKey;
        if (state.todayPlan && state.todayPlan.length) renderSequentialButtons();
      }
    };
    tick();
    setInterval(tick, 1000);
  }

  function createAvatarSvg(label, bg) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="${bg}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="44" font-weight="bold">${label}</text></svg>`;
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }

  function buildBankOptionsHtml(selected) {
    const opts = ['<option value="">— ไม่ระบุ —</option>'];
    BANK_OPTIONS.forEach((b) => opts.push(`<option value="${escapeHtml(b)}" ${b === selected ? 'selected' : ''}>${escapeHtml(b)}</option>`));
    if (selected && BANK_OPTIONS.indexOf(selected) === -1) opts.push(`<option value="${escapeHtml(selected)}" selected>${escapeHtml(selected)}</option>`);
    return opts.join('');
  }

  function cleanBankAccount(val) { return String(val || '').replace(/[^0-9]/g, ''); }
  function validateBankInput(bankName, rawAccount) {
    const acc = cleanBankAccount(rawAccount);
    if (!bankName && !acc) return '';
    if (bankName && !acc) return 'กรุณากรอกเลขบัญชี หรือเลือก "ไม่ระบุ" ธนาคาร';
    if (!bankName && acc) return 'กรุณาเลือกธนาคารของเลขบัญชีนี้';
    if (acc.length < 10 || acc.length > 15) return 'เลขบัญชี/พร้อมเพย์ต้องมี 10–15 หลัก';
    return '';
  }

  function getRoleLabel(role) { return role === 'Super' ? 'Super' : (role === 'HR' ? 'HR' : 'พนักงานทั่วไป'); }
  function getRoleClass(role) { return role === 'Super' ? 'role-admin' : (role === 'HR' ? 'role-hr' : 'role-user'); }
  function statusToPillClass(st) { return st === 'อนุมัติแล้ว' ? 'approved' : (st === 'ไม่อนุมัติ' ? 'disabled' : (st === 'รอ HR ตรวจสอบ' ? 'hr-review' : 'pending')); }
  function formatShiftSummary(u) { return `${u.shiftStart || '08:00'}-${u.breakStart || '12:00'}, ${u.breakEnd || '13:00'}-${u.shiftEnd || '17:00'}`; }
  function formatPeriodLabel(mode, period) {
    if (mode === 'half1') return `งวด 1 (1–15) เดือน ${period}`;
    if (mode === 'half2') return `งวด 2 (16–สิ้นเดือน) เดือน ${period}`;
    if (mode === 'month') return `ทั้งเดือน ${period}`;
    return `วันที่ ${period}`;
  }
  function formatMoney(n) { return Number(n || 0).toLocaleString('th-TH', { maximumFractionDigits: 2 }); }
  function formatDurationThai(m) { const h = Math.floor(m / 60), rm = m % 60; return h > 0 && rm > 0 ? `${h} ชม. ${rm} นาที` : (h > 0 ? `${h} ชม.` : `${rm} นาที`); }
  function renderTimeStatusTag(t) { if (!t) return ''; const cls = t.startsWith('OT') ? 'ot' : ((t.startsWith('สาย') || t.startsWith('ออกก่อน')) ? 'late' : 'ok'); return `<span class="time-status-tag ${cls}">${escapeHtml(t)}</span>`; }
  function calculateDistanceMeters(lat1, lon1, lat2, lon2) { const R = 6371000, r = (d) => d * Math.PI / 180; const dLat = r(lat2 - lat1), dLon = r(lon2 - lon1); const a = Math.sin(dLat / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(dLon / 2) ** 2; return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)); }
  function timeToMinutes(hhmm) { const p = String(hhmm || '08:00').split(':'); return Number(p[0]) * 60 + Number(p[1] || 0); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function getLocalDateIso(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
  function formatTimeHHMM(d) { return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; }
  function formatTimeHHMMSS(d) { return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`; }
  function formatDateTimeFull(d) { return `${getLocalDateIso(d)} ${formatTimeHHMMSS(d)}`; }
  function formatThaiDate(d) { try { return d.toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); } catch (_) { return getLocalDateIso(d); } }
  function formatShortDate(d) { try { return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }); } catch (_) { return getLocalDateIso(d); } }
  function escapeHtml(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function downloadCsv(filename, headers, rows) {
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
  }

  bootstrap();
})();
