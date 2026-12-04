function required(value) {
  return value !== undefined && value !== null && String(value).trim() !== '';
}

export function validateCreateArticle(body) {
  const errors = {};
  if (!required(body.title)) errors.title = 'Title is required';
  if (!required(body.content)) errors.content = 'Content is required';
  if (body.status && !['draft', 'published'].includes(body.status)) errors.status = 'Status must be draft or published';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}

export function validateUpdateArticle(body) {
  const errors = {};
  const allowed = ['title', 'slug', 'shortDescription', 'content', 'status', 'featuredImageId', 'categoryId'];
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) errors[key] = 'Field is not allowed';
  }
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}
