/** Field validators — returns error string or empty string if valid */

const SA_PHONE = /^(\+27|0)[6-8][0-9]{8}$/;
const EMAIL_LOCAL = /^[a-z0-9._%+-]+$/;
const EMAIL_DOMAIN_LABEL = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const NAME = /^[\p{L}\s'-]{2,100}$/u;
const PASSPORT = /^[A-Z0-9]{6,20}$/i;
const DURATION_VALUES = [
  'less_than_hour',
  'few_hours',
  'today',
  'few_days',
  'week'
];

export function normalizePhone(value) {
  return String(value || '').replace(/[\s()-]/g, '');
}

function parseSAMobileDigits(value) {
  const cleaned = String(value || '').replace(/[^\d+]/g, '');
  let digits = cleaned.replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('27')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  return digits.slice(0, 9);
}

export function formatPhoneDisplay(value) {
  const cleaned = String(value || '').replace(/[^\d+]/g, '');
  const mobile = parseSAMobileDigits(value);

  if (!mobile) {
    const digitsOnly = cleaned.replace(/\D/g, '');
    if (digitsOnly === '0' || (digitsOnly.startsWith('0') && digitsOnly.length > 1)) {
      return '+27 ';
    }
    if (cleaned === '+') return '+';
    if (cleaned === '+2') return '+2';
    if (cleaned.startsWith('+27')) return '+27 ';
    return '';
  }

  let formatted = '+27';
  formatted += ` ${mobile.slice(0, 2)}`;
  if (mobile.length > 2) formatted += ` ${mobile.slice(2, 5)}`;
  if (mobile.length > 5) formatted += ` ${mobile.slice(5, 9)}`;
  return formatted;
}

export function normalizeIdNumber(value) {
  return String(value || '').replace(/\s/g, '');
}

export function validateName(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return 'Full name is required.';
  if (trimmed.length < 2) return 'Name must be at least 2 characters.';
  if (trimmed.length > 100) return 'Name must be 100 characters or fewer.';
  if (!NAME.test(trimmed)) return 'Name may only contain letters, spaces, hyphens, and apostrophes.';
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length < 2) return 'Please enter your first and last name.';
  return '';
}

export function validateFirstNames(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return 'First name(s) are required.';
  if (trimmed.length < 2) return 'First name must be at least 2 characters.';
  if (trimmed.length > 60) return 'First name(s) must be 60 characters or fewer.';
  if (!NAME.test(trimmed)) {
    return 'First name(s) may only contain letters, spaces, hyphens, and apostrophes.';
  }
  return '';
}

export function validateSurname(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return 'Surname is required.';
  if (trimmed.length < 2) return 'Surname must be at least 2 characters.';
  if (trimmed.length > 60) return 'Surname must be 60 characters or fewer.';
  if (!NAME.test(trimmed)) {
    return 'Surname may only contain letters, spaces, hyphens, and apostrophes.';
  }
  return '';
}

export function validateSAID(idNumber) {
  const id = normalizeIdNumber(idNumber);
  if (!id) return 'ID number is required.';
  if (!/^\d{13}$/.test(id)) return 'South African ID must be exactly 13 digits.';

  let sum = 0;
  let alternate = false;
  for (let i = id.length - 1; i >= 0; i--) {
    let digit = parseInt(id.charAt(i), 10);
    if (alternate) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    alternate = !alternate;
  }
  if (sum % 10 !== 0) return 'Invalid South African ID number.';

  if (!parseBirthFromSAID(id)) {
    return 'ID birth date segment is invalid.';
  }

  return '';
}

/** YYMMDD from SA ID → ISO date, age, and display label (or null if invalid). */
export function parseBirthFromSAID(idNumber) {
  const id = normalizeIdNumber(idNumber);
  if (!/^\d{13}$/.test(id)) return null;

  const yy = parseInt(id.substring(0, 2), 10);
  const mm = parseInt(id.substring(2, 4), 10);
  const dd = parseInt(id.substring(4, 6), 10);
  if (!Number.isFinite(yy) || !Number.isFinite(mm) || !Number.isFinite(dd)) return null;

  const now = new Date();
  const currentCentury = Math.floor(now.getFullYear() / 100) * 100;
  let year = currentCentury + yy;
  if (year > now.getFullYear()) year -= 100;

  const date = new Date(year, mm - 1, dd);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== mm - 1 ||
    date.getDate() !== dd ||
    date > now
  ) {
    return null;
  }

  let age = now.getFullYear() - year;
  const hadBirthday =
    now.getMonth() > date.getMonth() ||
    (now.getMonth() === date.getMonth() && now.getDate() >= date.getDate());
  if (!hadBirthday) age -= 1;
  if (age < 0 || age > 120) return null;

  const iso = `${year}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  return {
    iso,
    age,
    label: formatDateOfBirthLabel(iso)
  };
}

export function formatDateOfBirthLabel(isoDate) {
  if (!isoDate) return '';
  const parts = String(isoDate).slice(0, 10).split('-');
  if (parts.length !== 3) return String(isoDate);
  const [y, m, d] = parts.map((p) => parseInt(p, 10));
  const date = new Date(y, m - 1, d);
  if (Number.isNaN(date.getTime())) return String(isoDate);
  return date.toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

export function ageFromIsoDate(isoDate) {
  const parts = String(isoDate || '').slice(0, 10).split('-');
  if (parts.length !== 3) return null;
  const [y, m, d] = parts.map((p) => parseInt(p, 10));
  const birth = new Date(y, m - 1, d);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const hadBirthday =
    now.getMonth() > birth.getMonth() ||
    (now.getMonth() === birth.getMonth() && now.getDate() >= birth.getDate());
  if (!hadBirthday) age -= 1;
  if (age < 0 || age > 120) return null;
  return age;
}

export function isSouthAfricanIdNumber(value) {
  const normalized = normalizeIdNumber(value);
  return /^\d{13}$/.test(normalized);
}

export function getIdentityDemographics(idNumber, passportDob) {
  if (isSouthAfricanIdNumber(idNumber) && !validateSAID(idNumber)) {
    return parseBirthFromSAID(idNumber);
  }
  const iso = String(passportDob || '').slice(0, 10);
  const age = ageFromIsoDate(iso);
  if (!iso || age === null) return null;
  return { iso, age, label: formatDateOfBirthLabel(iso) };
}

export function validateDateOfBirth(value) {
  const iso = String(value || '').trim();
  if (!iso) return 'Date of birth is required.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return 'Enter a valid date of birth.';
  const age = ageFromIsoDate(iso);
  if (age === null) return 'Date of birth is invalid.';
  if (age > 120) return 'Date of birth is out of range.';
  return '';
}

export function validatePassport(value) {
  const passport = normalizeIdNumber(value).toUpperCase();
  if (!passport) return 'Passport number is required.';
  if (!PASSPORT.test(passport)) return 'Passport must be 6–20 letters or numbers.';
  return '';
}

export function validateIdOrPassport(value) {
  const normalized = normalizeIdNumber(value);
  if (!normalized) return 'ID or passport number is required.';
  if (/^\d+$/.test(normalized)) return validateSAID(normalized);
  return validatePassport(normalized);
}

export function validatePhone(value) {
  const phone = normalizePhone(value);
  if (!phone) return 'Phone number is required.';
  if (!SA_PHONE.test(phone)) {
    return 'Enter a valid SA mobile number (e.g. +27 71 234 5678).';
  }
  return '';
}

export function validateAge(value) {
  if (value === '' || value === null || value === undefined) return 'Age is required.';
  const age = Number(value);
  if (!Number.isInteger(age)) return 'Age must be a whole number.';
  if (age < 0 || age > 120) return 'Age must be between 0 and 120.';
  return '';
}

export function validateEmail(value) {
  const trimmed = String(value || '').trim().toLowerCase();
  if (!trimmed) return '';
  if (trimmed.length > 254) return 'Email is too long.';

  const atIndex = trimmed.lastIndexOf('@');
  if (atIndex <= 0 || atIndex === trimmed.length - 1) {
    return 'Enter a valid email (e.g. name@gmail.com).';
  }

  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);

  if (local.length > 64) return 'Email username is too long.';
  if (!EMAIL_LOCAL.test(local)) return 'Email contains invalid characters.';
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    return 'Enter a valid email address.';
  }

  if (domain.length > 253) return 'Email domain is too long.';
  if (!/^[a-z0-9.-]+$/.test(domain)) return 'Enter a valid email domain.';
  if (domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
    return 'Enter a valid email domain.';
  }

  const labels = domain.split('.');
  if (labels.length < 2) {
    return 'Use a full domain like gmail.com, outlook.com, or yahoo.co.za.';
  }

  for (const label of labels) {
    if (!label || label.length > 63 || !EMAIL_DOMAIN_LABEL.test(label)) {
      return 'Enter a valid email domain (e.g. gmail.com, outlook.com).';
    }
  }

  const tld = labels[labels.length - 1];
  if (tld.length < 2) return 'Enter a valid email domain.';

  return '';
}

export function validateRequiredEmail(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return 'Email is required.';
  return validateEmail(trimmed);
}

export function getPasswordChecks(password) {
  const p = String(password || '');
  return [
    { id: 'length', label: 'At least 8 characters', met: p.length >= 8 },
    { id: 'lower', label: 'One lowercase letter (a–z)', met: /[a-z]/.test(p) },
    { id: 'upper', label: 'One uppercase letter (A–Z)', met: /[A-Z]/.test(p) },
    { id: 'number', label: 'One number (0–9)', met: /\d/.test(p) },
    { id: 'special', label: 'One special character (@ $ ! % * ? # &)', met: /[@$!%*?&#]/.test(p) },
    { id: 'nospace', label: 'No spaces', met: p.length === 0 || !/\s/.test(p) }
  ];
}

export function isPasswordValid(password) {
  return getPasswordChecks(password).every((rule) => rule.met);
}

export function validatePassword(value) {
  const password = String(value || '');
  if (!password) return 'Password is required.';
  if (password.length > 64) return 'Password must be 64 characters or fewer.';
  if (!isPasswordValid(password)) return 'Password does not meet all requirements below.';
  return '';
}

export function validateStaffCode(value) {
  const code = String(value || '').trim().toUpperCase();
  if (!code) return 'Staff code is required.';
  if (!/^SC-[A-Z]{3}-\d{3}$/.test(code)) {
    return 'Staff code must look like SC-DOC-001 or SC-NUR-001.';
  }
  return '';
}

export function validateStaffLogin(formData) {
  return {
    email: validateRequiredEmail(formData.email),
    staffCode: validateStaffCode(formData.staffCode),
    password: validateLoginPassword(formData.password)
  };
}

export function sanitizeStaffLogin(formData) {
  return {
    email: String(formData.email || '').trim().toLowerCase(),
    staffCode: String(formData.staffCode || '').trim().toUpperCase(),
    password: String(formData.password || '')
  };
}

export function validateLoginPassword(value) {
  const password = String(value || '');
  if (!password) return 'Password is required.';
  if (password.length > 64) return 'Password is too long.';
  return '';
}

export function validateConfirmPassword(password, confirmPassword) {
  if (!confirmPassword) return 'Please confirm your password.';
  if (password !== confirmPassword) return 'Passwords do not match.';
  return '';
}

export function validatePatientSignup(formData) {
  const idNumber = formData.idNumber;
  const idError = validateIdOrPassport(idNumber);
  const saId = isSouthAfricanIdNumber(idNumber);
  let dateOfBirthError = '';

  if (!idError) {
    if (saId) {
      if (!parseBirthFromSAID(idNumber)) {
        dateOfBirthError = 'Could not read date of birth from this ID number.';
      }
    } else {
      dateOfBirthError = validateDateOfBirth(formData.dateOfBirth);
    }
  }

  return {
    firstNames: validateFirstNames(formData.firstNames),
    surname: validateSurname(formData.surname),
    idNumber: idError,
    phone: validatePhone(formData.phone),
    dateOfBirth: dateOfBirthError,
    email: validateRequiredEmail(formData.email),
    password: validatePassword(formData.password),
    confirmPassword: validateConfirmPassword(formData.password, formData.confirmPassword)
  };
}

export function validatePatientLogin(formData) {
  return {
    email: validateRequiredEmail(formData.email),
    password: validateLoginPassword(formData.password)
  };
}

export function validateForgotPassword(formData) {
  return {
    email: validateRequiredEmail(formData.email)
  };
}

export function validatePasswordReset(formData) {
  return {
    password: validatePassword(formData.password),
    confirmPassword: validateConfirmPassword(formData.password, formData.confirmPassword)
  };
}

export function sanitizePatientSignup(formData) {
  const firstNames = String(formData.firstNames || '').trim().replace(/\s+/g, ' ');
  const surname = String(formData.surname || '').trim().replace(/\s+/g, ' ');
  const idNumber = normalizeIdNumber(formData.idNumber).toUpperCase();
  const demographics = getIdentityDemographics(idNumber, formData.dateOfBirth);

  return {
    name: `${firstNames} ${surname}`.trim(),
    firstNames,
    surname,
    idNumber,
    phone: normalizePhone(formData.phone),
    age: demographics ? demographics.age : null,
    dateOfBirth: demographics ? demographics.iso : null,
    email: String(formData.email || '').trim().toLowerCase(),
    password: String(formData.password || '')
  };
}

export function sanitizePatientLogin(formData) {
  return {
    email: String(formData.email || '').trim().toLowerCase(),
    password: String(formData.password || '')
  };
}

export function validateSymptom(value, allowedIds) {
  if (!value) return 'Please select a primary symptom.';
  if (!allowedIds.includes(value)) return 'Invalid symptom selected.';
  return '';
}

export function validateSeverity(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 10) return 'Severity must be between 1 and 10.';
  return '';
}

export function validateDuration(value) {
  if (!value) return 'Please select how long you have had symptoms.';
  if (!DURATION_VALUES.includes(value)) return 'Invalid duration selected.';
  return '';
}

export function validateChronicConditions(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return '';
  const items = trimmed.split(',').map((c) => c.trim()).filter(Boolean);
  if (items.length > 10) return 'Maximum 10 chronic conditions allowed.';
  for (const item of items) {
    if (item.length < 2) return 'Each condition must be at least 2 characters.';
    if (item.length > 50) return 'Each condition must be 50 characters or fewer.';
    if (!/^[\p{L}\s0-9()./-]+$/u.test(item)) {
      return 'Conditions may only contain letters, numbers, spaces, and basic punctuation.';
    }
  }
  return '';
}

export function validateDetails(value, { required = false } = {}) {
  const trimmed = String(value || '').trim();
  if (required && !trimmed) return 'Please specify the details.';
  if (trimmed && trimmed.length < 2) return 'Please enter at least 2 characters.';
  if (trimmed.length > 500) return 'Details must be 500 characters or fewer.';
  return '';
}

export function validateOtherSymptom(value, selectedSymptom) {
  if (selectedSymptom !== 'other') return '';
  const trimmed = String(value || '').trim();
  if (!trimmed) return 'Please describe your symptom.';
  if (trimmed.length < 2) return 'Please enter at least 2 characters.';
  if (trimmed.length > 120) return 'Please keep this to 120 characters or fewer.';
  return '';
}

export function validateDetailOption(value, selectedSymptom) {
  if (!selectedSymptom) return '';
  if (!value) return 'Please select extra details for this symptom.';
  return '';
}

export function validatePatientCheckin(formData) {
  return {
    name: validateName(formData.name),
    idNumber: validateIdOrPassport(formData.idNumber),
    phone: validatePhone(formData.phone),
    age: validateAge(formData.age),
    email: validateEmail(formData.email)
  };
}

export function validateSymptomForm(formData, symptomIds) {
  const selected = formData.selectedSymptom;
  return {
    selectedSymptom: validateSymptom(selected, symptomIds),
    otherSymptom: validateOtherSymptom(formData.otherSymptom, selected),
    severity: validateSeverity(formData.severity),
    duration: validateDuration(formData.duration),
    chronic: validateChronicConditions(formData.chronic),
    detailOption: validateDetailOption(formData.detailOption, selected),
    details: validateDetails(formData.details, { required: formData.detailOption === 'other' })
  };
}

export function hasErrors(errors) {
  return Object.values(errors).some(Boolean);
}

export function sanitizePatientCheckin(formData) {
  return {
    name: String(formData.name).trim().replace(/\s+/g, ' '),
    idNumber: normalizeIdNumber(formData.idNumber).toUpperCase(),
    phone: normalizePhone(formData.phone),
    age: Number(formData.age),
    email: String(formData.email || '').trim().toLowerCase()
  };
}

/** Live input filters — strip or reject unacceptable characters while typing */

export function filterNameInput(value) {
  return String(value || '')
    .replace(/[^\p{L}\s'-]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s'-]+/, '')
    .slice(0, 100);
}

export function filterIdInput(value) {
  const v = String(value || '').replace(/\s/g, '');
  if (!v) return '';
  if (/^\d*$/.test(v)) return v.slice(0, 13);
  return v.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 20);
}

export function filterPhoneInput(value) {
  const formatted = formatPhoneDisplay(value);
  if (normalizePhone(formatted) === '+27') return '+27 ';
  return formatted;
}

export function filterAgeInput(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 3);
  if (!digits) return '';
  const n = parseInt(digits, 10);
  if (Number.isNaN(n)) return '';
  if (n > 120) return '120';
  return String(n);
}

export function filterEmailInput(value) {
  let v = String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9._%+\-@]/g, '')
    .slice(0, 254);

  const atIndex = v.indexOf('@');
  if (atIndex >= 0) {
    const local = v.slice(0, atIndex);
    const domain = v.slice(atIndex + 1).replace(/@/g, '');
    v = `${local}@${domain}`;
  }

  return v;
}

export function filterStaffCodeInput(value) {
  let v = String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 10);

  // Guide format: SC-XXX-000
  if (v.length > 2 && v[2] !== '-') {
    v = `${v.slice(0, 2)}-${v.slice(2)}`.replace(/--+/g, '-');
  }
  if (v.length > 6 && v[6] !== '-') {
    v = `${v.slice(0, 6)}-${v.slice(6)}`.replace(/--+/g, '-');
  }
  return v.slice(0, 10);
}

export function filterPasswordInput(value) {
  return String(value || '')
    .replace(/\s/g, '')
    .slice(0, 64);
}

export function filterChronicInput(value) {
  return String(value || '')
    .replace(/[^\p{L}\s0-9,()./-]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .slice(0, 520);
}

export function filterDetailsInput(value) {
  // eslint-disable-next-line no-control-regex -- strip non-printable control chars
  return String(value || '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .slice(0, 500);
}

/** Block disallowed keys before they appear in the field */
export function blockNameKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const allowed = ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
  if (allowed.includes(e.key)) return;
  if (e.key.length === 1 && !/^[\p{L}\s'-]$/u.test(e.key)) {
    e.preventDefault();
  }
}

export function blockIdKey(e, currentValue) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const allowed = ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
  if (allowed.includes(e.key)) return;
  if (e.key.length !== 1) return;

  const isDigitMode = /^\d*$/.test(String(currentValue || '').replace(/\s/g, ''));
  if (isDigitMode) {
    if (!/\d/.test(e.key)) e.preventDefault();
    if (String(currentValue).replace(/\s/g, '').length >= 13) e.preventDefault();
  } else {
    if (!/^[A-Za-z0-9]$/.test(e.key)) e.preventDefault();
    if (String(currentValue).replace(/\s/g, '').length >= 20) e.preventDefault();
  }
}

export function blockPhoneKey(e, currentValue) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const allowed = ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
  if (allowed.includes(e.key)) return;
  if (e.key.length !== 1) return;

  if (!/^[\d+]$/.test(e.key)) {
    e.preventDefault();
  }
}

export function blockAgeKey(e, currentValue) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const allowed = ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
  if (allowed.includes(e.key)) return;
  if (e.key.length === 1 && !/\d/.test(e.key)) {
    e.preventDefault();
    return;
  }
  if (e.key.length === 1 && /\d/.test(e.key)) {
    const next = `${currentValue}${e.key}`.replace(/\D/g, '');
    if (parseInt(next, 10) > 120) e.preventDefault();
  }
}

export function blockEmailKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const allowed = ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
  if (allowed.includes(e.key)) return;
  if (e.key.length === 1 && !/^[a-zA-Z0-9._%+\-@]$/.test(e.key)) {
    e.preventDefault();
  }
}

export function blockStaffCodeKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const allowed = ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
  if (allowed.includes(e.key)) return;
  if (e.key.length === 1 && !/^[A-Za-z0-9-]$/.test(e.key)) {
    e.preventDefault();
  }
}

export function blockPasswordKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const allowed = ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
  if (allowed.includes(e.key)) return;
  if (e.key === ' ') {
    e.preventDefault();
  }
}

export function blockChronicKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const allowed = ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
  if (allowed.includes(e.key)) return;
  if (e.key.length === 1 && !/^[\p{L}\s0-9,()./-]$/u.test(e.key)) {
    e.preventDefault();
  }
}

export function applyFilter(field, value) {
  switch (field) {
    case 'name':
    case 'firstNames':
    case 'surname':
      return filterNameInput(value);
    case 'idNumber':
      return filterIdInput(value);
    case 'phone':
      return filterPhoneInput(value);
    case 'age':
      return filterAgeInput(value);
    case 'email':
      return filterEmailInput(value);
    case 'staffCode':
      return filterStaffCodeInput(value);
    case 'password':
      return filterPasswordInput(value);
    case 'confirmPassword':
      return filterPasswordInput(value);
    case 'chronic':
      return filterChronicInput(value);
    case 'details':
      return filterDetailsInput(value);
    default:
      return value;
  }
}
