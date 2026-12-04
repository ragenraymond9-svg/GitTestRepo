function required(value) {
  return value !== undefined && value !== null && String(value).trim() !== '';
}

function emailValid(value) {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value);
}

export function validateRegister(body) {
  const errors = {};
  if (!required(body.email)) errors.email = 'Email is required';
  else if (!emailValid(body.email)) errors.email = 'Email is invalid';
  if (!required(body.username)) errors.username = 'Username is required';
  else if (String(body.username).length < 3 || String(body.username).length > 64) errors.username = 'Username must be between 3 and 64 characters';
  if (!required(body.password)) errors.password = 'Password is required';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}

export function validateLogin(body) {
  const errors = {};
  if (!required(body.email)) errors.email = 'Email is required';
  if (!required(body.password)) errors.password = 'Password is required';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}

export function validateRefresh(body) {
  const errors = {};
  if (!required(body.refreshToken)) errors.refreshToken = 'Refresh token is required';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}

export function validateForgotPassword(body) {
  const errors = {};
  if (!required(body.email)) errors.email = 'Email is required';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}

export function validateResetPassword(body) {
  const errors = {};
  if (!required(body.token)) errors.token = 'Reset token is required';
  if (!required(body.newPassword)) errors.newPassword = 'New password is required';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}

export function validatePasswordChange(body) {
  const errors = {};
  if (!required(body.currentPassword)) errors.currentPassword = 'Current password is required';
  if (!required(body.newPassword)) errors.newPassword = 'New password is required';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}
