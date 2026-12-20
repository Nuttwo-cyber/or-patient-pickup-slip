(() => {
  'use strict';

  const STORAGE_KEY = 'or_patient_pickup_slip_v1';

  const THAI_MONTHS_SHORT = [
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
  ];

  const THAI_MONTHS_LONG = [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
  ];

  const FIELD_OPTIONS = [
    { key: 'ignore', label: '— ไม่นำเข้า —' },
    { key: 'ward', label: 'ตึกผู้ป่วย' },
    { key: 'date', label: 'ว.ด.ป.' },
    { key: 'name', label: 'ชื่อผู้ป่วย' },
    { key: 'prefix', label: 'คำนำหน้า (รวมชื่อ)' },
    { key: 'lastName', label: 'นามสกุล (รวมชื่อ)' },
    { key: 'age', label: 'อายุ' },
    { key: 'operation', label: 'การผ่าตัด' },
    { key: 'doctor', label: 'โดยแพทย์' }
  ];

  // =========================================================
  // HELPERS
  // =========================================================
  function uid() {
    return 'p_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getLocalISODate(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatDateParts(day, month, yearCE, fmt) {
    const beYear = yearCE >= 2400 ? yearCE : yearCE + 543;
    const be2 = String(beYear).slice(-2);
    const dd = String(day).padStart(2, '0');
    const mm = String(month).padStart(2, '0');
    if (fmt === 'slash_th') return `${dd}/${mm}/${beYear}`;
    if (fmt === 'slash_th2') return `${dd}/${mm}/${be2}`;
    if (fmt === 'long_th') return `${day} ${THAI_MONTHS_LONG[month - 1]} ${beYear}`;
    return `${day} ${THAI_MONTHS_SHORT[month - 1]} ${beYear}`;
  }

  function formatISODateThai(isoStr, fmt) {
    if (!isoStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) return '';
    const [y, m, d] = isoStr.split('-').map((n) => parseInt(n, 10));
    if (!y || m < 1 || m > 12 || d < 1 || d > 31) return '';
    return formatDateParts(d, m, y, fmt);
  }

  function toValidatedISODate(yearVal, month, day) {
    let ceYear = yearVal;
    if (ceYear >= 2400) ceYear -= 543;
    if (ceYear < 1900 || ceYear > 2200 || month < 1 || month > 12 || day < 1 || day > 31) return '';
    const dt = new Date(Date.UTC(ceYear, month - 1, day));
    if (dt.getUTCFullYear() !== ceYear || dt.getUTCMonth() + 1 !== month || dt.getUTCDate() !== day) return '';
    return `${String(ceYear).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  function thaiDateToISO(str) {
    const s = String(str ?? '').trim();
    if (!s) return '';

    // ISO YYYY-MM-DD (CE or BE)
    const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
    if (iso) {
      return toValidatedISODate(parseInt(iso[1], 10), parseInt(iso[2], 10), parseInt(iso[3], 10));
    }

    // DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, DD/MM/YY (BE or CE)
    const dmy = s.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2}|\d{4})(?:\s+.*)?$/);
    if (dmy) {
      const d = parseInt(dmy[1], 10);
      const m = parseInt(dmy[2], 10);
      let y = parseInt(dmy[3], 10);
      if (y < 100) y = y >= 43 ? (2500 + y) : (2000 + y);
      return toValidatedISODate(y, m, d);
    }

    // Thai short/long month names e.g. "20 ธ.ค. 2569", "20 ธันวาคม 2569", "20 ธ.ค. 69"
    const thMatch = s.match(/^(\d{1,2})\s+([ก-๙.]+)\s+(\d{2}|\d{4})$/);
    if (thMatch) {
      const d = parseInt(thMatch[1], 10);
      const monTxt = thMatch[2].trim();
      let y = parseInt(thMatch[3], 10);
      if (y < 100) y = y >= 43 ? (2500 + y) : (2000 + y);
      let mIdx = THAI_MONTHS_SHORT.indexOf(monTxt);
      if (mIdx < 0) mIdx = THAI_MONTHS_LONG.indexOf(monTxt);
      if (mIdx >= 0) {
        return toValidatedISODate(y, mIdx + 1, d);
      }
    }

    return '';
  }

  function openNativeDatePicker(inputEl) {
    if (!inputEl) return;
    try {
      if (typeof inputEl.showPicker === 'function') {
        inputEl.showPicker();
        return;
      }
    } catch {
      // Fallback for browsers without showPicker or restricted gesture
    }
    inputEl.focus();
    inputEl.click();
  }

  function excelSerialToThaiDate(serial, fmt) {
    const num = Number(serial);
    if (!Number.isFinite(num) || num < 20000 || num > 90000) return String(serial ?? '');
    // Excel epoch: 1899-12-30 (accounting for Excel's 1900 leap year bug)
    const utcMs = Date.UTC(1899, 11, 30) + Math.floor(num) * 86400000;
    const d = new Date(utcMs);
    return formatDateParts(d.getUTCDate(), d.getUTCMonth() + 1, d.getUTCFullYear(), fmt);
  }

  function normalizeImportedDate(val, fmt) {
    const s = String(val ?? '').trim();
    if (!s) return '';
    // Excel numeric serial (e.g. 46376)
    if (/^\d{5}(\.\d+)?$/.test(s)) {
      const n = parseFloat(s);
      if (n >= 30000 && n <= 80000) return excelSerialToThaiDate(n, fmt);
    }
    // ISO YYYY-MM-DD
    const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
    if (iso) {
      const y = parseInt(iso[1], 10);
      const m = parseInt(iso[2], 10);
      const d = parseInt(iso[3], 10);
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        return formatDateParts(d, m, y, fmt);
      }
    }
    // DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY (2-digit or 4-digit year, CE or BE)
    const dmy = s.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2}|\d{4})(?:\s+.*)?$/);
    if (dmy) {
      const d = parseInt(dmy[1], 10);
      const m = parseInt(dmy[2], 10);
      let y = parseInt(dmy[3], 10);
      if (y < 100) {
        y = y >= 43 ? (2500 + y) : (2000 + y);
      }
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        return formatDateParts(d, m, y, fmt);
      }
    }
    // Thai month text e.g. "20 ธ.ค. 2569", "20 ธันวาคม 2569", "20 ธ.ค. 69"
    const thMatch = s.match(/^(\d{1,2})\s+([ก-๙.]+)\s+(\d{2}|\d{4})$/);
    if (thMatch) {
      const d = parseInt(thMatch[1], 10);
      const monTxt = thMatch[2].trim();
      let y = parseInt(thMatch[3], 10);
      if (y < 100) y = y >= 43 ? (2500 + y) : (2000 + y);
      let mIdx = THAI_MONTHS_SHORT.indexOf(monTxt);
      if (mIdx < 0) mIdx = THAI_MONTHS_LONG.indexOf(monTxt);
      if (mIdx >= 0 && d >= 1 && d <= 31) {
        return formatDateParts(d, mIdx + 1, y, fmt);
      }
    }
    return s;
  }

  // Simplify age to the largest non-zero unit only:
  // - >= 1 year -> "X ปี" (drop months & days)
  // - 0 years, >= 1 month -> "X เดือน" (drop days)
  // - 0 years, 0 months, >= 1 day -> "X วัน"
  function simplifyAge(ageStr, showUnit = true) {
    const clean = String(ageStr ?? '').trim();
    if (!clean) return '';

    // HOSxP shorthand Y-M-D (e.g. "1-3-12", "0-8-15", "0-0-14")
    const ymd = clean.match(/^(\d{1,3})\s*-\s*(\d{1,2})\s*-\s*(\d{1,2})$/);
    if (ymd) {
      const y = parseInt(ymd[1], 10);
      const m = parseInt(ymd[2], 10);
      const d = parseInt(ymd[3], 10);
      if (y > 0) return `${y} ปี`;
      if (m > 0) return `${m} เดือน`;
      if (d > 0) return `${d} วัน`;
      return '0 วัน';
    }

    // Explicit Thai / English units (e.g. "1 ปี 5 เดือน 10 วัน", "0ปี 8ด. 12ว.", "0Y 0M 14D")
    const yMatch = clean.match(/(\d+)\s*(?:ปี|ป\.|ป(?=\s|\d|$)|years?|yrs?|y\.?(?=\s|\d|$))/i);
    const mMatch = clean.match(/(\d+)\s*(?:เดือน|ด\.|ด(?=\s|\d|$)|months?|mos?|mths?|m\.?(?=\s|\d|$))/i);
    const dMatch = clean.match(/(\d+)\s*(?:วัน|ว\.|ว(?=\s|\d|$)|days?|d\.?(?=\s|\d|$))/i);

    if (yMatch || mMatch || dMatch) {
      const y = yMatch ? parseInt(yMatch[1], 10) : 0;
      const m = mMatch ? parseInt(mMatch[1], 10) : 0;
      const d = dMatch ? parseInt(dMatch[1], 10) : 0;
      if (y > 0) return `${y} ปี`;
      if (m > 0) return `${m} เดือน`;
      if (d > 0) return `${d} วัน`;
      if (dMatch) return '0 วัน';
      if (mMatch) return '0 เดือน';
      return '0 ปี';
    }

    // Plain numeric age (e.g. "58", "1")
    if (/^\d{1,3}$/.test(clean)) {
      return showUnit ? `${parseInt(clean, 10)} ปี` : clean;
    }

    return clean;
  }

  function formatAgeDisplay(ageStr, showUnit) {
    const clean = String(ageStr ?? '').trim();
    if (!clean) return '';
    if (!showUnit) return clean;
    return simplifyAge(clean, true);
  }

  // Extract ONLY the inpatient ward/building:
  // - Outpatients / OPD / ODS / clinic / ER / blank placeholders / pure department alone -> "" (blank)
  // - Inpatients WITH ward -> strip trailing/leading/delimited department names (even space-separated)
  //   and strip redundant leading "ตึก" directly attached to a Thai ward name (keep "ตึก 5 ชั้น 3", "ตึก 3/1")
  const EMPTY_WARD_RE = /^(?:[\-–—_.\/\\]+|ไม่มี|ไม่ระบุ|ไม่ทราบ|ว่าง|n\/?a|none|nil|null)$/i;
  const EXPLICIT_DEPT_RE = /(?:แผนก|กลุ่มงาน|คลินิก|สาขาวิชา|สาขา|หน่วยงาน|department|dept\.?|clinic|specialty|spclty)/i;
  const STRONG_INPATIENT_RE = /(?:ตึก|หอผู้ป่วย|หอฯ|อาคาร|ห้องพักผู้ป่วย|ห้องพิเศษ|ward\b|\b(?:n?icu|picu|ccu|sicu|micu|cicu|rcu|scu|lr)\b)/i;
  const OUTPATIENT_RE = /(?:ผู้ป่วยนอก|คนไข้นอก|ผป\.?\s*นอก|แผนกผู้ป่วยนอก|คลินิก|ห้องตรวจ|หน่วยตรวจ|ห้องฉุกเฉิน|กลับบ้าน|one\s*day\s*surgery|day\s*surgery|day\s*case|same\s*day|walk[\s\-]*in|\b(?:opd|ods|er)\b)/i;
  const OUTPATIENT_BUILDING_RE = /^(?:ตึก|อาคาร|หอฯ?)\s*(?:ผู้ป่วยนอก|คนไข้นอก|คลินิก|ห้องตรวจ|หน่วยตรวจ|ห้องฉุกเฉิน|\b(?:opd|ods|er)\b)/i;

  const DEPT_CORE_ALT = [
    'ศัลยกรรมกระดูกและข้อ',
    'ศัลยกรรมทางเดินปัสสาวะ',
    'ศัลยกรรมหัวใจและทรวงอก',
    'ศัลยกรรมหลอดเลือด',
    'ศัลยกรรมทั่วไป',
    'ศัลยกรรมประสาท',
    'ศัลยกรรมตกแต่ง',
    'ศัลยกรรมทรวงอก',
    'ศัลยกรรมกระดูก',
    'ศัลยกรรมอุบัติเหตุ',
    'ศัลยกรรมเด็ก',
    'ศัลยกรรม',
    'ศัลย์ทั่วไป',
    'ศัลย์ประสาท',
    'ศัลย์กระดูก',
    'ศัลย์',
    'อายุรกรรมทั่วไป',
    'อายุรกรรมหัวใจ',
    'อายุรกรรมประสาท',
    'อายุรกรรมโรคไต',
    'อายุรกรรม',
    'อายุรศาสตร์',
    'อายุร',
    'ออร์โธปิดิกส์',
    'ออร์โธปิติกส์',
    'ออร์โธ',
    'กระดูกและข้อ',
    'สูติ[\\-\\s\\/]*นรีเวชกรรม',
    'สูติ[\\-\\s\\/]*นรีเวช',
    'สูติศาสตร์[\\-\\s\\/]*นรีเวชวิทยา',
    'สูติกรรม',
    'สูติ',
    'นรีเวชกรรม',
    'นรีเวชวิทยา',
    'นรีเวช',
    'กุมารเวชกรรม',
    'กุมารเวชศาสตร์',
    'กุมารเวช',
    'ทารกแรกเกิด',
    'จักษุวิทยา',
    'จักษุ',
    'โสต[\\s,]*ศอ[\\s,]*นาสิก(?:วิทยา)?',
    'หู[\\s,]*คอ[\\s,]*จมูก',
    'ทันตกรรม',
    'วิสัญญีวิทยา',
    'วิสัญญี',
    'เวชศาสตร์ฟื้นฟู',
    'เวชศาสตร์ฉุกเฉิน',
    'อุบัติเหตุ(?:และ)?ฉุกเฉิน',
    'จิตเวชศาสตร์',
    'จิตเวช',
    'รังสีวิทยา',
    'ผิวหนัง',
    'ผู้ป่วยนอก',
    'ผู้ป่วยใน',
    'general\\s+surgery',
    'plastic\\s+surgery',
    'neuro\\s*surgery',
    'pediatric\\s+surgery',
    'orthop(?:a?e)dics?',
    'ob[\\-\\s\\/]*gyn(?:ecology)?',
    'obstetrics?',
    'gyn(?:a?e)cology',
    'ophthalmology',
    'otolaryngology',
    'pediatrics?',
    'paediatrics?',
    'internal\\s+medicine',
    'medicine',
    'surgery',
    'urology',
    'neurology',
    'cardiology',
    'dentistry',
    'dental',
    'anesthesia',
    'psychiatry',
    'rehab(?:ilitation)?',
    'surg\\.?',
    'ortho\\.?',
    'med\\.?',
    'peds?\\.?',
    'obs\\.?',
    'gyn\\.?',
    'ent',
    'eye',
    'uro',
    'cvt',
    'neuro',
    'plastic',
    'opd',
    'ods'
  ].join('|');

  const DEPT_PREFIX_OPT = '(?:(?:แผนก|กลุ่มงาน|คลินิก|สาขาวิชา|สาขา|หน่วยงาน|ฝ่าย|งาน|department(?:\\s+of)?|dept\\.?|clinic|specialty|spclty)\\s*)?';
  const PURE_DEPT_NAME_RE = new RegExp(`^${DEPT_PREFIX_OPT}(?:${DEPT_CORE_ALT})$`, 'i');
  const TRAILING_SPACE_DEPT_RE = new RegExp(`\\s+(${DEPT_PREFIX_OPT}(?:${DEPT_CORE_ALT}))$`, 'i');
  const LEADING_SPACE_DEPT_RE = new RegExp(`^${DEPT_PREFIX_OPT}(?:${DEPT_CORE_ALT})\\s+(?=(?:ตึก|หอผู้ป่วย|หอฯ|อาคาร|ห้องพิเศษ|ห้องพัก|ward\\b|(?:n?icu|picu|ccu|sicu|micu|cicu|rcu|scu|lr)\\b))`, 'i');
  const BARE_GENERIC_WARD_RE = /^(?:ตึก|หอผู้ป่วย|หอฯ|อาคาร|ห้องพัก|ห้องพิเศษ|ward|icu)$/i;
  const WARD_MARKER_RE = /(?:ตึก|หอผู้ป่วย|หอฯ|อาคาร|ชั้น|ห้องพิเศษ|ห้องพัก|ห้องคลอด|ชาย|หญิง|พิเศษ|สามัญ|หลังคลอด|คลอด|สงฆ์|วิกฤต|สังเกตอาการ|เด็ก\s*(?:โต|เล็ก|ชาย|หญิง|\d+)|ward\b|\b(?:n?icu|picu|ccu|sicu|micu|cicu|rcu|scu|lr)\b|\d+[ก-ฮa-zA-Z]?|\d+\/\d+)/i;

  function isOutpatientSegment(seg) {
    const t = String(seg ?? '').trim();
    if (!t || EMPTY_WARD_RE.test(t)) return true;
    if (OUTPATIENT_BUILDING_RE.test(t)) return true;
    if (OUTPATIENT_RE.test(t) && !STRONG_INPATIENT_RE.test(t)) return true;
    return false;
  }

  function isDepartmentSegment(seg) {
    const t = String(seg ?? '').trim();
    if (!t) return true;
    if (isOutpatientSegment(t)) return true;
    if (EXPLICIT_DEPT_RE.test(t) && !STRONG_INPATIENT_RE.test(t)) return true;
    if (PURE_DEPT_NAME_RE.test(t) && !STRONG_INPATIENT_RE.test(t)) return true;
    return false;
  }

  function extractWardOnly(raw) {
    let s = String(raw ?? '').replace(/\s+/g, ' ').trim();
    if (!s || EMPTY_WARD_RE.test(s)) return '';

    // 0. Outpatients / OPD / ODS / clinics / ER without an explicit inpatient ward -> blank
    if (OUTPATIENT_BUILDING_RE.test(s) && !/[\/|:,]|\s+[\-–—]\s+/.test(s)) return '';
    if (OUTPATIENT_RE.test(s) && !STRONG_INPATIENT_RE.test(s)) return '';

    // 1. Remove parenthetical department/outpatient tags like "(แผนกกุมารเวชกรรม)" or "(ศัลยกรรม)" when ward text exists outside
    s = s.replace(/\s*[\(\[（]([^\)\]）]+)[\)\]）]/g, (match, inner, offset, full) => {
      const outside = (full.slice(0, offset) + full.slice(offset + match.length)).trim();
      if (!outside) return match;
      if (isDepartmentSegment(inner.trim())) {
        return '';
      }
      return match;
    }).replace(/\s+/g, ' ').trim();
    if (!s || EMPTY_WARD_RE.test(s)) return '';

    // 2. Split on separators: "|", ":", ",", spaced dashes (" - ", " – ", " — "), or "/" NOT between digits (keeps "ตึก 3/1")
    const parts = s
      .replace(/(\D)\/(\D)/g, '$1|||$2')
      .replace(/(\d)\/([ก-๙a-zA-Z])/g, '$1|||$2')
      .replace(/\s+\/\s*/g, '|||')
      .replace(/\s*\/\s+(?=\D)/g, '|||')
      .replace(/\s*[\|:,]\s*/g, '|||')
      .replace(/\s+[\-–—]\s+/g, '|||')
      .split('|||')
      .map((x) => x.trim())
      .filter(Boolean);

    if (parts.length > 1) {
      const nonDept = parts.filter((p) => !isDepartmentSegment(p));
      if (nonDept.length === 0) return '';
      if (nonDept.length < parts.length) {
        s = nonDept.join(' ');
      } else {
        const wardMarked = parts.filter((p) => WARD_MARKER_RE.test(p) && !isDepartmentSegment(p));
        if (wardMarked.length > 0 && wardMarked.length < parts.length) {
          s = wardMarked.join(' ');
        }
      }
    }

    // 3. Handle inline explicit department prefix/suffix without separator (e.g. "ตึก 4 ชั้น 2 แผนกศัลยกรรม" or "แผนกศัลยกรรม ตึก 4 ชั้น 2")
    if (EXPLICIT_DEPT_RE.test(s)) {
      const idx = s.search(EXPLICIT_DEPT_RE);
      if (idx > 0) {
        const before = s.slice(0, idx).replace(/[\s\/\-–—:,(\[]+$/, '').trim();
        if (before) s = before;
      } else {
        const afterMatch = s.match(/(?:ตึก|หอผู้ป่วย|หอฯ|อาคาร|ชั้น|ห้องพิเศษ|ห้องพัก|พิเศษ|สามัญ|ward\b|\b(?:n?icu|picu|ccu|sicu|micu|cicu|rcu|scu|lr)\b).*$/i);
        if (afterMatch) {
          s = afterMatch[0].trim();
        } else {
          return '';
        }
      }
    }

    // 4. Strip leading space-separated pure department before an explicit ward marker
    if (LEADING_SPACE_DEPT_RE.test(s)) {
      s = s.replace(LEADING_SPACE_DEPT_RE, '').trim();
    }

    // 5. Strip trailing space-separated department name(s), keeping ICU qualifiers like "ICU ศัลยกรรม"
    for (let guard = 0; guard < 3; guard++) {
      const m = s.match(TRAILING_SPACE_DEPT_RE);
      if (!m) break;
      const before = s.slice(0, m.index).trim();
      if (!before || BARE_GENERIC_WARD_RE.test(before)) break;
      s = before;
    }

    s = s.replace(/^[\s\/\-–—:,]+|[\s\/\-–—:,]+$/g, '').trim();
    if (s.endsWith(')') && !s.includes('(')) s = s.slice(0, -1).trim();
    if (s.endsWith(']') && !s.includes('[')) s = s.slice(0, -1).trim();
    if (!s || EMPTY_WARD_RE.test(s)) return '';

    // 6. Check inpatient status BEFORE stripping redundant leading "ตึก"
    if (isOutpatientSegment(s)) return '';
    const hasExplicitWardPrefix = STRONG_INPATIENT_RE.test(s);
    if (!hasExplicitWardPrefix && (EXPLICIT_DEPT_RE.test(s) || PURE_DEPT_NAME_RE.test(s))) {
      return '';
    }

    // 7. Strip redundant leading "ตึก" directly attached to a Thai ward name (keep "ตึก 5 ชั้น 3", "ตึก 3/1")
    if (/^ตึก[ก-๙]/.test(s) && !/^ตึก(?:ที่|ชั้น|ผู้ป่วย)/.test(s)) {
      s = s.slice('ตึก'.length).trim();
    }

    return s;
  }

  function emptyPatient(defaultDate = '') {
    return {
      id: uid(),
      selected: true,
      ward: '',
      date: defaultDate,
      name: '',
      age: '',
      operation: '',
      doctor: '',
      sendingNurse: '',
      pickupTime: ''
    };
  }

  function hasAnyData(p) {
    if (!p) return false;
    return ['ward', 'date', 'name', 'age', 'operation', 'doctor', 'sendingNurse', 'pickupTime']
      .some((k) => String(p[k] ?? '').trim() !== '');
  }

  function getValueSizeClass(text, maxNormal, maxCompact) {
    const len = String(text ?? '').trim().length;
    if (len > maxCompact) return ' val-xs';
    if (len > maxNormal) return ' val-compact';
    return '';
  }

  // =========================================================
  // STATE
  // =========================================================
  const VALID_FONT_SIZES = ['12', '13', '13.5', '14', '15'];
  const CURRENT_SETTINGS_VERSION = 3;

  function createDefaultState() {
    return {
      version: 1,
      patients: [],
      settings: {
        settingsVersion: CURRENT_SETTINGS_VERSION,
        defaultDate: getLocalISODate(0),
        autoApplyDate: false,
        dateFormat: 'slash_th',
        layoutMode: '1x6',
        fontSize: '13.5',
        cutLine: 'dashed',
        padBlank: true,
        ageUnit: true,
        boldValues: false,
        previewZoom: '0.9'
      }
    };
  }

  function loadState() {
    const def = createDefaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return def;

      const parsedSettings = (parsed.settings && typeof parsed.settings === 'object') ? parsed.settings : {};
      const mergedSettings = Object.assign({}, def.settings, parsedSettings);
      const savedVersion = Number(parsedSettings.settingsVersion ?? parsed.settingsVersion ?? 1);
      let migrated = false;

      if (savedVersion < 2) {
        // v2 migration: upgrade old default 16pt (or invalid/oversized) to clean 13.5pt for 6-slip Thai spacing
        const oldSize = String(parsedSettings.fontSize ?? '');
        if (!oldSize || oldSize === '16') {
          mergedSettings.fontSize = '13.5';
        } else if (!VALID_FONT_SIZES.includes(oldSize)) {
          mergedSettings.fontSize = '15';
        }
        migrated = true;
      }
      if (savedVersion < 3) {
        // v3 migration: switch default date format to DD/MM/YYYY (slash_th)
        if (!parsedSettings.dateFormat || parsedSettings.dateFormat === 'short_th') {
          mergedSettings.dateFormat = 'slash_th';
        }
        mergedSettings.settingsVersion = CURRENT_SETTINGS_VERSION;
        migrated = true;
      } else if (!VALID_FONT_SIZES.includes(String(mergedSettings.fontSize))) {
        mergedSettings.fontSize = '13.5';
        migrated = true;
      }

      const loaded = {
        version: 1,
        patients: Array.isArray(parsed.patients) ? parsed.patients.map((p) => ({
          id: p.id || uid(),
          selected: p.selected !== false,
          ward: String(p.ward ?? ''),
          date: String(p.date ?? ''),
          name: String(p.name ?? ''),
          age: String(p.age ?? ''),
          operation: String(p.operation ?? ''),
          doctor: String(p.doctor ?? ''),
          sendingNurse: String(p.sendingNurse ?? ''),
          pickupTime: String(p.pickupTime ?? '')
        })) : [],
        settings: mergedSettings
      };

      if (migrated) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(loaded));
        } catch {
          // Ignore storage write errors during migration
        }
      }
      return loaded;
    } catch {
      return def;
    }
  }

  let state = loadState();
  let toastTimer = null;
  let editingPatientId = null;

  // Import modal working state
  let importWorkbookSheets = []; // [{ name, rows }]
  let importRawRows = [];
  let importHeaderRowIdx = 0;
  let importMapping = [];

  function saveState(statusText = 'บันทึกอัตโนมัติแล้ว') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      const el = document.getElementById('saveStatus');
      if (el) el.textContent = statusText;
    } catch {
      // Ignore quota or storage restrictions
    }
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 3400);
  }

  // =========================================================
  // SLIP & A4 PAGE HTML BUILDER
  // (ดึงจาก Excel จะเว้นว่างพยาบาลที่ส่ง/เวลาไปรับ แต่แก้ไขเพิ่มได้ทุกช่อง)
  // =========================================================
  function buildSlipHtml(p, editable = false) {
    const isBlank = !p;
    const canEdit = editable && !isBlank;
    const is2x3 = state.settings.layoutMode === '2x3';
    const ward = isBlank ? '' : String(p.ward ?? '').trim();
    const date = isBlank ? '' : String(p.date ?? '').trim();
    const name = isBlank ? '' : String(p.name ?? '').trim();
    const age = isBlank ? '' : formatAgeDisplay(p.age, state.settings.ageUnit);
    const op = isBlank ? '' : String(p.operation ?? '').trim();
    const doc = isBlank ? '' : String(p.doctor ?? '').trim();
    const nurse = isBlank ? '' : String(p.sendingNurse ?? '').trim();
    const time = isBlank ? '' : String(p.pickupTime ?? '').trim();

    const wardCls = getValueSizeClass(ward, is2x3 ? 20 : 34, is2x3 ? 28 : 48);
    const nameCls = getValueSizeClass(name, is2x3 ? 22 : 38, is2x3 ? 32 : 52);
    const opCls = getValueSizeClass(op, is2x3 ? 34 : 58, is2x3 ? 48 : 80);
    const docCls = getValueSizeClass(doc, is2x3 ? 32 : 54, is2x3 ? 46 : 74);
    const nurseCls = getValueSizeClass(nurse, is2x3 ? 28 : 48, is2x3 ? 40 : 68);
    const timeCls = getValueSizeClass(time, is2x3 ? 28 : 48, is2x3 ? 40 : 68);

    function valSpan(field, text, extraCls = '') {
      const editAttrs = canEdit
        ? ` contenteditable="true" spellcheck="false" data-preview-field="${field}" title="คลิกเพื่อแก้ไขข้อความได้โดยตรง"`
        : '';
      return `<span class="slip-val${extraCls}"${editAttrs}>${escapeHtml(text)}</span>`;
    }

    const cardAttr = canEdit ? ` data-patient-id="${escapeHtml(p.id)}"` : '';
    const editBtn = canEdit
      ? `<button type="button" class="slip-edit-trigger no-print" data-edit-slip="${escapeHtml(p.id)}" title="เปิดหน้าต่างแก้ไขข้อมูลใบนี้ครบทั้ง 8 ช่อง">✏ แก้ไขใบนี้</button>`
      : '';

    return `
      <article class="slip-card"${cardAttr}>
        ${editBtn}
        <div class="slip-line">
          <div class="slip-field field-ward">
            <span class="slip-label">ตึกผู้ป่วย</span>
            <span class="slip-fill">${valSpan('ward', ward, wardCls)}</span>
          </div>
          <div class="slip-field field-date">
            <span class="slip-label">ว.ด.ป.</span>
            <span class="slip-fill">${valSpan('date', date)}</span>
          </div>
        </div>

        <div class="slip-line">
          <div class="slip-field field-name">
            <span class="slip-label">ชื่อผู้ป่วย</span>
            <span class="slip-fill">${valSpan('name', name, nameCls)}</span>
          </div>
          <div class="slip-field field-age">
            <span class="slip-label">อายุ</span>
            <span class="slip-fill">${valSpan('age', age)}</span>
          </div>
        </div>

        <div class="slip-line">
          <div class="slip-field">
            <span class="slip-label">การผ่าตัด</span>
            <span class="slip-fill">${valSpan('operation', op, opCls)}</span>
          </div>
        </div>

        <div class="slip-line">
          <div class="slip-field">
            <span class="slip-label">โดยแพทย์</span>
            <span class="slip-fill">${valSpan('doctor', doc, docCls)}</span>
          </div>
        </div>

        <div class="slip-line">
          <div class="slip-field">
            <span class="slip-label">พยาบาลที่ส่งผู้ป่วย</span>
            <span class="slip-fill">${valSpan('sendingNurse', nurse, nurseCls)}</span>
          </div>
        </div>

        <div class="slip-line">
          <div class="slip-field">
            <span class="slip-label">เวลาที่ไปรับผู้ป่วย</span>
            <span class="slip-fill">${valSpan('pickupTime', time, timeCls)}</span>
          </div>
        </div>
      </article>
    `;
  }

  function buildA4Pages(slipsList, padToSix) {
    const items = slipsList.slice();
    if (items.length === 0) {
      // Show 1 blank A4 page (6 blank slips) in preview when empty
      for (let i = 0; i < 6; i++) items.push(null);
    } else if (padToSix) {
      const rem = items.length % 6;
      if (rem !== 0) {
        for (let i = 0; i < 6 - rem; i++) items.push(null);
      }
    }

    const pages = [];
    for (let i = 0; i < items.length; i += 6) {
      const chunk = items.slice(i, i + 6);
      // Always render 6 grid cells so slip heights stay strictly uniform (1/6 of A4)
      while (chunk.length < 6) chunk.push(undefined);
      pages.push(chunk);
    }
    return pages;
  }

  function buildSheetHtml(chunk, editable = false) {
    const layoutCls = state.settings.layoutMode === '2x3' ? 'layout-2x3' : 'layout-1x6';
    const cutCls = `cut-${state.settings.cutLine}`;
    const boldCls = state.settings.boldValues ? ' bold-values' : '';
    const fontSize = `${state.settings.fontSize}pt`;

    const cardsHtml = chunk.map((item) => {
      if (item === undefined) {
        return '<div class="slip-card slip-empty-spacer" aria-hidden="true"></div>';
      }
      return buildSlipHtml(item, editable);
    }).join('');

    return `
      <section class="a4-sheet ${layoutCls} ${cutCls}${boldCls}" style="--slip-font-size: ${fontSize};">
        <div class="slips-grid">${cardsHtml}</div>
      </section>
    `;
  }

  function updateDynamicPageRule() {
    const styleEl = document.getElementById('dynamicPageRule');
    if (!styleEl) return;
    if (state.settings.layoutMode === '2x3') {
      styleEl.textContent = '@page { size: A4 landscape; margin: 6mm 8mm; }';
    } else {
      styleEl.textContent = '@page { size: A4 portrait; margin: 4.5mm 10mm; }';
    }
  }

  // =========================================================
  // RENDERING UI
  // =========================================================
  function getSelectedPatients() {
    return state.patients.filter((p) => p.selected && hasAnyData(p));
  }

  function syncToolbarFromState() {
    document.getElementById('defaultDateInput').value = state.settings.defaultDate;
    const formattedDefault = formatISODateThai(state.settings.defaultDate, state.settings.dateFormat) || 'เลือกวันที่';
    const displayEl = document.getElementById('defaultDateDisplay');
    if (displayEl) displayEl.textContent = formattedDefault;
    const importHintEl = document.getElementById('importDefaultDateHint');
    if (importHintEl) importHintEl.textContent = formattedDefault;
    const autoApplyEl = document.getElementById('autoApplyDateCheck');
    if (autoApplyEl) autoApplyEl.checked = !!state.settings.autoApplyDate;
    document.getElementById('dateFormatSelect').value = state.settings.dateFormat;
    document.getElementById('layoutModeSelect').value = state.settings.layoutMode;
    document.getElementById('fontSizeSelect').value = state.settings.fontSize;
    document.getElementById('cutLineSelect').value = state.settings.cutLine;
    document.getElementById('padBlankCheck').checked = !!state.settings.padBlank;
    document.getElementById('ageUnitCheck').checked = !!state.settings.ageUnit;
    document.getElementById('boldValueCheck').checked = !!state.settings.boldValues;
    document.getElementById('previewZoomSelect').value = state.settings.previewZoom;
    updateDynamicPageRule();
  }

  function applyDefaultDateToAll(silentIfEmpty = false) {
    const inputEl = document.getElementById('defaultDateInput');
    if (inputEl && inputEl.value) {
      state.settings.defaultDate = inputEl.value;
    }
    const formatted = formatISODateThai(state.settings.defaultDate, state.settings.dateFormat);
    if (!formatted) {
      if (!silentIfEmpty) showToast('กรุณาเลือก ว.ด.ป. กลางก่อน');
      return;
    }
    if (state.patients.length === 0) {
      if (!silentIfEmpty) showToast('ยังไม่มีรายชื่อผู้ป่วยในตาราง');
      return;
    }
    state.patients.forEach((p) => { p.date = formatted; });
    saveState('อัปเดต ว.ด.ป. ทุกรายแล้ว');
    renderAll();
    showToast(`ใช้ ว.ด.ป. "${formatted}" กับทุกรายแล้ว (${state.patients.length} ราย)`);
  }

  function renderTable() {
    const tbody = document.getElementById('patientTableBody');
    const masterCheck = document.getElementById('masterCheck');

    if (state.patients.length === 0) {
      masterCheck.checked = false;
      tbody.innerHTML = `
        <tr class="empty-table-row">
          <td colspan="11">
            ยังไม่มีรายชื่อผู้ป่วย — ลากไฟล์ <strong>Excel (.xlsx / .xls / .csv)</strong> มาวางด้านบน กด <strong>วางจาก Excel</strong> หรือคลิก <strong>+ เพิ่มผู้ป่วย</strong> / <strong>ทดลอง 6 ราย</strong>
          </td>
        </tr>
      `;
      return;
    }

    masterCheck.checked = state.patients.every((p) => p.selected);

    tbody.innerHTML = state.patients.map((p, idx) => `
      <tr data-id="${escapeHtml(p.id)}" class="${p.selected ? '' : 'row-unchecked'}">
        <td class="col-chk">
          <input type="checkbox" class="row-select-chk" ${p.selected ? 'checked' : ''} aria-label="เลือกพิมพ์รายที่ ${idx + 1}" />
        </td>
        <td class="col-no">${idx + 1}</td>
        <td><input type="text" class="cell-input" data-field="ward" value="${escapeHtml(p.ward)}" placeholder="เว้นว่างได้ (ผู้ป่วยนอก)" /></td>
        <td class="col-date-cell">
          <div class="date-cell-wrap">
            <input type="text" class="cell-input cell-date-text" data-field="date" value="${escapeHtml(p.date)}" placeholder="เช่น 20/12/2569" />
            <div class="row-date-btn-wrap">
              <button type="button" class="btn-row-cal" data-act="pick-date" title="เลือก ว.ด.ป. จากปฏิทิน" aria-label="เลือกปฏิทินรายที่ ${idx + 1}">📅</button>
              <input type="date" class="row-date-picker" value="${escapeHtml(thaiDateToISO(p.date))}" tabindex="-1" aria-label="ปฏิทิน ว.ด.ป. รายที่ ${idx + 1}" />
            </div>
          </div>
        </td>
        <td><input type="text" class="cell-input" data-field="name" value="${escapeHtml(p.name)}" placeholder="ชื่อ-นามสกุลผู้ป่วย" /></td>
        <td><input type="text" class="cell-input" data-field="age" value="${escapeHtml(p.age)}" placeholder="เช่น 1 ปี / 8 เดือน" /></td>
        <td><input type="text" class="cell-input" data-field="operation" value="${escapeHtml(p.operation)}" placeholder="ชื่อการผ่าตัด" /></td>
        <td><input type="text" class="cell-input" data-field="doctor" value="${escapeHtml(p.doctor)}" placeholder="ชื่อแพทย์ผู้ผ่าตัด" /></td>
        <td><input type="text" class="cell-input cell-optional" data-field="sendingNurse" value="${escapeHtml(p.sendingNurse)}" placeholder="(เว้นว่าง/พิมพ์ได้)" /></td>
        <td><input type="text" class="cell-input cell-optional" data-field="pickupTime" value="${escapeHtml(p.pickupTime)}" placeholder="(เว้นว่าง/พิมพ์ได้)" /></td>
        <td class="col-act">
          <div class="row-actions">
            <button type="button" class="btn-row-ico" data-act="edit" title="แก้ไขข้อมูลใบนี้แบบเต็มจอ (ครบทั้ง 8 ช่อง)">✏</button>
            <button type="button" class="btn-row-ico" data-act="up" title="เลื่อนขึ้น" ${idx === 0 ? 'disabled' : ''}>↑</button>
            <button type="button" class="btn-row-ico" data-act="down" title="เลื่อนลง" ${idx === state.patients.length - 1 ? 'disabled' : ''}>↓</button>
            <button type="button" class="btn-row-ico" data-act="dup" title="ทำซ้ำใบนี้">⧉</button>
            <button type="button" class="btn-row-ico del" data-act="del" title="ลบแถวนี้">✕</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  function renderPreviewAndCounts() {
    const selected = getSelectedPatients();
    const pages = buildA4Pages(selected, state.settings.padBlank);
    const totalPages = pages.length;
    const printBadge = document.getElementById('printCountBadge');
    const summaryPill = document.getElementById('summaryPill');
    const previewMeta = document.getElementById('previewMeta');

    printBadge.textContent = String(selected.length);

    if (selected.length === 0) {
      summaryPill.textContent = `${state.patients.length} ราย (เลือกพิมพ์ 0 ราย)`;
      previewMeta.textContent = 'ตัวอย่างใบเปล่า 1 แผ่น A4 (6 ใบ)';
    } else {
      const rem = selected.length % 6;
      const blankAdded = (state.settings.padBlank && rem !== 0) ? (6 - rem) : 0;
      const padTxt = blankAdded > 0 ? ` + ใบเปล่า ${blankAdded} ใบ` : '';
      summaryPill.textContent = `เลือกพิมพ์ ${selected.length} ราย • ${totalPages} แผ่น A4${padTxt}`;
      previewMeta.textContent = `${totalPages} แผ่น A4 (${selected.length} ใบมีข้อมูล${padTxt})`;
    }

    const container = document.getElementById('livePreviewPages');
    const zoom = parseFloat(state.settings.previewZoom) || 0.9;
    container.style.transform = zoom === 1 ? '' : `scale(${zoom})`;

    // Adjust wrapper bottom margin so CSS transform scale doesn't leave awkward scroll gaps
    container.innerHTML = pages.map((chunk, idx) => `
      <div class="preview-page-wrap">
        <div class="preview-page-label">แผ่นที่ ${idx + 1} / ${totalPages} (${state.settings.layoutMode === '2x3' ? 'A4 แนวนอน 2×3' : 'A4 แนวตั้ง 1×6'}) — คลิกแก้ไขบนใบรับได้โดยตรง</div>
        ${buildSheetHtml(chunk, true)}
      </div>
    `).join('');

    // Keep #printArea synchronized at all times so Ctrl+P and headless --print-to-pdf print cleanly
    printModeOverride = null;
    syncPrintArea('selected');
  }

  function renderAll() {
    syncToolbarFromState();
    renderTable();
    renderPreviewAndCounts();
  }

  // =========================================================
  // PRINTING
  // =========================================================
  let printModeOverride = null;

  function syncPrintArea(mode = 'selected') {
    updateDynamicPageRule();
    const printArea = document.getElementById('printArea');
    if (!printArea) return;
    if (mode === 'blank') {
      const pages = buildA4Pages([], true);
      printArea.innerHTML = pages.map((chunk) => buildSheetHtml(chunk, false)).join('');
      return;
    }
    const selected = getSelectedPatients();
    const pages = buildA4Pages(selected, state.settings.padBlank);
    printArea.innerHTML = pages.map((chunk) => buildSheetHtml(chunk, false)).join('');
  }

  function printSlips(mode) {
    if (mode === 'blank') {
      printModeOverride = 'blank';
      syncPrintArea('blank');
      window.print();
      return;
    }

    const selected = getSelectedPatients();
    if (selected.length === 0) {
      showToast('ยังไม่มีรายชื่อที่เลือก — หากต้องการพิมพ์ใบเปล่า กดปุ่ม "พิมพ์ใบเปล่า (6 ใบ)"');
      return;
    }
    printModeOverride = 'selected';
    syncPrintArea('selected');
    window.print();
  }

  // =========================================================
  // SMART EXCEL / CSV / PASTE ENGINE
  // =========================================================
  function cleanImportedCell(val) {
    let s = String(val ?? '').trim();
    const m = s.match(/^="([\s\S]*)"$/);
    if (m) s = m[1];
    return s;
  }

  function parseDelimitedText(text) {
    const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    if (!normalized) return [];

    const sample = normalized.split('\n').slice(0, 6).join('\n');
    const tabCount = (sample.match(/\t/g) || []).length;
    const commaCount = (sample.match(/,/g) || []).length;
    const delimiter = tabCount > 0 ? '\t' : (commaCount > 0 ? ',' : '\t');

    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;

    for (let i = 0; i < normalized.length; i++) {
      const ch = normalized[i];
      if (inQuotes) {
        if (ch === '"') {
          if (normalized[i + 1] === '"') {
            cell += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"' && cell === '') {
          inQuotes = true;
        } else if (ch === delimiter) {
          row.push(cleanImportedCell(cell));
          cell = '';
        } else if (ch === '\n') {
          row.push(cleanImportedCell(cell));
          if (row.some((c) => c !== '')) rows.push(row);
          row = [];
          cell = '';
        } else {
          cell += ch;
        }
      }
    }
    row.push(cleanImportedCell(cell));
    if (row.some((c) => c !== '')) rows.push(row);
    return rows;
  }

  async function decodeTextBytesSmart(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
      return new TextDecoder('utf-8').decode(bytes.subarray(3));
    }
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      try {
        return new TextDecoder('windows-874').decode(bytes);
      } catch {
        return new TextDecoder('utf-8').decode(bytes);
      }
    }
  }

  function isExcelDateFmtCode(numFmtId, customFormats) {
    const id = parseInt(numFmtId, 10);
    if ((id >= 14 && id <= 22) || (id >= 45 && id <= 47)) return true;
    const code = customFormats.get(id);
    if (!code) return false;
    const cleaned = code.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').toLowerCase();
    return /[dy]/.test(cleaned) && /[md]/.test(cleaned);
  }

  // Zero-dependency Multi-Sheet XLSX Parser with Excel Date Detection
  async function parseXlsxZeroDep(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const view = new DataView(arrayBuffer);

    let eocdOffset = -1;
    const minOff = Math.max(0, bytes.length - 65557);
    for (let i = bytes.length - 22; i >= minOff; i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset < 0) throw new Error('โครงสร้างไฟล์ .xlsx ไม่ถูกต้อง');

    const cdEntries = view.getUint16(eocdOffset + 10, true);
    const cdOffset = view.getUint32(eocdOffset + 16, true);
    const files = new Map();
    const nameDecoder = new TextDecoder('utf-8');
    let ptr = cdOffset;

    for (let i = 0; i < cdEntries; i++) {
      if (view.getUint32(ptr, true) !== 0x02014b50) break;
      const method = view.getUint16(ptr + 10, true);
      const compSize = view.getUint32(ptr + 20, true);
      const nameLen = view.getUint16(ptr + 28, true);
      const extraLen = view.getUint16(ptr + 30, true);
      const commentLen = view.getUint16(ptr + 32, true);
      const localHeaderOff = view.getUint32(ptr + 42, true);
      const fileName = nameDecoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
      files.set(fileName, { method, compSize, localHeaderOff });
      ptr += 46 + nameLen + extraLen + commentLen;
    }

    async function readEntry(name) {
      const normalizedName = name.replace(/^\/+/, '');
      const entry = files.get(normalizedName);
      if (!entry) return null;
      const lh = entry.localHeaderOff;
      if (view.getUint32(lh, true) !== 0x04034b50) return null;
      const lhNameLen = view.getUint16(lh + 26, true);
      const lhExtraLen = view.getUint16(lh + 28, true);
      const dataStart = lh + 30 + lhNameLen + lhExtraLen;
      const compressed = bytes.subarray(dataStart, dataStart + entry.compSize);

      if (entry.method === 0) {
        return new TextDecoder('utf-8').decode(compressed);
      }
      if (entry.method === 8) {
        if (typeof DecompressionStream === 'undefined') {
          throw new Error('เบราว์เซอร์ไม่รองรับ DecompressionStream กรุณาใช้ Chrome/Edge รุ่นใหม่ หรือบันทึกเป็น CSV');
        }
        const ds = new DecompressionStream('deflate-raw');
        const writer = ds.writable.getWriter();
        writer.write(compressed);
        writer.close();
        const outBuf = await new Response(ds.readable).arrayBuffer();
        return new TextDecoder('utf-8').decode(outBuf);
      }
      throw new Error('ไม่รองรับวิธีบีบอัดในไฟล์ Excel นี้');
    }

    const xmlParser = new DOMParser();

    // 1. Shared Strings
    const sharedStrings = [];
    const ssXml = await readEntry('xl/sharedStrings.xml');
    if (ssXml) {
      const doc = xmlParser.parseFromString(ssXml, 'application/xml');
      const sis = doc.getElementsByTagName('si');
      for (let i = 0; i < sis.length; i++) {
        const ts = sis[i].getElementsByTagName('t');
        let text = '';
        for (let j = 0; j < ts.length; j++) text += ts[j].textContent || '';
        sharedStrings.push(text);
      }
    }

    // 2. Date style indices from xl/styles.xml
    const dateStyleIndices = new Set();
    const stylesXml = await readEntry('xl/styles.xml');
    if (stylesXml) {
      const sDoc = xmlParser.parseFromString(stylesXml, 'application/xml');
      const customFmts = new Map();
      const numFmts = sDoc.getElementsByTagName('numFmt');
      for (let i = 0; i < numFmts.length; i++) {
        const id = parseInt(numFmts[i].getAttribute('numFmtId') || '', 10);
        const code = numFmts[i].getAttribute('formatCode') || '';
        if (!Number.isNaN(id)) customFmts.set(id, code);
      }
      const cellXfs = sDoc.getElementsByTagName('cellXfs')[0];
      if (cellXfs) {
        const xfs = cellXfs.getElementsByTagName('xf');
        for (let i = 0; i < xfs.length; i++) {
          const nfId = xfs[i].getAttribute('numFmtId');
          if (nfId && isExcelDateFmtCode(nfId, customFmts)) {
            dateStyleIndices.add(i);
          }
        }
      }
    }

    // 3. Workbook sheets + rels
    const relMap = new Map();
    const relsXml = await readEntry('xl/_rels/workbook.xml.rels');
    if (relsXml) {
      const rDoc = xmlParser.parseFromString(relsXml, 'application/xml');
      const rels = rDoc.getElementsByTagName('Relationship');
      for (let i = 0; i < rels.length; i++) {
        const id = rels[i].getAttribute('Id');
        let target = rels[i].getAttribute('Target') || '';
        if (target && !target.startsWith('xl/') && !target.startsWith('/')) {
          target = 'xl/' + target;
        }
        relMap.set(id, target.replace(/^\/+/, ''));
      }
    }

    const sheetEntries = [];
    const wbXml = await readEntry('xl/workbook.xml');
    if (wbXml) {
      const wbDoc = xmlParser.parseFromString(wbXml, 'application/xml');
      const sNodes = wbDoc.getElementsByTagName('sheet');
      for (let i = 0; i < sNodes.length; i++) {
        const name = sNodes[i].getAttribute('name') || `Sheet${i + 1}`;
        const rId = sNodes[i].getAttribute('r:id') || sNodes[i].getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
        const path = relMap.get(rId) || `xl/worksheets/sheet${i + 1}.xml`;
        if (files.has(path)) sheetEntries.push({ name, path });
      }
    }
    if (sheetEntries.length === 0) {
      for (const k of files.keys()) {
        if (/^xl\/worksheets\/sheet\d+\.xml$/i.test(k)) {
          sheetEntries.push({ name: k.split('/').pop().replace('.xml', ''), path: k });
        }
      }
    }
    if (sheetEntries.length === 0) throw new Error('ไม่พบแผ่นงาน (Worksheet) ในไฟล์ .xlsx');

    function colRefToIndex(ref) {
      const letters = (ref || '').replace(/\d+/g, '').toUpperCase();
      let num = 0;
      for (let i = 0; i < letters.length; i++) {
        num = num * 26 + (letters.charCodeAt(i) - 64);
      }
      return Math.max(0, num - 1);
    }

    const resultSheets = [];
    for (const se of sheetEntries) {
      const sheetXml = await readEntry(se.path);
      if (!sheetXml) continue;
      const sheetDoc = xmlParser.parseFromString(sheetXml, 'application/xml');
      const rowNodes = sheetDoc.getElementsByTagName('row');
      const rows = [];

      for (let r = 0; r < rowNodes.length; r++) {
        const cNodes = rowNodes[r].getElementsByTagName('c');
        const rowArr = [];
        let fallbackCol = 0;

        for (let c = 0; c < cNodes.length; c++) {
          const cellNode = cNodes[c];
          const ref = cellNode.getAttribute('r');
          const colIdx = ref ? colRefToIndex(ref) : fallbackCol;
          fallbackCol = colIdx + 1;

          const type = cellNode.getAttribute('t');
          const styleIdx = parseInt(cellNode.getAttribute('s') || '-1', 10);
          let val = '';

          if (type === 's') {
            const vNode = cellNode.getElementsByTagName('v')[0];
            const sIdx = vNode ? parseInt(vNode.textContent, 10) : -1;
            val = sharedStrings[sIdx] ?? '';
          } else if (type === 'inlineStr') {
            const ts = cellNode.getElementsByTagName('t');
            for (let j = 0; j < ts.length; j++) val += ts[j].textContent || '';
          } else {
            const vNode = cellNode.getElementsByTagName('v')[0];
            val = vNode ? (vNode.textContent || '') : '';
            if (val && !type && dateStyleIndices.has(styleIdx) && /^\d+(\.\d+)?$/.test(val)) {
              val = excelSerialToThaiDate(parseFloat(val), state.settings.dateFormat);
            }
          }

          while (rowArr.length < colIdx) rowArr.push('');
          rowArr[colIdx] = cleanImportedCell(val);
        }
        if (rowArr.some((x) => x !== '')) rows.push(rowArr);
      }
      resultSheets.push({ name: se.name, rows });
    }
    return resultSheets;
  }

  async function parseExcelFile(file) {
    const lower = file.name.toLowerCase();
    const buf = await file.arrayBuffer();

    if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
      const text = await decodeTextBytesSmart(buf);
      return [{ name: file.name, rows: parseDelimitedText(text) }];
    }

    // Legacy .xls (BIFF8) requires SheetJS if online
    if (lower.endsWith('.xls')) {
      if (window.XLSX) {
        const wb = window.XLSX.read(buf, { type: 'array', cellDates: false });
        return wb.SheetNames.map((name) => {
          const ws = wb.Sheets[name];
          const aoa = window.XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });
          const cleanRows = aoa
            .map((r) => r.map((c) => cleanImportedCell(c)))
            .filter((r) => r.some((x) => x !== ''));
          return { name, rows: cleanRows };
        });
      }
      throw new Error('ไฟล์ .xls แบบเก่าจำเป็นต้องใช้อินเทอร์เน็ตเพื่อโหลดตัวอ่านไฟล์ หรือกรุณาเปิดใน Excel แล้วบันทึกเป็น .xlsx / .csv หรือคัดลอกวาง (Ctrl+V)');
    }

    // .xlsx -> Try zero-dependency parser first (works 100% offline), fallback to SheetJS if needed
    try {
      return await parseXlsxZeroDep(buf);
    } catch (err) {
      if (window.XLSX) {
        const wb = window.XLSX.read(buf, { type: 'array', cellDates: false });
        return wb.SheetNames.map((name) => {
          const ws = wb.Sheets[name];
          const aoa = window.XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });
          const cleanRows = aoa
            .map((r) => r.map((c) => cleanImportedCell(c)))
            .filter((r) => r.some((x) => x !== ''));
          return { name, rows: cleanRows };
        });
      }
      throw err;
    }
  }

  // Smart column header recognition (STRICTLY IGNORES sending nurse, pick-up time, AND department/แผนก!)
  function guessColumnFieldFromHeader(text) {
    const s = String(text ?? '').trim().toLowerCase().replace(/[\s._\-()]/g, '');
    if (!s) return null;

    // Explicitly block the two handwritten fields!
    if (/(พยาบาลที่ส่ง|ผู้ส่งผู้ป่วย|พยาบาลผู้ส่ง|เวลาที่ไปรับ|เวลาไปรับ|เวลารับผู้ป่วย|sendingnurse|pickuptime)/.test(s)) {
      return 'ignore';
    }

    // Explicitly block Department / แผนก / คลินิก / สาขา columns (only keep actual Ward/Building!)
    if (/^(แผนก|แผนกผู้ป่วย|แผนกที่ส่ง|กลุ่มงาน|คลินิก|สาขา|สาขาวิชา|หน่วยงาน|dept|department|deptname|clinic|spclty|specialty|service|division|section)$/.test(s) ||
        (s.includes('แผนก') && !s.includes('ตึก') && !s.includes('หอผู้ป่วย') && !s.includes('ward'))) {
      return 'ignore';
    }

    if (/^(ตึกผู้ป่วย|ตึก|ตึกที่อยู่|ชื่อตึก|หอผู้ป่วย|ชื่อหอผู้ป่วย|หอฯ|อาคาร|ward|wardname|ห้องพัก|ตึกหอผู้ป่วย)$/.test(s) ||
        s.includes('ตึกผู้ป่วย') || s.includes('หอผู้ป่วย') || s.includes('ตึกที่อยู่') || s.includes('ward')) {
      return 'ward';
    }
    if (/^(วดป|วันที่|วันที่ผ่าตัด|วันเดือนปี|date|opdate|surgerydate)$/.test(s) || s.includes('วันที่ผ่าตัด')) {
      return 'date';
    }
    if (/^(คำนำหน้า|คำนำหน้าชื่อ|pname|title|prefix)$/.test(s)) {
      return 'prefix';
    }
    if (/^(นามสกุล|สกุล|lname|lastname|surname)$/.test(s)) {
      return 'lastName';
    }
    if (/^(ชื่อผู้ป่วย|ชื่อสกุล|ชื่อนามสกุล|ชื่อ|ผู้ป่วย|fname|firstname|name|patient|patientname|fullname)$/.test(s) || s.includes('ชื่อผู้ป่วย')) {
      return 'name';
    }
    if (/^(อายุ|อายุปี|age|agey)$/.test(s)) {
      return 'age';
    }
    if (/^(การผ่าตัด|ชื่อการผ่าตัด|ผ่าตัด|หัตถการ|รายการผ่าตัด|operation|procedure|surgery|op|opname)$/.test(s) || s.includes('การผ่าตัด')) {
      return 'operation';
    }
    if (/^(โดยแพทย์|แพทย์|แพทย์ผู้ผ่าตัด|ศัลยแพทย์|หมอ|แพทย์เจ้าของไข้|surgeon|doctor|dr|physician|operator)$/.test(s) || s.includes('แพทย์')) {
      return 'doctor';
    }
    return null;
  }

  function detectHeaderAndMapping(rows) {
    if (!rows.length) return { hasHeader: false, headerRowIdx: 0, mapping: [] };
    const maxCols = Math.max(...rows.map((r) => r.length));

    // Scan first 10 rows to locate hospital header row (skips title banners)
    let bestIdx = -1;
    let bestScore = 0;
    let bestGuesses = [];
    const scanLimit = Math.min(rows.length, 10);

    for (let r = 0; r < scanLimit; r++) {
      const guesses = rows[r].map(guessColumnFieldFromHeader);
      const validHits = guesses.filter((g) => g && g !== 'ignore').length;
      if (validHits > bestScore) {
        bestScore = validHits;
        bestIdx = r;
        bestGuesses = guesses;
      }
    }

    if (bestScore >= 2) {
      const mapping = [];
      for (let c = 0; c < maxCols; c++) {
        mapping.push((bestGuesses[c] && bestGuesses[c] !== 'ignore') ? bestGuesses[c] : 'ignore');
      }
      return { hasHeader: true, headerRowIdx: bestIdx, mapping };
    }

    // Fallback when no header row: default order matching the form fields
    const defaults = maxCols >= 6
      ? ['ward', 'date', 'name', 'age', 'operation', 'doctor']
      : ['ward', 'name', 'age', 'operation', 'doctor'];
    const mapping = [];
    for (let c = 0; c < maxCols; c++) {
      mapping.push(defaults[c] || 'ignore');
    }
    return { hasHeader: false, headerRowIdx: 0, mapping };
  }

  function loadImportRows(rows) {
    importRawRows = rows || [];
    const optsBar = document.getElementById('importOptionsBar');
    const notice = document.getElementById('importNotice');
    const previewWrap = document.getElementById('importPreviewWrap');
    const confirmBtn = document.getElementById('btnConfirmImport');

    if (!importRawRows.length) {
      optsBar.hidden = true;
      notice.hidden = true;
      previewWrap.hidden = true;
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'นำเข้าข้อมูล';
      return;
    }

    const detected = detectHeaderAndMapping(importRawRows);
    importHeaderRowIdx = detected.headerRowIdx;
    importMapping = detected.mapping;
    document.getElementById('importHasHeader').checked = detected.hasHeader;

    const headerSel = document.getElementById('importHeaderRowSelect');
    const maxOpt = Math.min(importRawRows.length, 10);
    headerSel.innerHTML = Array.from({ length: maxOpt }, (_, i) =>
      `<option value="${i}" ${i === importHeaderRowIdx ? 'selected' : ''}>แถวที่ ${i + 1}</option>`
    ).join('');

    optsBar.hidden = false;
    notice.hidden = false;
    previewWrap.hidden = false;
    renderImportPreview();
  }

  function renderImportPreview() {
    const hasHeader = document.getElementById('importHasHeader').checked;
    const headerRowSel = document.getElementById('importHeaderRowSelect');
    headerRowSel.disabled = !hasHeader;
    importHeaderRowIdx = hasHeader ? parseInt(headerRowSel.value, 10) || 0 : -1;

    const startDataIdx = hasHeader ? importHeaderRowIdx + 1 : 0;
    const dataCount = Math.max(0, importRawRows.length - startDataIdx);
    const maxCols = importMapping.length;

    document.getElementById('importCountSummary').textContent = `พร้อมนำเข้า ${dataCount} ราย`;
    const confirmBtn = document.getElementById('btnConfirmImport');
    confirmBtn.disabled = dataCount === 0;
    confirmBtn.textContent = `นำเข้า ${dataCount} ราย`;

    let thead = '<thead><tr><th style="width:42px;text-align:center;">แถว</th>';
    for (let c = 0; c < maxCols; c++) {
      const val = importMapping[c] || 'ignore';
      const opts = FIELD_OPTIONS.map((o) =>
        `<option value="${o.key}" ${val === o.key ? 'selected' : ''}>${escapeHtml(o.label)}</option>`
      ).join('');
      const activeCls = val !== 'ignore' ? ' mapped-active' : '';
      thead += `<th><select data-col-map="${c}" class="${activeCls}">${opts}</select></th>`;
    }
    thead += '</tr></thead>';

    const previewSlice = importRawRows.slice(0, 15);
    let tbody = '<tbody>';
    previewSlice.forEach((row, rIdx) => {
      let trCls = '';
      if (hasHeader && rIdx === importHeaderRowIdx) trCls = 'row-header-highlight';
      else if (hasHeader && rIdx < importHeaderRowIdx) trCls = 'row-skipped';

      tbody += `<tr class="${trCls}"><td style="text-align:center;color:#64748b;">${rIdx + 1}</td>`;
      for (let c = 0; c < maxCols; c++) {
        tbody += `<td>${escapeHtml(row[c] ?? '')}</td>`;
      }
      tbody += '</tr>';
    });
    if (importRawRows.length > 15) {
      tbody += `<tr><td colspan="${maxCols + 1}" style="text-align:center;color:#64748b;">... และอีก ${importRawRows.length - 15} แถว ...</td></tr>`;
    }
    tbody += '</tbody>';

    const table = document.getElementById('importPreviewTable');
    table.innerHTML = thead + tbody;
    table.querySelectorAll('select[data-col-map]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const col = parseInt(sel.dataset.colMap, 10);
        importMapping[col] = sel.value;
        sel.classList.toggle('mapped-active', sel.value !== 'ignore');
      });
    });
  }

  function executeImport() {
    const hasHeader = document.getElementById('importHasHeader').checked;
    const mode = document.getElementById('importModeSelect').value;
    const useFallbackDate = document.getElementById('importFallbackDate').checked;
    const overrideAllDatesEl = document.getElementById('importOverrideDate');
    const overrideAllDates = !!(overrideAllDatesEl && overrideAllDatesEl.checked);
    const startIdx = hasHeader ? (parseInt(document.getElementById('importHeaderRowSelect').value, 10) || 0) + 1 : 0;
    const defaultDateFormatted = formatISODateThai(state.settings.defaultDate, state.settings.dateFormat);

    const sourceRows = importRawRows.slice(startIdx);
    const imported = [];

    sourceRows.forEach((row) => {
      const p = emptyPatient('');
      let prefix = '';
      let firstName = '';
      let lastName = '';

      importMapping.forEach((field, colIdx) => {
        if (field === 'ignore' || row[colIdx] === undefined) return;
        const val = String(row[colIdx]).trim();
        if (!val) return;

        if (field === 'prefix') {
          prefix = val;
        } else if (field === 'lastName') {
          lastName = val;
        } else if (field === 'name') {
          firstName = firstName ? `${firstName} ${val}` : val;
        } else if (field === 'date') {
          p.date = normalizeImportedDate(val, state.settings.dateFormat);
        } else if (field === 'ward') {
          const cleanWard = extractWardOnly(val);
          if (cleanWard && !p.ward) p.ward = cleanWard;
        } else if (field === 'age') {
          p.age = simplifyAge(val, state.settings.ageUnit);
        } else if (field === 'operation' || field === 'doctor') {
          p[field] = p[field] ? `${p[field]} ${val}` : val;
        }
      });

      // Combine prefix + name + lastName smoothly
      if (prefix || firstName || lastName) {
        let fullName = '';
        if (prefix && firstName) {
          // Thai prefixes like นาย, นาง, น.ส., ด.ช., ด.ญ. join without space or with natural spacing
          fullName = /^(นาย|นาง|น\.ส\.|นางสาว|ด\.ช\.|ด\.ญ\.)$/.test(prefix)
            ? `${prefix}${firstName}`
            : `${prefix} ${firstName}`;
        } else {
          fullName = prefix || firstName;
        }
        if (lastName) fullName = fullName ? `${fullName} ${lastName}` : lastName;
        p.name = fullName.trim();
      }

      if (!hasAnyData(p)) return;
      if (overrideAllDates && defaultDateFormatted) {
        p.date = defaultDateFormatted;
      } else if (!p.date && useFallbackDate && defaultDateFormatted) {
        p.date = defaultDateFormatted;
      }
      imported.push(p);
    });

    if (imported.length === 0) {
      showToast('ไม่พบข้อมูลผู้ป่วย กรุณาตรวจสอบการจับคู่คอลัมน์');
      return;
    }

    if (mode === 'replace') {
      state.patients = imported;
    } else {
      state.patients = state.patients.concat(imported);
    }

    closeImportModal();
    saveState(`นำเข้า ${imported.length} รายแล้ว`);
    renderAll();
    showToast(`นำเข้า ${imported.length} รายเรียบร้อย (เว้นว่างช่องพยาบาลที่ส่งและเวลาไปรับอัตโนมัติ)`);
  }

  async function handlePickedFile(file) {
    if (!file) return;
    openImportModal();
    document.getElementById('importFileName').textContent = `กำลังอ่านไฟล์ ${file.name}...`;
    document.getElementById('pasteInput').value = '';

    try {
      const sheets = await parseExcelFile(file);
      importWorkbookSheets = sheets;
      document.getElementById('importFileName').textContent = `✓ ${file.name} (${sheets.length} ชีต)`;

      const sheetRow = document.getElementById('sheetSelectorRow');
      const sheetSel = document.getElementById('importSheetSelect');

      if (sheets.length > 1) {
        sheetRow.hidden = false;
        const opts = sheets.map((s, idx) =>
          `<option value="${idx}">${escapeHtml(s.name)} (${s.rows.length} แถว)</option>`
        );
        opts.push('<option value="all">📑 รวมทุกชีตเข้าด้วยกัน</option>');
        sheetSel.innerHTML = opts.join('');
        // Select first non-empty sheet automatically
        const firstNonEmpty = sheets.findIndex((s) => s.rows.length > 0);
        sheetSel.value = String(firstNonEmpty >= 0 ? firstNonEmpty : 0);
        loadImportRows(sheets[firstNonEmpty >= 0 ? firstNonEmpty : 0].rows);
      } else {
        sheetRow.hidden = true;
        loadImportRows(sheets[0] ? sheets[0].rows : []);
      }
    } catch (err) {
      document.getElementById('importFileName').textContent = `✗ อ่านไฟล์ไม่สำเร็จ`;
      loadImportRows([]);
      alert('ไม่สามารถอ่านไฟล์นี้ได้:\n' + err.message);
    }
  }

  function openImportModal(focusPaste = false) {
    const importHintEl = document.getElementById('importDefaultDateHint');
    if (importHintEl) {
      importHintEl.textContent = formatISODateThai(state.settings.defaultDate, state.settings.dateFormat) || '20/12/2569';
    }
    document.getElementById('importModal').hidden = false;
    if (focusPaste) document.getElementById('pasteInput').focus();
  }

  function closeImportModal() {
    document.getElementById('importModal').hidden = true;
  }

  function clearImportModal() {
    importWorkbookSheets = [];
    document.getElementById('modalFileInput').value = '';
    document.getElementById('quickFileInput').value = '';
    document.getElementById('importFileName').textContent = 'ยังไม่ได้เลือกไฟล์';
    document.getElementById('sheetSelectorRow').hidden = true;
    document.getElementById('pasteInput').value = '';
    loadImportRows([]);
  }

  // =========================================================
  // SAMPLE CSV / EXPORT CSV / DEMO DATA
  // =========================================================
  function csvCell(val) {
    const s = String(val ?? '');
    if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadSampleCsv() {
    const todayTh = formatISODateThai(state.settings.defaultDate, state.settings.dateFormat) || '20/12/2569';
    const rows = [
      ['ตึกผู้ป่วย', 'ว.ด.ป.', 'ชื่อผู้ป่วย', 'อายุ', 'การผ่าตัด', 'โดยแพทย์'],
      ['ศัลยกรรมชาย', todayTh, 'นายสมชาย ตัวอย่างดี', '58 ปี', 'Laparoscopic Cholecystectomy', 'นพ.กิตติพงศ์ ใจดี'],
      ['ศัลยกรรมหญิง', todayTh, 'นางสมหญิง ทดสอบระบบ', '45 ปี', 'Subtotal Thyroidectomy', 'พญ.สุภาพร รักษาดี'],
      ['ตึก 5 ชั้น 3', todayTh, 'นายวิชัย สุขสันต์', '67 ปี', 'ORIF with Plate & Screw (Rt Tibia)', 'นพ.ธนกร มั่นคง'],
      ['หอผู้ป่วยเด็ก 2', todayTh, 'ด.ช.ต้นกล้า ร่าเริง', '1 ปี', 'Tonsillectomy & Adenoidectomy', 'นพ.ปิยะวัฒน์ เก่งกล้า'],
      ['NICU', todayTh, 'ด.ญ.ใบบัว น่ารัก', '8 เดือน', 'Inguinal Herniorrhaphy', 'พญ.นภัสสร แสงทอง'],
      ['', todayTh, 'ด.ช.แรกเกิด ตัวอย่าง', '14 วัน', 'Frenulotomy', 'นพ.กิตติพงศ์ ใจดี']
    ];
    const csv = '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
    downloadFile('ตัวอย่างข้อมูล_ใบรับผู้ป่วย.csv', csv, 'text/csv;charset=utf-8');
    showToast('ดาวน์โหลดไฟล์ตัวอย่างแล้ว เปิดกรอกใน Excel ได้ทันที');
  }

  function exportCurrentCsv() {
    if (state.patients.length === 0) {
      showToast('ยังไม่มีรายชื่อผู้ป่วยสำหรับส่งออก');
      return;
    }
    const includeOptional = state.patients.some((p) => String(p.sendingNurse || '').trim() !== '' || String(p.pickupTime || '').trim() !== '');
    const header = includeOptional
      ? ['ตึกผู้ป่วย', 'ว.ด.ป.', 'ชื่อผู้ป่วย', 'อายุ', 'การผ่าตัด', 'โดยแพทย์', 'พยาบาลที่ส่งผู้ป่วย', 'เวลาที่ไปรับผู้ป่วย']
      : ['ตึกผู้ป่วย', 'ว.ด.ป.', 'ชื่อผู้ป่วย', 'อายุ', 'การผ่าตัด', 'โดยแพทย์'];
    const lines = [header.join(',')];
    state.patients.forEach((p) => {
      const cols = includeOptional
        ? [p.ward, p.date, p.name, p.age, p.operation, p.doctor, p.sendingNurse, p.pickupTime]
        : [p.ward, p.date, p.name, p.age, p.operation, p.doctor];
      lines.push(cols.map(csvCell).join(','));
    });
    const fname = `รายชื่อใบรับผู้ป่วย_${state.settings.defaultDate || getLocalISODate(0)}.csv`;
    downloadFile(fname, '\uFEFF' + lines.join('\r\n'), 'text/csv;charset=utf-8');
    showToast(`ส่งออกไฟล์ ${fname} แล้ว`);
  }

  function loadDemoSixPatients() {
    if (state.patients.length > 0) {
      if (!confirm('ต้องการแทนที่รายชื่อปัจจุบันด้วยข้อมูลตัวอย่างจำลอง 6 รายใช่หรือไม่?')) return;
    }
    const d = formatISODateThai(state.settings.defaultDate, state.settings.dateFormat) || '20/12/2569';
    state.patients = [
      { id: uid(), selected: true, ward: 'ศัลยกรรมชาย', date: d, name: 'นายสมชาย ตัวอย่างดี', age: '58 ปี', operation: 'Laparoscopic Cholecystectomy', doctor: 'นพ.กิตติพงศ์ ใจดี', sendingNurse: '', pickupTime: '' },
      { id: uid(), selected: true, ward: 'ศัลยกรรมหญิง', date: d, name: 'นางสมหญิง ทดสอบระบบ', age: '45 ปี', operation: 'Subtotal Thyroidectomy', doctor: 'พญ.สุภาพร รักษาดี', sendingNurse: '', pickupTime: '' },
      { id: uid(), selected: true, ward: 'ตึก 5 ชั้น 3', date: d, name: 'นายวิชัย สุขสันต์', age: '67 ปี', operation: 'ORIF with Plate & Screw (Rt Tibia)', doctor: 'นพ.ธนกร มั่นคง', sendingNurse: '', pickupTime: '' },
      { id: uid(), selected: true, ward: 'หอผู้ป่วยเด็ก 2', date: d, name: 'ด.ช.ต้นกล้า ร่าเริง', age: '1 ปี', operation: 'Tonsillectomy & Adenoidectomy', doctor: 'นพ.ปิยะวัฒน์ เก่งกล้า', sendingNurse: '', pickupTime: '' },
      { id: uid(), selected: true, ward: 'NICU', date: d, name: 'ด.ญ.ใบบัว น่ารัก', age: '8 เดือน', operation: 'Inguinal Herniorrhaphy', doctor: 'พญ.นภัสสร แสงทอง', sendingNurse: '', pickupTime: '' },
      { id: uid(), selected: true, ward: '', date: d, name: 'ด.ช.แรกเกิด ตัวอย่าง', age: '14 วัน', operation: 'Frenulotomy', doctor: 'นพ.กิตติพงศ์ ใจดี', sendingNurse: '', pickupTime: '' }
    ];
    saveState('โหลดตัวอย่าง 6 รายแล้ว');
    renderAll();
    showToast('โหลดข้อมูลตัวอย่างจำลอง 6 ราย (ผู้ป่วยใน 5 ราย + ผู้ป่วยนอกเว้นตึก 1 ราย) เรียบร้อยแล้ว');
  }

  // =========================================================
  // FULL PATIENT EDIT MODAL (ALL 8 FIELDS)
  // =========================================================
  function openEditModal(patientId) {
    const idx = state.patients.findIndex((x) => x.id === patientId);
    if (idx < 0) return;
    editingPatientId = patientId;
    const p = state.patients[idx];

    document.getElementById('editModalTitle').textContent = `✏ แก้ไขข้อมูลใบรับผู้ป่วย — รายที่ ${idx + 1} / ${state.patients.length}`;
    document.getElementById('editWard').value = p.ward || '';
    document.getElementById('editDate').value = p.date || '';
    const editDatePicker = document.getElementById('editDatePicker');
    if (editDatePicker) {
      editDatePicker.value = thaiDateToISO(p.date) || state.settings.defaultDate || '';
    }
    document.getElementById('editName').value = p.name || '';
    document.getElementById('editAge').value = p.age || '';
    document.getElementById('editOperation').value = p.operation || '';
    document.getElementById('editDoctor').value = p.doctor || '';
    document.getElementById('editSendingNurse').value = p.sendingNurse || '';
    document.getElementById('editPickupTime').value = p.pickupTime || '';

    document.getElementById('btnEditPrev').disabled = idx === 0;
    document.getElementById('btnEditNext').disabled = idx === state.patients.length - 1;
    document.getElementById('editModal').hidden = false;
    document.getElementById('editWard').focus();
  }

  function applyEditModalToState() {
    if (!editingPatientId) return;
    const p = state.patients.find((x) => x.id === editingPatientId);
    if (!p) return;
    p.ward = document.getElementById('editWard').value;
    p.date = document.getElementById('editDate').value;
    p.name = document.getElementById('editName').value;
    p.age = document.getElementById('editAge').value;
    p.operation = document.getElementById('editOperation').value;
    p.doctor = document.getElementById('editDoctor').value;
    p.sendingNurse = document.getElementById('editSendingNurse').value;
    p.pickupTime = document.getElementById('editPickupTime').value;
    saveState('บันทึกการแก้ไขแล้ว');
    renderTable();
    renderPreviewAndCounts();
  }

  function closeEditModal() {
    applyEditModalToState();
    editingPatientId = null;
    document.getElementById('editModal').hidden = true;
  }

  // =========================================================
  // EVENT WIRING
  // =========================================================
  function bindEvents() {
    // Header actions
    document.getElementById('btnOpenImport').addEventListener('click', () => openImportModal(false));
    document.getElementById('btnOpenPasteModal').addEventListener('click', () => openImportModal(true));
    document.getElementById('btnPrintSelected').addEventListener('click', () => printSlips('selected'));
    document.getElementById('btnPrintFromPreview').addEventListener('click', () => printSlips('selected'));
    document.getElementById('btnPrintBlankPage').addEventListener('click', () => printSlips('blank'));
    document.getElementById('btnDownloadSampleCsv').addEventListener('click', downloadSampleCsv);
    document.getElementById('btnLoadDemo').addEventListener('click', loadDemoSixPatients);
    document.getElementById('btnExportCsv').addEventListener('click', exportCurrentCsv);

    // Quick dropzone & file inputs
    const dropzone = document.getElementById('quickDropzone');
    ['dragenter', 'dragover'].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.add('drag-over');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.remove('drag-over');
      });
    });
    dropzone.addEventListener('drop', (e) => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handlePickedFile(file);
    });

    document.getElementById('quickFileInput').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handlePickedFile(file);
      e.target.value = '';
    });

    document.getElementById('modalFileInput').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handlePickedFile(file);
      e.target.value = '';
    });

    // Toolbar controls
    const defaultDateInput = document.getElementById('defaultDateInput');
    const openDefaultCalendar = () => {
      defaultDateInput.value = state.settings.defaultDate || getLocalISODate(0);
      openNativeDatePicker(defaultDateInput);
    };
    document.getElementById('defaultDateDisplay').addEventListener('click', openDefaultCalendar);
    document.getElementById('btnPickDefaultDate').addEventListener('click', openDefaultCalendar);

    defaultDateInput.addEventListener('change', (e) => {
      state.settings.defaultDate = e.target.value;
      syncToolbarFromState();
      saveState();
      if (state.settings.autoApplyDate && state.patients.length > 0) {
        applyDefaultDateToAll(true);
      }
    });

    document.getElementById('btnDateToday').addEventListener('click', () => {
      state.settings.defaultDate = getLocalISODate(0);
      syncToolbarFromState();
      saveState();
      if (state.settings.autoApplyDate && state.patients.length > 0) {
        applyDefaultDateToAll(true);
      }
    });

    document.getElementById('btnDateTomorrow').addEventListener('click', () => {
      state.settings.defaultDate = getLocalISODate(1);
      syncToolbarFromState();
      saveState();
      if (state.settings.autoApplyDate && state.patients.length > 0) {
        applyDefaultDateToAll(true);
      }
    });

    document.getElementById('autoApplyDateCheck').addEventListener('change', (e) => {
      state.settings.autoApplyDate = e.target.checked;
      saveState();
      if (state.settings.autoApplyDate && state.patients.length > 0) {
        applyDefaultDateToAll(true);
      }
    });

    document.getElementById('dateFormatSelect').addEventListener('change', (e) => {
      state.settings.dateFormat = e.target.value;
      // Re-format any recognizable dates already in the table to match the chosen format
      state.patients.forEach((p) => {
        if (p.date) p.date = normalizeImportedDate(p.date, state.settings.dateFormat);
      });
      saveState();
      renderAll();
    });

    document.getElementById('btnApplyDateAll').addEventListener('click', () => {
      applyDefaultDateToAll(false);
    });

    document.getElementById('layoutModeSelect').addEventListener('change', (e) => {
      state.settings.layoutMode = e.target.value;
      updateDynamicPageRule();
      saveState();
      renderPreviewAndCounts();
    });

    document.getElementById('fontSizeSelect').addEventListener('change', (e) => {
      state.settings.fontSize = e.target.value;
      saveState();
      renderPreviewAndCounts();
    });

    document.getElementById('cutLineSelect').addEventListener('change', (e) => {
      state.settings.cutLine = e.target.value;
      saveState();
      renderPreviewAndCounts();
    });

    document.getElementById('padBlankCheck').addEventListener('change', (e) => {
      state.settings.padBlank = e.target.checked;
      saveState();
      renderPreviewAndCounts();
    });

    document.getElementById('ageUnitCheck').addEventListener('change', (e) => {
      state.settings.ageUnit = e.target.checked;
      saveState();
      renderPreviewAndCounts();
    });

    document.getElementById('boldValueCheck').addEventListener('change', (e) => {
      state.settings.boldValues = e.target.checked;
      saveState();
      renderPreviewAndCounts();
    });

    document.getElementById('previewZoomSelect').addEventListener('change', (e) => {
      state.settings.previewZoom = e.target.value;
      saveState();
      renderPreviewAndCounts();
    });

    // Table controls
    document.getElementById('btnAddRow').addEventListener('click', () => {
      const d = formatISODateThai(state.settings.defaultDate, state.settings.dateFormat);
      state.patients.push(emptyPatient(d));
      saveState();
      renderAll();
      // Focus the ward input on the new row
      const rows = document.querySelectorAll('#patientTableBody tr');
      const last = rows[rows.length - 1];
      if (last) {
        const inp = last.querySelector('input[data-field="ward"]');
        if (inp) inp.focus();
      }
    });

    document.getElementById('btnSelectAll').addEventListener('click', () => {
      state.patients.forEach((p) => { p.selected = true; });
      saveState();
      renderAll();
    });

    document.getElementById('btnDeselectAll').addEventListener('click', () => {
      state.patients.forEach((p) => { p.selected = false; });
      saveState();
      renderAll();
    });

    document.getElementById('masterCheck').addEventListener('change', (e) => {
      const checked = e.target.checked;
      state.patients.forEach((p) => { p.selected = checked; });
      saveState();
      renderAll();
    });

    document.getElementById('btnClearNurseTime').addEventListener('click', () => {
      if (state.patients.length === 0) return;
      state.patients.forEach((p) => {
        p.sendingNurse = '';
        p.pickupTime = '';
      });
      saveState('ล้างช่องพยาบาลที่ส่ง/เวลาไปรับแล้ว');
      renderAll();
      showToast('ล้างช่อง "พยาบาลที่ส่งผู้ป่วย" และ "เวลาที่ไปรับผู้ป่วย" ทุกรายให้กลับเป็นช่องว่างแล้ว');
    });

    document.getElementById('btnClearAll').addEventListener('click', () => {
      if (state.patients.length === 0) return;
      if (!confirm('ต้องการล้างรายชื่อผู้ป่วยทั้งหมดออกจากหน้านี้ใช่หรือไม่?')) return;
      state.patients = [];
      saveState('ล้างข้อมูลแล้ว');
      renderAll();
      showToast('ล้างรายชื่อทั้งหมดแล้ว');
    });

    // Delegate table input & row buttons
    const tbody = document.getElementById('patientTableBody');
    tbody.addEventListener('input', (e) => {
      const inp = e.target.closest('.cell-input');
      if (!inp) return;
      const tr = inp.closest('tr');
      const p = state.patients.find((x) => x.id === tr.dataset.id);
      if (!p) return;
      p[inp.dataset.field] = inp.value;
      if (inp.dataset.field === 'date') {
        const rowPicker = tr.querySelector('.row-date-picker');
        if (rowPicker) {
          const iso = thaiDateToISO(inp.value);
          if (iso) rowPicker.value = iso;
        }
      }
      saveState();
      renderPreviewAndCounts();
    });

    tbody.addEventListener('change', (e) => {
      const picker = e.target.closest('.row-date-picker');
      if (picker) {
        if (!picker.value) return;
        const tr = picker.closest('tr');
        const p = state.patients.find((x) => x.id === tr.dataset.id);
        if (!p) return;
        const formatted = formatISODateThai(picker.value, state.settings.dateFormat);
        if (!formatted) return;
        p.date = formatted;
        const txt = tr.querySelector('input[data-field="date"]');
        if (txt) txt.value = formatted;
        saveState('อัปเดต ว.ด.ป. แล้ว');
        renderPreviewAndCounts();
        return;
      }
      const chk = e.target.closest('.row-select-chk');
      if (!chk) return;
      const tr = chk.closest('tr');
      const p = state.patients.find((x) => x.id === tr.dataset.id);
      if (!p) return;
      p.selected = chk.checked;
      tr.classList.toggle('row-unchecked', !p.selected);
      document.getElementById('masterCheck').checked = state.patients.every((x) => x.selected);
      saveState();
      renderPreviewAndCounts();
    });

    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-act]');
      if (!btn) return;
      const tr = btn.closest('tr');
      const idx = state.patients.findIndex((x) => x.id === tr.dataset.id);
      if (idx < 0) return;
      const act = btn.dataset.act;
      if (act === 'pick-date') {
        const picker = tr.querySelector('.row-date-picker');
        if (picker) {
          picker.value = thaiDateToISO(state.patients[idx].date) || state.settings.defaultDate || getLocalISODate(0);
          openNativeDatePicker(picker);
        }
        return;
      }
      if (act === 'edit') {
        openEditModal(tr.dataset.id);
        return;
      }
      if (act === 'up' && idx > 0) {
        const tmp = state.patients[idx - 1];
        state.patients[idx - 1] = state.patients[idx];
        state.patients[idx] = tmp;
      } else if (act === 'down' && idx < state.patients.length - 1) {
        const tmp = state.patients[idx + 1];
        state.patients[idx + 1] = state.patients[idx];
        state.patients[idx] = tmp;
      } else if (act === 'dup') {
        const copy = Object.assign({}, state.patients[idx], { id: uid(), selected: true });
        state.patients.splice(idx + 1, 0, copy);
      } else if (act === 'del') {
        state.patients.splice(idx, 1);
      }
      saveState();
      renderAll();
    });

    // Direct click-to-edit on Live A4 Preview + Hover Edit button
    const previewContainer = document.getElementById('livePreviewPages');
    previewContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-edit-slip]');
      if (btn) {
        openEditModal(btn.dataset.editSlip);
      }
    });

    previewContainer.addEventListener('input', (e) => {
      const editableEl = e.target.closest('[data-preview-field]');
      if (!editableEl) return;
      const card = editableEl.closest('.slip-card[data-patient-id]');
      if (!card) return;
      const p = state.patients.find((x) => x.id === card.dataset.patientId);
      if (!p) return;
      const field = editableEl.dataset.previewField;
      const cleanVal = (editableEl.textContent || '').replace(/[\r\n]+/g, ' ');
      p[field] = cleanVal;

      // Sync corresponding table input live without re-rendering preview (preserves cursor)
      const rowEl = document.querySelector(`#patientTableBody tr[data-id="${CSS.escape(p.id)}"]`);
      if (rowEl) {
        const inp = rowEl.querySelector(`input[data-field="${field}"]`);
        if (inp && inp.value !== cleanVal) inp.value = cleanVal;
        if (field === 'date') {
          const rp = rowEl.querySelector('.row-date-picker');
          const iso = thaiDateToISO(cleanVal);
          if (rp && iso) rp.value = iso;
        }
      }
      saveState('บันทึกการแก้ไขบนใบรับแล้ว');
    });

    previewContainer.addEventListener('keydown', (e) => {
      const editableEl = e.target.closest('[data-preview-field]');
      if (!editableEl) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        editableEl.blur();
      } else if (e.key === 'Escape') {
        editableEl.blur();
      }
    });

    previewContainer.addEventListener('paste', (e) => {
      const editableEl = e.target.closest('[data-preview-field]');
      if (!editableEl) return;
      e.preventDefault();
      const plain = (e.clipboardData || window.clipboardData).getData('text/plain').replace(/[\r\n]+/g, ' ');
      document.execCommand('insertText', false, plain);
    });

    previewContainer.addEventListener('focusout', (e) => {
      const editableEl = e.target.closest('[data-preview-field]');
      if (!editableEl) return;
      const card = editableEl.closest('.slip-card[data-patient-id]');
      if (!card) return;
      const p = state.patients.find((x) => x.id === card.dataset.patientId);
      if (!p) return;
      const field = editableEl.dataset.previewField;
      p[field] = (editableEl.textContent || '').replace(/[\r\n]+/g, ' ').trim();
      saveState();

      // If focus moved directly to another editable field inside the preview, keep DOM intact so focus isn't lost
      if (e.relatedTarget && previewContainer.contains(e.relatedTarget)) {
        const rowEl = document.querySelector(`#patientTableBody tr[data-id="${CSS.escape(p.id)}"]`);
        if (rowEl) {
          const inp = rowEl.querySelector(`input[data-field="${field}"]`);
          if (inp && inp.value !== p[field]) inp.value = p[field];
          if (field === 'date') {
            const rp = rowEl.querySelector('.row-date-picker');
            const iso = thaiDateToISO(p[field]);
            if (rp && iso) rp.value = iso;
          }
        }
        return;
      }
      renderTable();
      renderPreviewAndCounts();
    });

    // Full Edit Modal events
    document.getElementById('btnCloseEditModal').addEventListener('click', closeEditModal);
    document.getElementById('btnSaveEditModal').addEventListener('click', () => {
      closeEditModal();
      showToast('บันทึกการแก้ไขเรียบร้อยแล้ว');
    });
    document.getElementById('editModal').addEventListener('click', (e) => {
      if (e.target.id === 'editModal') closeEditModal();
    });
    document.getElementById('btnEditPrev').addEventListener('click', () => {
      applyEditModalToState();
      const idx = state.patients.findIndex((x) => x.id === editingPatientId);
      if (idx > 0) openEditModal(state.patients[idx - 1].id);
    });
    document.getElementById('btnEditNext').addEventListener('click', () => {
      applyEditModalToState();
      const idx = state.patients.findIndex((x) => x.id === editingPatientId);
      if (idx >= 0 && idx < state.patients.length - 1) openEditModal(state.patients[idx + 1].id);
    });
    document.getElementById('btnEditClearOptional').addEventListener('click', () => {
      document.getElementById('editSendingNurse').value = '';
      document.getElementById('editPickupTime').value = '';
      applyEditModalToState();
      showToast('ล้างช่องพยาบาลที่ส่งและเวลาไปรับของใบนี้แล้ว');
    });
    ['editWard', 'editDate', 'editName', 'editAge', 'editOperation', 'editDoctor', 'editSendingNurse', 'editPickupTime'].forEach((id) => {
      document.getElementById(id).addEventListener('input', (e) => {
        if (id === 'editDate') {
          const iso = thaiDateToISO(e.target.value);
          const picker = document.getElementById('editDatePicker');
          if (picker && iso) picker.value = iso;
        }
        applyEditModalToState();
      });
    });

    document.getElementById('btnEditPickDate').addEventListener('click', () => {
      const picker = document.getElementById('editDatePicker');
      if (!picker) return;
      picker.value = thaiDateToISO(document.getElementById('editDate').value) || state.settings.defaultDate || getLocalISODate(0);
      openNativeDatePicker(picker);
    });

    document.getElementById('editDatePicker').addEventListener('change', (e) => {
      if (!e.target.value) return;
      const formatted = formatISODateThai(e.target.value, state.settings.dateFormat);
      if (!formatted) return;
      document.getElementById('editDate').value = formatted;
      applyEditModalToState();
    });

    document.getElementById('btnEditApplyDateAll').addEventListener('click', () => {
      let rawVal = document.getElementById('editDate').value.trim();
      if (!rawVal) {
        const pickerVal = document.getElementById('editDatePicker').value;
        if (pickerVal) rawVal = formatISODateThai(pickerVal, state.settings.dateFormat);
      }
      if (!rawVal) {
        showToast('กรุณาระบุหรือเลือก ว.ด.ป. ก่อน');
        return;
      }
      const finalDate = normalizeImportedDate(rawVal, state.settings.dateFormat);
      document.getElementById('editDate').value = finalDate;
      const iso = thaiDateToISO(finalDate);
      if (iso) {
        document.getElementById('editDatePicker').value = iso;
        state.settings.defaultDate = iso;
      }
      applyEditModalToState();
      state.patients.forEach((p) => { p.date = finalDate; });
      saveState('อัปเดต ว.ด.ป. ทุกรายแล้ว');
      syncToolbarFromState();
      renderTable();
      renderPreviewAndCounts();
      showToast(`ใช้ ว.ด.ป. "${finalDate}" กับทุกรายแล้ว (${state.patients.length} ราย)`);
    });

    // Import modal events
    document.getElementById('btnCloseImportModal').addEventListener('click', closeImportModal);
    document.getElementById('btnCancelImport').addEventListener('click', closeImportModal);
    document.getElementById('btnClearImport').addEventListener('click', clearImportModal);
    document.getElementById('btnConfirmImport').addEventListener('click', executeImport);

    document.getElementById('importModal').addEventListener('click', (e) => {
      if (e.target.id === 'importModal') closeImportModal();
    });

    document.getElementById('pasteInput').addEventListener('input', (e) => {
      const val = e.target.value;
      document.getElementById('sheetSelectorRow').hidden = true;
      if (!val.trim()) {
        loadImportRows([]);
        return;
      }
      loadImportRows(parseDelimitedText(val));
    });

    document.getElementById('importSheetSelect').addEventListener('change', (e) => {
      const val = e.target.value;
      if (val === 'all') {
        // Merge all sheets (skip repeating identical header row on sheet 2+)
        let combined = [];
        let firstHeaderSig = '';
        importWorkbookSheets.forEach((s, idx) => {
          if (!s.rows.length) return;
          if (idx === 0) {
            firstHeaderSig = s.rows[0].join('|');
            combined = combined.concat(s.rows);
          } else {
            const skipFirst = s.rows[0].join('|') === firstHeaderSig;
            combined = combined.concat(skipFirst ? s.rows.slice(1) : s.rows);
          }
        });
        loadImportRows(combined);
      } else {
        const idx = parseInt(val, 10);
        loadImportRows(importWorkbookSheets[idx] ? importWorkbookSheets[idx].rows : []);
      }
    });

    document.getElementById('importHasHeader').addEventListener('change', renderImportPreview);
    document.getElementById('importHeaderRowSelect').addEventListener('change', () => {
      const idx = parseInt(document.getElementById('importHeaderRowSelect').value, 10) || 0;
      if (importRawRows[idx]) {
        const maxCols = Math.max(...importRawRows.map((r) => r.length));
        const guesses = importRawRows[idx].map(guessColumnFieldFromHeader);
        const hits = guesses.filter((g) => g && g !== 'ignore').length;
        if (hits >= 1) {
          importMapping = Array.from({ length: maxCols }, (_, c) =>
            (guesses[c] && guesses[c] !== 'ignore') ? guesses[c] : 'ignore'
          );
        }
      }
      renderImportPreview();
    });

    // Keyboard shortcut: Esc closes active modal
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!document.getElementById('editModal').hidden) closeEditModal();
        else if (!document.getElementById('importModal').hidden) closeImportModal();
      }
    });

    // Ensure Ctrl+P / native browser print always reflects latest state (while preserving blank-page print mode)
    window.addEventListener('beforeprint', () => {
      syncPrintArea(printModeOverride === 'blank' ? 'blank' : 'selected');
    });
    window.addEventListener('afterprint', () => {
      const wasBlank = printModeOverride === 'blank';
      printModeOverride = null;
      if (wasBlank) syncPrintArea('selected');
    });

    // Register Service Worker for offline PWA support
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  // Initialize
  bindEvents();
  renderAll();
})();
