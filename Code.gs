/**
 * ============================================================================
 * SISTEM UJIAN ONLINE SUMATIF (ANTI-CURANG + NOTIFIKASI WAKTU LENGKAP)
 * ============================================================================
 */

function include(filename, params) {
  if (params && typeof params === 'object') {
    const template = HtmlService.createTemplateFromFile(filename);
    Object.keys(params).forEach(key => {
      template[key] = params[key];
    });
    return template.evaluate().getContent();
  }
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function doGet(e) {
  const page = (e && e.parameter && e.parameter.page) ? String(e.parameter.page).trim().toLowerCase() : '';
  const adminRoutes = {
    'admin': { template: 'AdminMonitoring', title: 'Monitoring Ujian - Admin CAT', activePage: 'admin-monitoring' },
    'admin-monitoring': { template: 'AdminMonitoring', title: 'Monitoring Ujian - Admin CAT', activePage: 'admin-monitoring' },
    'admin-soal': { template: 'AdminSoal', title: 'Kelola Soal - Admin CAT', activePage: 'admin-soal' },
    'admin-murid': { template: 'AdminMurid', title: 'Data Murid - Admin CAT', activePage: 'admin-murid' },
    'admin-cetak': { template: 'AdminCetak', title: 'Cetak Hasil - Admin CAT', activePage: 'admin-cetak' }
  };

  if (adminRoutes[page]) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureAdminSheet_(ss);
    const route = adminRoutes[page];
    const template = HtmlService.createTemplateFromFile(route.template);
    template.appUrl = ScriptApp.getService().getUrl();
    template.activePage = route.activePage;
    return template
      .evaluate()
      .setTitle(route.title)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  const template = HtmlService.createTemplateFromFile('Index');
  template.appUrl = ScriptApp.getService().getUrl();
  return template
    .evaluate()
    .setTitle('Ujian Online Sumatif')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// Helper: Format Tanggal ke YYYY-MM-DD
function formatDateToYMD(dateObj) {
  if (!dateObj) return '';
  const d = new Date(dateObj);
  if (isNaN(d.getTime())) return String(dateObj).trim();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Helper: Format Jam ke HH:mm
function formatTimeToHM(timeObj) {
  if (!timeObj) return '';
  if (timeObj instanceof Date) {
    const hours = String(timeObj.getHours()).padStart(2, '0');
    const minutes = String(timeObj.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  }
  const str = String(timeObj).trim();
  if (str.includes(':')) {
    const parts = str.split(':');
    return `${String(parts[0]).padStart(2, '0')}:${String(parts[1]).padStart(2, '0')}`;
  }
  return str;
}

// Helper: Validasi Akses Tanggal dan Jam Ujian
function checkExamAccessTime(tanggalStr, waktuMulaiStr, waktuSelesaiStr) {
  const now = new Date();
  const examDateStr = formatDateToYMD(tanggalStr);
  const startTime = formatTimeToHM(waktuMulaiStr);
  const endTime = formatTimeToHM(waktuSelesaiStr);
  
  const rangeInfo = `Tanggal: ${examDateStr || '-'} | Jam: ${startTime || '-'} s/d ${endTime || '-'} WIB/WITA`;

  // Validasi Tanggal
  if (tanggalStr) {
    const todayStr = formatDateToYMD(now);
    if (todayStr !== examDateStr) {
      return { 
        allowed: false, 
        message: `Ujian tidak dapat diakses hari ini!\n\nJadwal Ujian:\n${rangeInfo}` 
      };
    }
  }

  // Validasi Waktu Mulai & Selesai
  const currentHM = formatTimeToHM(now);

  if (startTime && currentHM < startTime) {
    return {
      allowed: false,
      message: `Ujian belum dibuka!\n\nJadwal Ujian:\n${rangeInfo}`
    };
  }

  if (endTime && currentHM > endTime) {
    return {
      allowed: false,
      message: `Waktu pengerjaan ujian telah berakhir!\n\nJadwal Ujian:\n${rangeInfo}`
    };
  }

  return { allowed: true };
}

// 1. Setup Database
function setupDatabaseSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  
  const sheets = [
    { name: 'Pengaturan', headers: ['Mapel', 'Password', 'Timer', 'Jumlah Soal', 'Sekolah', 'Logo', 'Tanggal Ujian', 'Waktu Mulai', 'Waktu Selesai'] },
    { name: 'Admin', headers: ['Role', 'Password Admin', 'Keterangan'] },
    { name: 'Data-Murid', headers: ['Nama Murid', 'Kelas'] },
    { name: 'Jawaban-Murid', headers: ['Timestamp', 'Nama Murid', 'Kelas', 'Skor Benar', 'Total Soal', 'Nilai Akhir', 'Status Kecurangan'] },
    { name: 'Soal1', headers: ['Soal', 'A', 'B', 'C', 'D', 'E', 'Jawaban'] },
    { name: 'Soal2', headers: ['Soal', 'A', 'B', 'C', 'D', 'E', 'Jawaban'] },
    { name: 'Soal3', headers: ['Soal', 'Jawaban'] }
  ];

  sheets.forEach(s => {
    let sheet = ss.getSheetByName(s.name);
    if (!sheet) {
      sheet = ss.insertSheet(s.name);
      sheet.appendRow(s.headers);
      sheet.getRange(1, 1, 1, s.headers.length).setFontWeight('bold');
      if (s.name === 'Admin') {
        sheet.getRange('B:B').setNumberFormat('@');
      }
    } else {
      if (s.name === 'Pengaturan') {
        if (sheet.getLastColumn() < 7) sheet.getRange(1, 7).setValue('Tanggal Ujian').setFontWeight('bold');
        if (sheet.getLastColumn() < 8) sheet.getRange(1, 8).setValue('Waktu Mulai').setFontWeight('bold');
        if (sheet.getLastColumn() < 9) sheet.getRange(1, 9).setValue('Waktu Selesai').setFontWeight('bold');
      }
    }
  });

  const pengSheet = ss.getSheetByName('Pengaturan');
  if (pengSheet.getLastRow() === 1) {
    const todayStr = formatDateToYMD(new Date());
    pengSheet.appendRow(['Matematika', '12345', '60', '10', 'SMA NEGERI 1 UNGGULAN', 'https://via.placeholder.com/80', todayStr, '07:30', '15:00']);
  }

  const adminSheet = ss.getSheetByName('Admin');
  if (adminSheet.getLastRow() === 1) {
    adminSheet.getRange('B:B').setNumberFormat('@');
    adminSheet.appendRow(['Admin Utama', 'admin123', 'Password login dashboard ?page=admin (terpisah dari password ujian murid)']);
  }
}

// 2. Mengambil Data Awal (Settings & Kelas)
function getInitialData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const pSheet = ss.getSheetByName('Pengaturan');
  const pData = pSheet.getRange(2, 1, 1, 9).getValues()[0] || [];
  
  const settings = {
    mapel: pData[0] || 'Ujian Online',
    password: String(pData[1] || ''),
    timer: Number(pData[2] || 60),
    jumlahSoal: Number(pData[3] || 10),
    sekolah: pData[4] || 'SEKOLAH KITA',
    logo: pData[5] || '',
    tanggalUjian: pData[6] ? formatDateToYMD(pData[6]) : '',
    waktuMulai: pData[7] ? formatTimeToHM(pData[7]) : '',
    waktuSelesai: pData[8] ? formatTimeToHM(pData[8]) : ''
  };

  const mSheet = ss.getSheetByName('Data-Murid');
  const mData = mSheet.getLastRow() > 1 ? mSheet.getRange(2, 1, mSheet.getLastRow() - 1, 2).getValues() : [];
  const listKelas = [...new Set(mData.map(r => r[1]))].filter(String).sort();

  return { settings, listKelas };
}

// Helper: Ambil Set murid yang sudah menyelesaikan ujian dari Jawaban-Murid
function getCompletedStudentKeys_(ss) {
  const jSheet = ss.getSheetByName('Jawaban-Murid');
  const completed = new Set();
  if (!jSheet || jSheet.getLastRow() <= 1) return completed;
  const rows = jSheet.getRange(2, 2, jSheet.getLastRow() - 1, 2).getValues();
  rows.forEach(r => {
    const name = String(r[0] || '').trim().toLowerCase();
    const cls = String(r[1] || '').trim().toLowerCase();
    if (name) completed.add(`${name}||${cls}`);
  });
  return completed;
}

function hasStudentCompletedExam_(ss, studentName, studentClass) {
  const name = String(studentName || '').trim().toLowerCase();
  const cls = String(studentClass || '').trim().toLowerCase();
  if (!name) return false;
  return getCompletedStudentKeys_(ss).has(`${name}||${cls}`);
}

// Fetch Nama Murid berdasarkan Kelas (mengecualikan yang sudah mengerjakan soal)
function getStudentsByClass(kelas) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const targetClass = String(kelas || '').trim();
  const mSheet = ss.getSheetByName('Data-Murid');
  const mData = mSheet && mSheet.getLastRow() > 1 ? mSheet.getRange(2, 1, mSheet.getLastRow() - 1, 2).getValues() : [];
  const completedKeys = getCompletedStudentKeys_(ss);

  return mData
    .filter(r => {
      const name = String(r[0] || '').trim();
      const cls = String(r[1] || '').trim();
      if (!name || cls !== targetClass) return false;
      return !completedKeys.has(`${name.toLowerCase()}||${cls.toLowerCase()}`);
    })
    .map(r => String(r[0]).trim())
    .sort();
}

function shuffleArray(array) {
  let arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function shuffleOptionsAndRemapAnswer(rawOptions, rawAnswer, isPGK) {
  const keys = ['A', 'B', 'C', 'D', 'E'];
  let originalPairs = [];
  
  keys.forEach(k => {
    if (rawOptions[k] !== undefined && String(rawOptions[k]).trim() !== '') {
      originalPairs.push({ originalKey: k, text: rawOptions[k] });
    }
  });

  let shuffledPairs = shuffleArray(originalPairs);
  let newOptions = {};
  let originalToNewKeyMap = {};

  shuffledPairs.forEach((item, index) => {
    let newKey = keys[index];
    newOptions[newKey] = item.text;
    originalToNewKeyMap[item.originalKey] = newKey;
  });

  let newAnswer = '';
  if (isPGK) {
    let origAnsArr = String(rawAnswer).split(',').map(s => s.trim().toUpperCase());
    let newAnsArr = origAnsArr.map(key => originalToNewKeyMap[key] || key);
    newAnswer = newAnsArr.sort().join(',');
  } else {
    let origAns = String(rawAnswer).trim().toUpperCase();
    newAnswer = originalToNewKeyMap[origAns] || origAns;
  }

  return { options: newOptions, answer: newAnswer };
}

// 3. Mengambil Soal Ujian dengan Proteksi Tanggal, Jam, dan Status Pengerjaan Murid
function getExamQuestions(studentName, studentClass) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const pData = ss.getSheetByName('Pengaturan').getRange(2, 1, 1, 9).getValues()[0];
  
  const targetTotal = Number(pData[3] || 10);
  const tanggal = pData[6];
  const waktuMulai = pData[7];
  const waktuSelesai = pData[8];

  // Check Akses Jam & Tanggal
  const accessCheck = checkExamAccessTime(tanggal, waktuMulai, waktuSelesai);
  if (!accessCheck.allowed) {
    throw new Error(accessCheck.message);
  }

  // Check apakah murid sudah pernah mengerjakan ujian
  if (studentName && hasStudentCompletedExam_(ss, studentName, studentClass)) {
    throw new Error('Maaf, Anda sudah menyelesaikan ujian ini dan tidak dapat mengerjakan ulang.');
  }

  let poolPG = [];
  let poolPGK = [];
  let poolBS = [];

  // Soal 1 (PG)
  const s1 = ss.getSheetByName('Soal1');
  if (s1 && s1.getLastRow() > 1) {
    const data = s1.getRange(2, 1, s1.getLastRow() - 1, 7).getValues();
    data.forEach(r => {
      if(r[0]) {
        let rawOpts = { A: r[1], B: r[2], C: r[3], D: r[4], E: r[5] };
        let processed = shuffleOptionsAndRemapAnswer(rawOpts, r[6], false);
        poolPG.push({ type: 'PG', question: String(r[0]), options: processed.options, answer: processed.answer });
      }
    });
  }

  // Soal 2 (PGK)
  const s2 = ss.getSheetByName('Soal2');
  if (s2 && s2.getLastRow() > 1) {
    const data = s2.getRange(2, 1, s2.getLastRow() - 1, 7).getValues();
    data.forEach(r => {
      if(r[0]) {
        let rawOpts = { A: r[1], B: r[2], C: r[3], D: r[4], E: r[5] };
        let processed = shuffleOptionsAndRemapAnswer(rawOpts, r[6], true);
        poolPGK.push({ type: 'PGK', question: String(r[0]), options: processed.options, answer: processed.answer });
      }
    });
  }

  // Soal 3 (BS)
  const s3 = ss.getSheetByName('Soal3');
  if (s3 && s3.getLastRow() > 1) {
    const data = s3.getRange(2, 1, s3.getLastRow() - 1, 2).getValues();
    data.forEach(r => {
      if(r[0]) {
        poolBS.push({ type: 'BS', question: String(r[0]), options: { 'Benar': 'Benar', 'Salah': 'Salah' }, answer: String(r[1]).trim() });
      }
    });
  }

  poolPG = shuffleArray(poolPG);
  poolPGK = shuffleArray(poolPGK);
  poolBS = shuffleArray(poolBS);

  let selected = [];
  if (poolPG.length > 0) selected.push(poolPG.pop());
  if (poolPGK.length > 0) selected.push(poolPGK.pop());
  if (poolBS.length > 0) selected.push(poolBS.pop());

  let remainingPool = shuffleArray([...poolPG, ...poolPGK, ...poolBS]);
  while (selected.length < targetTotal && remainingPool.length > 0) {
    selected.push(remainingPool.pop());
  }

  return shuffleArray(selected);
}

// 4. Submit Jawaban
function submitAnswers(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const mainSheet = ss.getSheetByName('Jawaban-Murid');
    
    const { studentName, studentClass, userAnswers, questions, cheatStatus } = payload;
    if (hasStudentCompletedExam_(ss, studentName, studentClass)) {
      throw new Error('Jawaban gagal disimpan karena murid ini sudah tercatat menyelesaikan ujian.');
    }
    let correctCount = 0;
    const totalQuestions = questions.length;
    const detailRows = [];

    questions.forEach((q, index) => {
      const rawUserAns = userAnswers[index];
      let userAnsStr = rawUserAns ? (Array.isArray(rawUserAns) ? rawUserAns.sort().join(',') : String(rawUserAns).trim()) : '-';
      let isCorrect = false;

      if (q.type === 'PG' || q.type === 'BS') {
        if (String(userAnsStr).toUpperCase() === String(q.answer).toUpperCase()) isCorrect = true;
      } else if (q.type === 'PGK') {
        const userArr = String(userAnsStr).split(',').map(s => s.trim()).sort().join(',');
        const keyArr = String(q.answer).split(',').map(s => s.trim()).sort().join(',');
        if (userArr.toUpperCase() === keyArr.toUpperCase()) isCorrect = true;
      }

      if (isCorrect) correctCount++;

      let optA = q.options && q.options.A !== undefined ? q.options.A : '-';
      let optB = q.options && q.options.B !== undefined ? q.options.B : '-';
      let optC = q.options && q.options.C !== undefined ? q.options.C : '-';
      let optD = q.options && q.options.D !== undefined ? q.options.D : '-';
      let optE = q.options && q.options.E !== undefined ? q.options.E : '-';

      if (q.type === 'BS') { optA = 'Benar'; optB = 'Salah'; optC = '-'; optD = '-'; optE = '-'; }

      detailRows.push([index + 1, q.question, optA, optB, optC, optD, optE, userAnsStr, isCorrect ? 'BENAR' : 'SALAH']);
    });

    const finalScore = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
    const timestamp = new Date();

    mainSheet.appendRow([timestamp, studentName, studentClass, correctCount, totalQuestions, finalScore, cheatStatus]);

    let studentSheet = ss.getSheetByName(studentName) || ss.insertSheet(studentName);
    studentSheet.clearContents();

    const headers = ['No', 'Soal', 'A', 'B', 'C', 'D', 'E', 'Jawaban Murid', 'Keterangan Jawaban Murid (Benar/Salah)'];
    studentSheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    
    if (detailRows.length > 0) {
      studentSheet.getRange(2, 1, detailRows.length, headers.length).setValues(detailRows);
    }

    return { correctCount, totalQuestions, finalScore, cheatStatus };
  } finally {
    lock.releaseLock();
  }
}

/**
 * ============================================================================
 * MODUL DASHBOARD ADMIN (?page=admin)
 * ============================================================================
 */

function ensureAdminSheet_(ss) {
  let sheet = ss.getSheetByName('Admin');
  if (sheet && sheet.getLastRow() >= 2) {
    return sheet;
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    sheet = ss.getSheetByName('Admin');
    if (!sheet) {
      sheet = ss.insertSheet('Admin');
      sheet.appendRow(['Role', 'Password Admin', 'Keterangan']);
      sheet.getRange(1, 1, 1, 3).setFontWeight('bold');
    }
    if (sheet.getLastRow() < 2) {
      sheet.getRange('B:B').setNumberFormat('@');
      sheet.appendRow(['Admin Utama', 'admin123', 'Password login dashboard ?page=admin (terpisah dari password ujian murid)']);
    }
    return sheet;
  } finally {
    lock.releaseLock();
  }
}

function getAdminPasswordEntries_(ss) {
  const sheet = ensureAdminSheet_(ss);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
  return values
    .map((r, idx) => ({
      rowIndex: idx + 2,
      password: String(r[0] === undefined || r[0] === null ? '' : r[0]).trim()
    }))
    .filter(item => item.password !== '');
}

function verifyAdminPassword_(adminPass) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const entries = getAdminPasswordEntries_(ss);
  if (entries.length === 0) {
    throw new Error('Password Admin pada sheet "Admin" (kolom B) masih kosong. Silakan isi di Spreadsheet.');
  }
  const input = String(adminPass || '').trim();
  const match = entries.find(e => e.password === input);
  if (!match) {
    throw new Error('Password admin salah atau sesi tidak valid.');
  }
  return match;
}

function formatTimestamp_(val) {
  if (!val) return '-';
  if (val instanceof Date && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm:ss');
  }
  const d = new Date(val);
  if (!isNaN(d.getTime()) && typeof val !== 'number') {
    return Utilities.formatDate(d, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm:ss');
  }
  return String(val);
}

function validateStudentName_(name) {
  const clean = String(name || '').trim();
  if (!clean) throw new Error('Nama murid tidak boleh kosong.');
  if (clean.length > 90) throw new Error('Nama murid maksimal 90 karakter.');
  if (/[:\\/?*\[\]]/.test(clean)) {
    throw new Error('Nama murid tidak boleh mengandung karakter : \\ / ? * [ ]');
  }
  return clean;
}

function getQuestionSheetConfig_(type) {
  const t = String(type || '').trim().toUpperCase();
  if (t === 'PG') return { type: 'PG', sheetName: 'Soal1', label: 'Pilihan Ganda' };
  if (t === 'PGK') return { type: 'PGK', sheetName: 'Soal2', label: 'Pilihan Ganda Kompleks' };
  if (t === 'BS') return { type: 'BS', sheetName: 'Soal3', label: 'Benar / Salah' };
  throw new Error('Jenis soal tidak valid. Gunakan PG, PGK, atau BS.');
}

function normalizeAnswer_(type, rawAnswer) {
  const t = String(type || '').trim().toUpperCase();
  if (t === 'PG') {
    const ans = String(rawAnswer || '').trim().toUpperCase();
    if (!/^[A-E]$/.test(ans)) {
      throw new Error('Kunci jawaban Pilihan Ganda harus satu huruf (A-E).');
    }
    return ans;
  }
  if (t === 'PGK') {
    const parts = String(rawAnswer || '').split(',').map(s => s.trim().toUpperCase()).filter(s => /^[A-E]$/.test(s));
    const uniqueSorted = [...new Set(parts)].sort();
    if (uniqueSorted.length === 0) {
      throw new Error('Kunci jawaban Pilihan Ganda Kompleks minimal 1 huruf (A-E).');
    }
    return uniqueSorted.join(', ');
  }
  if (t === 'BS') {
    const ans = String(rawAnswer || '').trim().toUpperCase();
    if (ans !== 'BENAR' && ans !== 'SALAH') {
      throw new Error('Kunci jawaban Benar/Salah harus BENAR atau SALAH.');
    }
    return ans;
  }
  throw new Error('Jenis soal tidak dikenal.');
}

function readSettingsForAdmin_(ss) {
  const pSheet = ss.getSheetByName('Pengaturan');
  if (!pSheet || pSheet.getLastRow() < 2) {
    return {
      mapel: 'Ujian Online',
      timer: 60,
      jumlahSoal: 10,
      sekolah: 'SEKOLAH KITA',
      logo: '',
      tanggalUjian: '',
      waktuMulai: '',
      waktuSelesai: ''
    };
  }
  const pData = pSheet.getRange(2, 1, 1, 9).getValues()[0] || [];
  return {
    mapel: String(pData[0] || 'Ujian Online'),
    timer: Number(pData[2] || 60),
    jumlahSoal: Number(pData[3] || 10),
    sekolah: String(pData[4] || 'SEKOLAH KITA'),
    logo: String(pData[5] || ''),
    tanggalUjian: pData[6] ? formatDateToYMD(pData[6]) : '',
    waktuMulai: pData[7] ? formatTimeToHM(pData[7]) : '',
    waktuSelesai: pData[8] ? formatTimeToHM(pData[8]) : ''
  };
}

function adminLogin(adminPass) {
  verifyAdminPassword_(adminPass);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return {
    success: true,
    settings: readSettingsForAdmin_(ss),
    serverTime: formatTimestamp_(new Date())
  };
}

function adminChangePassword(adminPass, newPass) {
  const match = verifyAdminPassword_(adminPass);
  const np = String(newPass || '').trim();
  if (np.length < 4) {
    throw new Error('Password baru minimal 4 karakter.');
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ensureAdminSheet_(ss);
    sheet.getRange(match.rowIndex, 2).setNumberFormat('@').setValue(np);
    return { success: true, message: 'Password admin di sheet Admin berhasil diperbarui.' };
  } finally {
    lock.releaseLock();
  }
}

function adminGetDashboardData(adminPass) {
  verifyAdminPassword_(adminPass);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const settings = readSettingsForAdmin_(ss);

  const questions = { PG: [], PGK: [], BS: [] };

  const s1 = ss.getSheetByName('Soal1');
  if (s1 && s1.getLastRow() > 1) {
    const data1 = s1.getRange(2, 1, s1.getLastRow() - 1, 7).getValues();
    data1.forEach((r, idx) => {
      if (String(r[0] || '').trim() !== '') {
        questions.PG.push({
          rowIndex: idx + 2,
          type: 'PG',
          question: String(r[0] || ''),
          A: String(r[1] || ''),
          B: String(r[2] || ''),
          C: String(r[3] || ''),
          D: String(r[4] || ''),
          E: String(r[5] || ''),
          answer: String(r[6] || '').trim().toUpperCase()
        });
      }
    });
  }

  const s2 = ss.getSheetByName('Soal2');
  if (s2 && s2.getLastRow() > 1) {
    const data2 = s2.getRange(2, 1, s2.getLastRow() - 1, 7).getValues();
    data2.forEach((r, idx) => {
      if (String(r[0] || '').trim() !== '') {
        questions.PGK.push({
          rowIndex: idx + 2,
          type: 'PGK',
          question: String(r[0] || ''),
          A: String(r[1] || ''),
          B: String(r[2] || ''),
          C: String(r[3] || ''),
          D: String(r[4] || ''),
          E: String(r[5] || ''),
          answer: String(r[6] || '').trim().toUpperCase()
        });
      }
    });
  }

  const s3 = ss.getSheetByName('Soal3');
  if (s3 && s3.getLastRow() > 1) {
    const data3 = s3.getRange(2, 1, s3.getLastRow() - 1, 2).getValues();
    data3.forEach((r, idx) => {
      if (String(r[0] || '').trim() !== '') {
        questions.BS.push({
          rowIndex: idx + 2,
          type: 'BS',
          question: String(r[0] || ''),
          A: '',
          B: '',
          C: '',
          D: '',
          E: '',
          answer: String(r[1] || '').trim().toUpperCase()
        });
      }
    });
  }

  const students = [];
  const mSheet = ss.getSheetByName('Data-Murid');
  if (mSheet && mSheet.getLastRow() > 1) {
    const mData = mSheet.getRange(2, 1, mSheet.getLastRow() - 1, 2).getValues();
    mData.forEach((r, idx) => {
      const name = String(r[0] || '').trim();
      const kelas = String(r[1] || '').trim();
      if (name !== '' || kelas !== '') {
        students.push({
          rowIndex: idx + 2,
          name: name,
          kelas: kelas
        });
      }
    });
  }

  const sheetNames = new Set(ss.getSheets().map(s => s.getName()));
  const results = [];
  const jSheet = ss.getSheetByName('Jawaban-Murid');
  if (jSheet && jSheet.getLastRow() > 1) {
    const jData = jSheet.getRange(2, 1, jSheet.getLastRow() - 1, 7).getValues();
    jData.forEach((r, idx) => {
      const sName = String(r[1] || '').trim();
      if (sName !== '' || r[0]) {
        results.push({
          rowIndex: idx + 2,
          timestamp: formatTimestamp_(r[0]),
          studentName: sName,
          studentClass: String(r[2] || '').trim(),
          correctCount: Number(r[3] || 0),
          totalQuestions: Number(r[4] || 0),
          finalScore: Number(r[5] || 0),
          cheatStatus: String(r[6] || ''),
          hasDetailSheet: sheetNames.has(sName)
        });
      }
    });
  }

  return {
    settings: settings,
    questions: questions,
    students: students,
    results: results,
    serverTime: formatTimestamp_(new Date())
  };
}

function adminAddQuestion(adminPass, qData) {
  verifyAdminPassword_(adminPass);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const cfg = getQuestionSheetConfig_(qData && qData.type);
    const questionText = String((qData && qData.question) || '').trim();
    if (!questionText) throw new Error('Teks soal tidak boleh kosong.');

    const normalizedAns = normalizeAnswer_(cfg.type, qData && qData.answer);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(cfg.sheetName);
    if (!sheet) {
      setupDatabaseSheets();
      sheet = ss.getSheetByName(cfg.sheetName);
    }

    if (cfg.type === 'BS') {
      sheet.appendRow([questionText, normalizedAns]);
    } else {
      const optA = String((qData && qData.A) || '').trim();
      const optB = String((qData && qData.B) || '').trim();
      const optC = String((qData && qData.C) || '').trim();
      const optD = String((qData && qData.D) || '').trim();
      const optE = String((qData && qData.E) || '').trim();
      if (!optA || !optB) {
        throw new Error('Opsi A dan Opsi B wajib diisi.');
      }
      sheet.appendRow([questionText, optA, optB, optC, optD, optE, normalizedAns]);
    }

    return { success: true, message: `Soal ${cfg.label} berhasil ditambahkan.` };
  } finally {
    lock.releaseLock();
  }
}

function adminBulkAddQuestions(adminPass, type, questionsList, skipDuplicates) {
  verifyAdminPassword_(adminPass);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const cfg = getQuestionSheetConfig_(type);
    if (!Array.isArray(questionsList) || questionsList.length === 0) {
      throw new Error('Daftar soal yang akan diimpor kosong.');
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(cfg.sheetName);
    if (!sheet) {
      setupDatabaseSheets();
      sheet = ss.getSheetByName(cfg.sheetName);
    }

    const avoidDup = skipDuplicates !== false;
    const existingQuestions = new Set();
    if (avoidDup && sheet.getLastRow() > 1) {
      const existingRows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
      existingRows.forEach(r => {
        const q = String(r[0] || '').trim().toLowerCase();
        if (q) existingQuestions.add(q);
      });
    }

    const toAppend = [];
    const errors = [];
    let skippedCount = 0;

    questionsList.forEach((item, i) => {
      try {
        const questionText = String((item && item.question) || '').trim();
        if (!questionText) throw new Error('Teks soal kosong');

        const qKey = questionText.toLowerCase();
        if (avoidDup && existingQuestions.has(qKey)) {
          skippedCount++;
          return;
        }

        const normalizedAns = normalizeAnswer_(cfg.type, item && item.answer);

        if (cfg.type === 'BS') {
          toAppend.push([questionText, normalizedAns]);
        } else {
          const optA = String((item && item.A) || '').trim();
          const optB = String((item && item.B) || '').trim();
          const optC = String((item && item.C) || '').trim();
          const optD = String((item && item.D) || '').trim();
          const optE = String((item && item.E) || '').trim();
          if (!optA || !optB) {
            throw new Error('Opsi A dan Opsi B wajib diisi');
          }
          toAppend.push([questionText, optA, optB, optC, optD, optE, normalizedAns]);
        }

        if (avoidDup) existingQuestions.add(qKey);
      } catch (err) {
        skippedCount++;
        errors.push(`Baris ${i + 1}: ${err.message}`);
      }
    });

    if (toAppend.length > 0) {
      const startRow = sheet.getLastRow() + 1;
      sheet.getRange(startRow, 1, toAppend.length, toAppend[0].length).setValues(toAppend);
    }

    return {
      success: true,
      addedCount: toAppend.length,
      skippedCount: skippedCount,
      errors: errors
    };
  } finally {
    lock.releaseLock();
  }
}

function adminUpdateQuestion(adminPass, qData) {
  verifyAdminPassword_(adminPass);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const cfg = getQuestionSheetConfig_(qData && qData.type);
    const rowIndex = Number(qData && qData.rowIndex);
    const questionText = String((qData && qData.question) || '').trim();
    if (!questionText) throw new Error('Teks soal tidak boleh kosong.');

    const normalizedAns = normalizeAnswer_(cfg.type, qData && qData.answer);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(cfg.sheetName);
    if (!sheet || rowIndex < 2 || rowIndex > sheet.getLastRow()) {
      throw new Error('Baris soal tidak ditemukan.');
    }

    if (cfg.type === 'BS') {
      sheet.getRange(rowIndex, 1, 1, 2).setValues([[questionText, normalizedAns]]);
    } else {
      const optA = String((qData && qData.A) || '').trim();
      const optB = String((qData && qData.B) || '').trim();
      const optC = String((qData && qData.C) || '').trim();
      const optD = String((qData && qData.D) || '').trim();
      const optE = String((qData && qData.E) || '').trim();
      if (!optA || !optB) {
        throw new Error('Opsi A dan Opsi B wajib diisi.');
      }
      sheet.getRange(rowIndex, 1, 1, 7).setValues([[questionText, optA, optB, optC, optD, optE, normalizedAns]]);
    }

    return { success: true, message: `Soal ${cfg.label} baris ${rowIndex} berhasil diperbarui.` };
  } finally {
    lock.releaseLock();
  }
}

function adminDeleteQuestion(adminPass, type, rowIndex) {
  verifyAdminPassword_(adminPass);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const cfg = getQuestionSheetConfig_(type);
    const idx = Number(rowIndex);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(cfg.sheetName);
    if (!sheet || idx < 2 || idx > sheet.getLastRow()) {
      throw new Error('Baris soal tidak ditemukan.');
    }
    sheet.deleteRow(idx);
    return { success: true, message: `Soal ${cfg.label} berhasil dihapus.` };
  } finally {
    lock.releaseLock();
  }
}

function adminAddStudent(adminPass, studentData) {
  verifyAdminPassword_(adminPass);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const cleanName = validateStudentName_(studentData && studentData.name);
    const cleanClass = String((studentData && studentData.kelas) || '').trim();
    if (!cleanClass) throw new Error('Nama kelas tidak boleh kosong.');

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName('Data-Murid');
    if (!sheet) {
      setupDatabaseSheets();
      sheet = ss.getSheetByName('Data-Murid');
    }

    if (sheet.getLastRow() > 1) {
      const existing = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
      const isDuplicate = existing.some(r =>
        String(r[0] || '').trim().toLowerCase() === cleanName.toLowerCase() &&
        String(r[1] || '').trim().toLowerCase() === cleanClass.toLowerCase()
      );
      if (isDuplicate) {
        throw new Error(`Murid "${cleanName}" di kelas "${cleanClass}" sudah terdaftar.`);
      }
    }

    sheet.appendRow([cleanName, cleanClass]);
    return { success: true, message: `Murid "${cleanName}" berhasil ditambahkan.` };
  } finally {
    lock.releaseLock();
  }
}

function adminBulkAddStudents(adminPass, studentsList) {
  verifyAdminPassword_(adminPass);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    if (!Array.isArray(studentsList) || studentsList.length === 0) {
      throw new Error('Daftar murid kosong.');
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName('Data-Murid');
    if (!sheet) {
      setupDatabaseSheets();
      sheet = ss.getSheetByName('Data-Murid');
    }

    const existingKeys = new Set();
    if (sheet.getLastRow() > 1) {
      const existing = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
      existing.forEach(r => {
        const n = String(r[0] || '').trim().toLowerCase();
        const k = String(r[1] || '').trim().toLowerCase();
        if (n && k) existingKeys.add(`${n}||${k}`);
      });
    }

    const toAppend = [];
    const errors = [];
    let skippedCount = 0;

    studentsList.forEach((item, i) => {
      try {
        const cleanName = validateStudentName_(item && item.name);
        const cleanClass = String((item && item.kelas) || '').trim();
        if (!cleanClass) throw new Error('Kelas kosong');

        const key = `${cleanName.toLowerCase()}||${cleanClass.toLowerCase()}`;
        if (existingKeys.has(key)) {
          skippedCount++;
          return;
        }
        existingKeys.add(key);
        toAppend.push([cleanName, cleanClass]);
      } catch (err) {
        skippedCount++;
        errors.push(`Baris ${i + 1}: ${err.message}`);
      }
    });

    if (toAppend.length > 0) {
      const startRow = sheet.getLastRow() + 1;
      sheet.getRange(startRow, 1, toAppend.length, 2).setValues(toAppend);
    }

    return {
      success: true,
      addedCount: toAppend.length,
      skippedCount: skippedCount,
      errors: errors
    };
  } finally {
    lock.releaseLock();
  }
}

function adminUpdateStudent(adminPass, rowIndex, name, kelas) {
  verifyAdminPassword_(adminPass);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const idx = Number(rowIndex);
    const cleanName = validateStudentName_(name);
    const cleanClass = String(kelas || '').trim();
    if (!cleanClass) throw new Error('Nama kelas tidak boleh kosong.');

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Data-Murid');
    if (!sheet || idx < 2 || idx > sheet.getLastRow()) {
      throw new Error('Data murid tidak ditemukan.');
    }

    if (sheet.getLastRow() > 1) {
      const existing = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
      const isDuplicate = existing.some((r, i) =>
        (i + 2) !== idx &&
        String(r[0] || '').trim().toLowerCase() === cleanName.toLowerCase() &&
        String(r[1] || '').trim().toLowerCase() === cleanClass.toLowerCase()
      );
      if (isDuplicate) {
        throw new Error(`Murid "${cleanName}" di kelas "${cleanClass}" sudah ada.`);
      }
    }

    sheet.getRange(idx, 1, 1, 2).setValues([[cleanName, cleanClass]]);
    return { success: true, message: 'Data murid berhasil diperbarui.' };
  } finally {
    lock.releaseLock();
  }
}

function adminDeleteStudent(adminPass, rowIndex) {
  verifyAdminPassword_(adminPass);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const idx = Number(rowIndex);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Data-Murid');
    if (!sheet || idx < 2 || idx > sheet.getLastRow()) {
      throw new Error('Data murid tidak ditemukan.');
    }
    sheet.deleteRow(idx);
    return { success: true, message: 'Data murid berhasil dihapus.' };
  } finally {
    lock.releaseLock();
  }
}

function adminGetStudentAnswerDetail(adminPass, studentName) {
  verifyAdminPassword_(adminPass);
  const cleanName = String(studentName || '').trim();
  if (!cleanName) throw new Error('Nama murid tidak valid.');

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(cleanName);
  if (!sheet || sheet.getLastRow() <= 1) {
    return {
      found: false,
      studentName: cleanName,
      message: 'Lembar rincian jawaban untuk murid ini tidak ditemukan atau masih kosong.'
    };
  }

  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 9).getValues();
  const rows = data.map(r => ({
    no: String(r[0] || ''),
    question: String(r[1] || ''),
    A: String(r[2] || ''),
    B: String(r[3] || ''),
    C: String(r[4] || ''),
    D: String(r[5] || ''),
    E: String(r[6] || ''),
    userAnswer: String(r[7] || ''),
    status: String(r[8] || '')
  }));

  return {
    found: true,
    studentName: cleanName,
    rows: rows
  };
}

function adminDeleteResult(adminPass, rowIndex, studentName, deleteDetailSheet) {
  verifyAdminPassword_(adminPass);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const idx = Number(rowIndex);
    const cleanName = String(studentName || '').trim();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const jSheet = ss.getSheetByName('Jawaban-Murid');
    if (!jSheet || idx < 2 || idx > jSheet.getLastRow()) {
      throw new Error('Baris hasil ujian tidak ditemukan.');
    }

    const rowStudent = String(jSheet.getRange(idx, 2).getValue() || '').trim();
    if (cleanName && rowStudent !== cleanName) {
      throw new Error('Data hasil telah berubah. Silakan muat ulang dashboard.');
    }

    jSheet.deleteRow(idx);

    if (deleteDetailSheet === true && rowStudent) {
      const systemSheets = new Set(['Pengaturan', 'Data-Murid', 'Jawaban-Murid', 'Soal1', 'Soal2', 'Soal3', 'Link', 'Admin']);
      let stillHasResult = false;
      if (jSheet.getLastRow() > 1) {
        const remaining = jSheet.getRange(2, 2, jSheet.getLastRow() - 1, 1).getValues();
        stillHasResult = remaining.some(r => String(r[0] || '').trim() === rowStudent);
      }
      if (!stillHasResult && !systemSheets.has(rowStudent)) {
        const detailSheet = ss.getSheetByName(rowStudent);
        if (detailSheet) ss.deleteSheet(detailSheet);
      }
    }

    return { success: true, message: `Hasil ujian "${rowStudent}" berhasil dihapus.` };
  } finally {
    lock.releaseLock();
  }
}