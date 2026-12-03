export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const NAME_REGEX = /^[A-Za-z\s.'-]+$/;
export const PHONE_CHARS_REGEX = /^\+?[\d\s\-()]+$/;

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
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

export function validateImageFile(file) {
  if (!file) return '';
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Unsupported image format. Allowed formats: JPG, PNG, GIF, WEBP.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Image file size must not exceed 5 MB.';
  }
  return '';
}
