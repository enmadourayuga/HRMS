export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const NAME_REGEX = /^[A-Za-z\s.'-]+$/;
export const PHONE_CHARS_REGEX = /^\+?[\d\s\-()]+$/;
export const MAX_ANNUAL_SALARY = 1000000000;
export const MAX_MONEY_AMOUNT = 9999999999.99;

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
export const ALLOWED_IMAGE_EXTENSIONS = /\.(jpe?g|png|gif|webp)$/i;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateEmail(email) {
  const val = String(email || '').trim();
  if (!val) return 'Work email is required.';
  if (val.length > 254 || !EMAIL_REGEX.test(val)) {
    return 'Please enter a valid work email address.';
  }
  return '';
}

export function validatePassword(password) {
  const raw = String(password || '');
  if (!raw.trim() || raw !== raw.trim()) {
    return 'Password cannot be blank or have leading/trailing spaces.';
  }
  if (raw.length < 8 || raw.length > 128) {
    return 'Password must be between 8 and 128 characters.';
  }
  if (!/[A-Za-z]/.test(raw) || !/\d/.test(raw)) {
    return 'Password must include at least one letter and one number.';
  }
  return '';
}

export function validateLoginPassword(password) {
  const raw = String(password || '');
  if (!raw.trim()) {
    return 'Password is required.';
  }
  if (raw.length > 128) {
    return 'Password must not exceed 128 characters.';
  }
  return '';
}

export function validateFullName(name) {
  const val = String(name || '').trim();
  if (!val) return 'Full name is required.';
  if (val.length < 2 || val.length > 100) {
    return 'Full name must be between 2 and 100 characters.';
  }
  if (!NAME_REGEX.test(val)) {
    return 'Full name can only contain letters, spaces, periods, apostrophes, and hyphens.';
  }
  return '';
}

export function validateOptionalName(name, label = 'Name', max = 100) {
  const val = String(name || '').trim();
  if (!val) return '';
  if (val.length < 2 || val.length > max) {
    return `${label} must be between 2 and ${max} characters.`;
  }
  if (!NAME_REGEX.test(val)) {
    return `${label} can only contain letters, spaces, periods, apostrophes, and hyphens.`;
  }
  return '';
}

export function validatePositiveNumber(value, label, max = MAX_ANNUAL_SALARY) {
  if (value === '' || value === null || value === undefined) {
    return `${label} is required.`;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0 || num > max) {
    return `${label} must be a positive number between 1 and ${max.toLocaleString('en-US')}.`;
  }
  return '';
}

export function validateNonNegativeNumber(value, label, max = MAX_MONEY_AMOUNT, allowEmpty = true) {
  if (value === '' || value === null || value === undefined) {
    return allowEmpty ? '' : `${label} is required.`;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    return `${label} must be a valid non-negative number.`;
  }
  if (num > max) {
    return `${label} exceeds the maximum allowed limit.`;
  }
  return '';
}

export function validatePhone(phone) {
  const val = String(phone || '').trim();
  if (!val) return 'Phone number is required.';
  if (!PHONE_CHARS_REGEX.test(val)) {
    return 'Phone number can only contain digits, spaces, +, -, and parentheses.';
  }
  const digits = val.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) {
    return 'Please enter a valid phone number (7 to 15 digits).';
  }
  return '';
}

export function validateTextRange(value, label, min = 2, max = 100) {
  const val = String(value || '').trim();
  if (!val) return `${label} is required.`;
  if (val.length < min || val.length > max) {
    return `${label} must be between ${min} and ${max} characters.`;
  }
  return '';
}

export function validateJoinDate(joinDate) {
  if (!joinDate) return 'Joining date is required.';
  const parsed = new Date(`${joinDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return 'Please enter a valid joining date.';
  const minDate = new Date('1950-01-01T00:00:00');
  const maxDate = new Date();
  maxDate.setFullYear(maxDate.getFullYear() + 1);
  if (parsed < minDate) return 'Joining date cannot be earlier than 1950-01-01.';
  if (parsed > maxDate) return 'Joining date cannot be more than 1 year in the future.';
  return '';
}

export function validateImageFile(file, label = 'Image') {
  if (!file) return '';
  if (file.size <= 0) {
    return `${label} file is empty. Please select a valid image.`;
  }
  if (!ALLOWED_IMAGE_EXTENSIONS.test(file.name || '')) {
    return `${label} has an unsupported file extension. Allowed formats: JPG, JPEG, PNG, GIF, WEBP.`;
  }
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return `Unsupported ${label.toLowerCase()} format. Allowed formats: JPG, PNG, GIF, WEBP.`;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return `${label} file size must not exceed 5 MB.`;
  }
  return '';
}

export async function validateImageFileSignature(file, label = 'Image') {
  const basicErr = validateImageFile(file, label);
  if (basicErr) return basicErr;
  if (!file || typeof file.slice !== 'function') return '';

  try {
    const buffer = await file.slice(0, 12).arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (bytes.length < 6) {
      return `${label} is corrupted or not a valid image file.`;
    }
    const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const isPng =
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a;
    const isGif =
      bytes[0] === 0x47 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x38 &&
      (bytes[4] === 0x37 || bytes[4] === 0x39) &&
      bytes[5] === 0x61;
    const isWebp =
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50;

    if (!isJpeg && !isPng && !isGif && !isWebp) {
      return `${label} content does not match a valid JPG, PNG, GIF, or WEBP image.`;
    }
  } catch {
    return `Unable to read ${label.toLowerCase()} file. Please try another image.`;
  }
  return '';
}
