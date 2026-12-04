function required(value) {
  return value !== undefined && value !== null && String(value).trim() !== '';
}

export function validateCreateBlog(body) {
  const errors = {};
  if (!required(body.title)) errors.title = 'Title is required';
  if (!required(body.description)) errors.description = 'Description is required';
  if (body.status && !['draft', 'published'].includes(body.status)) errors.status = 'Status must be draft or published';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}

export function validateUpdateBlog(body) {
  const errors = {};
  const allowed = ['title', 'slug', 'description', 'content', 'status', 'featuredThumbnailId', 'categoryId'];
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) errors[key] = 'Field is not allowed';
  }
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}
