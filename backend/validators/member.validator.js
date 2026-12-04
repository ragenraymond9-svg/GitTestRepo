export function validateMemberUpdate(body) {
  const errors = {};
  const allowed = ['displayName', 'bio', 'avatarUrl', 'settings', 'email', 'username'];

  if (body.username !== undefined) {
    if (String(body.username).length < 3 || String(body.username).length > 64) {
      errors.username = 'Username must be between 3 and 64 characters';
    }
  }
  if (body.email !== undefined && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.email)) {
    errors.email = 'Email is invalid';
  }
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) {
      errors[key] = 'Field is not allowed';
    }
  }
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}
