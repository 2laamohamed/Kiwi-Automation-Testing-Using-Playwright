/**
 * إعدادات الأدمن – ملف لوحده عشان مانلمسش src/config/env.ts بتاع البروفايدر.
 * القيم من .env:
 *   ADMIN_BASE_URL  (الافتراضي https://staging-dashboard.mykiwi.vip)
 *   ADMIN_EMAIL     (يوزر الأدمن الثابت)
 *   ADMIN_PASSWORD  (مايترفعش على GitHub – .env في .gitignore)
 */
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const adminEnv = {
  baseURL: process.env.ADMIN_BASE_URL || 'https://staging-dashboard.mykiwi.vip',
  email: process.env.ADMIN_EMAIL || '',
  password: process.env.ADMIN_PASSWORD || '',
  /** الـ API (نفس اللي البروفايدر بيستخدمه) */
  apiURL: process.env.KIWI_API_URL || 'https://staging.mykiwi.vip/api/v1',
};

/** ملفات السيشن المحفوظ للأدمن */
export const ADMIN_AUTH_FILE = path.resolve(__dirname, '../../.auth/admin.json');

/** بادئة كل داتا الأدمن اللي التستات بتعملها – عشان نلاقيها ونمسحها في الآخر */
export const QA_PREFIX = 'QA Auto';
