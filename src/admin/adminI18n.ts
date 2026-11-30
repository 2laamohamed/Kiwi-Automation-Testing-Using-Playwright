/**
 * عربي وإنجليزي في الأدمن.
 *
 * 1) لغة الرن: ADMIN_LANG=ar (الافتراضي – الأدمن بيتست بالعربي بس) أو ADMIN_LANG=en لو احتجتي
 *    npm run test:admin     ← الأدمن كله بالإنجليزي
 *    npm run test:admin:ar  ← نفس التستات كلها بالعربي
 *    (الأدمن بيحفظ اللغة في بروفايل يوزر الأدمن، فـ admin-setup بيختار اللغة من زرار الهيدر قبل الرن)
 *
 * 2) قاموس الترجمة: الأدمن شايل الترجمات (en + ar) جوه ملف الـ JS الرئيسي (/assets/index-*.js).
 *    admin-setup بيقراه ويحفظ نسخة مسطّحة في .auth/admin-i18n.json  ({ en: {"common.save":"Save"}, ar: {...} })
 *    - bi('Save')  ← RegExp بيطابق "Save" أو "حفظ" ← التستات بتشتغل في اللغتين بنفس الكود
 *    - تست 16-i18n بيقارن القاموسين: مفاتيح ناقصة في العربي، نصوص إنجليزي ماتترجمتش...
 */
import * as fs from 'fs';
import * as path from 'path';
import { Page, APIRequestContext } from '@playwright/test';

export type AdminLang = 'en' | 'ar';
export const ADMIN_LANG: AdminLang = process.env.ADMIN_LANG === 'en' ? 'en' : 'ar';
export const ADMIN_I18N_FILE = path.resolve(__dirname, '../../.auth/admin-i18n.json');

export type FlatDict = Record<string, string>;
export type Dictionaries = { bundle: string; en: FlatDict; ar: FlatDict };

// ===================== استخراج القاموس من ملف الـ JS =====================

/** نهاية الـ object اللي بيبدأ عند start (t[start] === '{') – بيتخطى النصوص */
function objectEnd(t: string, start: number): number {
  let depth = 0;
  for (let k = start; k < t.length; k++) {
    const c = t[k];
    if (c === '"' || c === "'" || c === '`') {
      k++;
      while (k < t.length && t[k] !== c) {
        if (t[k] === '\\') {
          k++;
        }
        k++;
      }
      continue;
    }
    if (c === '{') {
      depth++;
    } else if (c === '}') {
      depth--;
      if (depth === 0) {
        return k;
      }
    }
  }
  return -1;
}

/** قيمة متغيّر الترجمة: object literal  أو  JSON.parse('...') / JSON.parse(`...`) */
function readNamespace(t: string, v: string): unknown {
  const esc = v.replace(/\$/g, '\\$');
  const json = new RegExp(`[,;\\s]${esc}=JSON\\.parse\\((['\`"])`).exec(t);
  if (json) {
    const q = json[1];
    const st = json.index + json[0].length;
    let e = st;
    while (e < t.length && t[e] !== q) {
      if (t[e] === '\\') {
        e++;
      }
      e++;
    }
    // eslint-disable-next-line no-new-func
    const text = Function(`return ${q}${t.slice(st, e)}${q}`)() as string;
    return JSON.parse(text);
  }
  const lit = new RegExp(`[,;\\s]${esc}=\\{`).exec(t);
  if (!lit) {
    return undefined;
  }
  const st = lit.index + lit[0].length - 1;
  // eslint-disable-next-line no-new-func
  return Function(`return ${t.slice(st, objectEnd(t, st) + 1)}`)();
}

function flatten(o: unknown, prefix = '', out: FlatDict = {}): FlatDict {
  for (const [k, v] of Object.entries((o as Record<string, unknown>) ?? {})) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object') {
      flatten(v, key, out);
    } else if (v !== undefined && v !== null) {
      out[key] = String(v);
    }
  }
  return out;
}

/**
 * بيقرا القاموسين من ملف الـ JS الرئيسي للأدمن.
 * الجذر بيبان في الكود كده: {common:TM,pages:AM,...,metadata:VM} مرة للإنجليزي ومرة للعربي.
 */
export function parseDictionaries(bundle: string): { en: FlatDict; ar: FlatDict } {
  const roots = [
    ...bundle.matchAll(/\{(?:[A-Za-z_$][\w$]*:[A-Za-z_$][\w$]*,){5,}metadata:[A-Za-z_$][\w$]*\}/g),
  ].map((m) => m[0]);
  if (roots.length < 2) {
    throw new Error(`Could not find the en/ar translation roots in the admin bundle (found ${roots.length})`);
  }
  const dicts = roots.slice(0, 2).map((root) => {
    const nested: Record<string, unknown> = {};
    for (const pair of root.slice(1, -1).split(',')) {
      const [ns, v] = pair.split(':');
      try {
        nested[ns] = readNamespace(bundle, v);
      } catch {
        nested[ns] = undefined;
      }
    }
    return flatten(nested);
  });
  // أول جذر = الإنجليزي (بنتأكد بنص معروف)
  const [a, b] = dicts;
  const aIsEn = /^[\x00-\x7F]*$/.test(a['common.save'] ?? a['common.cancel'] ?? 'x');
  return aIsEn ? { en: a, ar: b } : { en: b, ar: a };
}

/** بيلاقي رابط ملف الـ JS الرئيسي من صفحة أدمن مفتوحة ويقرا القاموس */
export async function extractDictionaries(page: Page, request: APIRequestContext): Promise<Dictionaries> {
  const src = await page.evaluate(() => {
    const s = Array.from(document.querySelectorAll('script[src]'))
      .map((e) => (e as HTMLScriptElement).src)
      .find((u) => /\/assets\/index-[^/]+\.js/.test(u));
    return s ?? '';
  });
  if (!src) {
    throw new Error('Admin main bundle (/assets/index-*.js) not found on the page');
  }
  const bundle = await (await request.get(src)).text();
  return { bundle: src, ...parseDictionaries(bundle) };
}

export function saveDictionaries(d: Dictionaries): void {
  fs.mkdirSync(path.dirname(ADMIN_I18N_FILE), { recursive: true });
  fs.writeFileSync(ADMIN_I18N_FILE, JSON.stringify(d));
}

// ===================== bi(): نص بالإنجليزي ← يطابق اللغتين =====================

let cache: Dictionaries | null | undefined;
export function dictionaries(): Dictionaries | null {
  if (cache === undefined) {
    cache = fs.existsSync(ADMIN_I18N_FILE)
      ? (JSON.parse(fs.readFileSync(ADMIN_I18N_FILE, 'utf8')) as Dictionaries)
      : null;
  }
  return cache;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** الترجمات العربي لنص إنجليزي (ممكن أكتر من واحدة لو النص متكرر في أكتر من مكان) */
export function arabicOf(en: string, contains = false): string[] {
  const d = dictionaries();
  if (!d) {
    return [];
  }
  const keys = Object.keys(d.en).filter((k) => (contains ? d.en[k].includes(en) : d.en[k] === en));
  return [...new Set(keys.map((k) => d.ar[k]).filter((v): v is string => !!v))];
}

/**
 * bi('Save') ← /^(Save|حفظ)$/   –  bi('Back to List', { exact: false }) ← /(Back to List|العودة إلى القائمة)/
 * contains: النص الإنجليزي جزء من جملة أطول (مثلاً 'will not enter the system') ← بنحط الجملة العربي كاملة.
 * لو النص مش في القاموس بيرجّع الإنجليزي بس (والتست هيبان إنه محتاج ترجمة).
 * extra: ترجمات زيادة بإيدنا لنصوص مش في القاموس.
 */
export function bi(en: string, opts: { exact?: boolean; contains?: boolean; extra?: string[] } = {}): RegExp {
  const exact = opts.exact ?? !opts.contains;
  // {{name}} في الترجمة = قيمة متغيّرة ← أي نص
  const all = [en, ...arabicOf(en, opts.contains), ...(opts.extra ?? [])]
    .map((v) => escapeRe(v).replace(/\\\{\\\{[^}]*\\\}\\\}/g, '.+?'))
    .join('|');
  return new RegExp(exact ? `^\\s*(${all})\\s*$` : `(${all})`);
}

/** RegExp بيطابق أي نص من النصوص دي في اللغتين (مثلاً زرار Save أو Update) */
export function biAny(...en: string[]): RegExp {
  return new RegExp(en.map((e) => bi(e).source).join('|'));
}

/**
 * بيقرا الحالة من نص (صف جدول مثلاً) ويرجّعها بالإنجليزي في اللغتين:
 * statusFrom('… غير نشط …', ['Active', 'Inactive']) ← 'Inactive'
 * (بيجرّب الترجمات الأطول الأول عشان "غير نشط" فيها "نشط")
 */
export function statusFrom(text: string, statuses: string[]): string {
  const cands = statuses.flatMap((en) => [en, ...arabicOf(en)].map((v) => ({ en, v })));
  cands.sort((a, b) => b.v.length - a.v.length);
  return cands.find((c) => text.includes(c.v))?.en ?? '';
}

/** قيمة حسب لغة الرن – للداتا اللي جاية من السيرفر مترجمة (أسامي دول، أنواع نشاط، مدن) */
export function L(en: string, ar: string): string {
  return ADMIN_LANG === 'ar' ? ar : en;
}

/** أسامي الداتا زي ما بتظهر في الأدمن في كل لغة */
export const DATA = {
  egypt: { en: 'Egypt', ar: 'مصر' },
  saudi: { en: 'Saudi Arabia', ar: 'المملكة العربية السعودية' },
  uae: { en: 'United Arab Emirates', ar: 'دولة الإمارات العربية المتحدة' },
  beautySalon: { en: 'Beauty Salon', ar: 'صالون تجميل' },
  riyadh: { en: 'Riyadh', ar: 'الرياض' },
} as const;

/** RegExp للاسم في اللغتين (مثلاً /Egypt|مصر/) */
export function both(d: { en: string; ar: string }): RegExp {
  return new RegExp(`${escapeRe(d.en)}|${escapeRe(d.ar)}`);
}

/** النص بلغة الرن الحالية (للمقارنة بالظبط) */
export function tr(en: string): string {
  return ADMIN_LANG === 'ar' ? (arabicOf(en)[0] ?? en) : en;
}
