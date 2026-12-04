export function validateCreateLink(body) {
  const errors = {};
  if (!body.destinationUrl) errors.destinationUrl = 'destinationUrl is required';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}

export function validateUpdateLink(body) {
  const errors = {};
  const allowed = ['destinationUrl', 'displayTitle', 'description', 'articleId', 'blogId'];
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) errors[key] = 'Field is not allowed';
  }
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}
