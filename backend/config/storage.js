import { environment } from './environment.js';
import { ApiError } from '../utils/ApiError.js';

class LocalStorageProvider {
  getUploadUrl(asset, options) {
    return {
      method: 'PUT',
      url: environment.storage.cdnBaseUrl + '/' + asset.storage_key,
      headers: { 'Content-Type': options.contentType },
      expiresAt: null
    };
  }

  getPlaybackUrl(asset) {
    return environment.storage.cdnBaseUrl + '/' + asset.storage_key;
  }

  async deleteFile(asset) {
    return true;
  }
}

class S3StorageProvider {
  getUploadUrl() {
    throw new ApiError(501, 'STORAGE_NOT_CONFIGURED', 'S3 storage provider is not configured. Set STORAGE_PROVIDER=s3 and provide bucket, region and credentials.');
  }

  getPlaybackUrl() {
    throw new ApiError(501, 'STORAGE_NOT_CONFIGURED', 'S3 storage provider is not configured. Set STORAGE_PROVIDER=s3 and provide bucket, region and credentials.');
  }

  async deleteFile() {
    throw new ApiError(501, 'STORAGE_NOT_CONFIGURED', 'S3 storage provider is not configured. Set STORAGE_PROVIDER=s3 and provide bucket, region and credentials.');
  }
}

export function getStorageProvider() {
  if (environment.storage.provider === 'local') {
    return new LocalStorageProvider();
  }
  if (environment.storage.provider === 's3') {
    return new S3StorageProvider();
  }
  throw new ApiError(500, 'STORAGE_INVALID_PROVIDER', 'Unsupported storage provider configured');
}
