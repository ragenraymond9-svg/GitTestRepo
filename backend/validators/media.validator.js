export function validateUploadUrl(body) {
  const errors = {};
  if (!['video', 'audio', 'image', 'thumbnail'].includes(body.mediaType)) {
    errors.mediaType = 'mediaType must be video, audio, image or thumbnail';
  }
  if (!body.mimeType) errors.mimeType = 'mimeType is required';
  if (!body.fileSize || Number(body.fileSize) <= 0) errors.fileSize = 'fileSize must be a positive number';
  return Object.keys(errors).length ? { valid: false, errors } : { valid: true };
}
