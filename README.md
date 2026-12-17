رَسمه — Cloudflare Worker
این بسته دقیقاً با الگوی استقرار پروژه زنگ‌یار آماده شده است: فایل ZIP در ریشه مخزن GitHub قرار می‌گیرد و Builder آن را استخراج، آزمایش و روی Cloudflare منتشر می‌نماید.
فایل‌ها
index.js: کد اصلی Worker
engine و تنظیمات API در همین Worker پیاده‌سازی شده‌اند.
config.json: نام و نسخه سرویس
package.json: وابستگی‌ها و فرمان‌ها
wrangler.toml: تنظیمات Worker و اتصال D1
migrations/: ساخت جداول D1
tests/: آزمون‌های اولیه
.github/workflows/builder.yml: فایل Builder مستقل نیز همراه بسته ارائه می‌شود.
نکته قبل از اجرا
در wrangler.toml مقدار database_id را با شناسه واقعی D1 جایگزین کنید. دیتابیس D1 با نام rasmeh-db را در حساب Cloudflare ایجاد کنید. سپس migration را یک‌بار اجرا کنید:
npx wrangler d1 migrations apply rasmeh-db --remote
برای ساخت مدرسه آزمایشی در D1:
INSERT INTO schools (id, name) VALUES ('school-demo', 'مدرسه آزمایشی');
Secretها
در Cloudflare Worker مقدار ADMIN_API_TOKEN را به‌عنوان Secret ثبت کنید:
npx wrangler secret put ADMIN_API_TOKEN
در GitHub Repository Secrets نیز این دو مقدار لازم‌اند:
CLOUDFLARE_API_TOKEN
CLOUDFLARE_ACCOUNT_ID
توکن مدیریتی و توکن‌های پیام‌رسان را در ZIP یا مخزن عمومی قرار ندهید.
API فعلی
GET /health
GET /api/v1/bootstrap
GET /api/v1/students
POST /api/v1/students
GET /api/v1/settings
POST /api/v1/settings
GET /api/v1/bots/status
مسیرهای API به Authorization: Bearer ... و x-school-id نیاز دارند.
محدودیت‌های صریح این نسخه
این نسخه زیرساخت اولیه Cloudflare و D1 است؛ هنوز نسخه کامل عملیاتی رَسمه نیست. ورود واقعی چندکاربره، نشست‌ها و نقش‌ها، همگام‌سازی آفلاین، API همه بخش‌های اپ، و ارسال واقعی پیام از بله و روبیکا باید در مراحل بعد تکمیل و تست شوند. مسیر bot status فعلاً فقط مقصدهای ثبت‌شده را می‌خواند و پیام ارسال نمی‌کند.
