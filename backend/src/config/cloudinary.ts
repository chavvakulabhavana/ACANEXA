import { v2 as cloudinary } from 'cloudinary';
import { env } from './environment';

const PLACEHOLDER_VALUES = new Set([
  '',
  'dummy_name',
  'dummy_secret',
  '123456789',
  'your-cloud-name',
  'your-api-key',
  'your-api-secret',
]);

/**
 * Check whether real Cloudinary credentials are configured in environment variables.
 */
export const isCloudinaryConfigured = (): boolean => {
  return (
    !PLACEHOLDER_VALUES.has(env.CLOUDINARY_CLOUD_NAME.trim()) &&
    !PLACEHOLDER_VALUES.has(env.CLOUDINARY_API_KEY.trim()) &&
    !PLACEHOLDER_VALUES.has(env.CLOUDINARY_API_SECRET.trim())
  );
};

/**
 * Configure Cloudinary with credentials from environment variables when available.
 * Must be called after environment validation.
 */
if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
  });
}

export { cloudinary };
