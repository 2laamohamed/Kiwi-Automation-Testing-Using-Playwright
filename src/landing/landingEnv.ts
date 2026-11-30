/**
 * إعدادات صفحة اللاندنج (staging-web.mykiwi.vip) – ملف لوحده عشان مانلمسش env بتاع البروفايدر.
 * القيم من .env (كلها اختيارية – الافتراضي شغال على staging):
 *   LANDING_BASE_URL            (الافتراضي = PROVIDER_BASE_URL أو https://staging-web.mykiwi.vip)
 *   LANDING_ANDROID_CLIENT_ID   (package تطبيق العميل على Google Play)
 *   LANDING_ANDROID_PROVIDER_ID (package تطبيق البروفايدر على Google Play)
 *   LANDING_IOS_READY=true      (أول ما Apple تقبل التطبيقات: تستات App Store تبقى عادية بدل known bug)
 */
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const landingEnv = {
  baseURL: process.env.LANDING_BASE_URL || process.env.PROVIDER_BASE_URL || 'https://staging-web.mykiwi.vip',
  android: {
    client: process.env.LANDING_ANDROID_CLIENT_ID || 'com.moontech.kiwiv2',
    provider: process.env.LANDING_ANDROID_PROVIDER_ID || 'com.moontech.kiwiprovider',
  },
  iosReady: process.env.LANDING_IOS_READY === 'true',
};

/** بيانات البروفايدر اللي اتسجّل من اللاندنج (تستات الربط بتدوّر عليه في الأدمن) */
export const LANDING_PROVIDER_FILE = path.resolve(__dirname, '../../.auth/landing-provider.json');
