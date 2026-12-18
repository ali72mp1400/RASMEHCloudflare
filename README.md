# رسمه — Cloudflare Worker نسخه ۱.۳.۰

این مخزن شامل بسته Worker در فایل `RASMEH-Cloudflare.zip` است. گردش‌کار GitHub Actions آن را استخراج می‌کند، آزمون‌ها و migrationهای D1 را اجرا می‌کند و Worker را روی Cloudflare منتشر می‌کند.

## وضعیت قابلیت‌ها
- API مدرسه و D1
- ایجاد مدیر اولیه با `POST /api/v1/auth/setup`
- ورود کاربران با نام کاربری و گذرواژه و نشست ۳۰روزه
- آداپتور بله: ثبت webhook، شناسایی گروه با فرمان bind، فعال‌سازی مقصد و ارسال آزمایشی
- روبیکا هنوز پیاده‌سازی نشده است.
- اپ اندروید هنوز ورود شخصی، CRUD ابری کامل و همگام‌سازی آفلاین را به این API متصل نکرده است.
- اعلان‌های خودکار رویدادهای مدرسه هنوز به جریان ثبت اطلاعات متصل نشده‌اند.

## Secretهای Cloudflare
در Worker با نام `rasmeh-api` و بخش Settings → Variables and Secrets این موارد را به‌صورت Secret ثبت کنید:
- `ADMIN_API_TOKEN`
- `BALE_BOT_TOKEN`
- `BALE_WEBHOOK_SECRET` (رشته تصادفی بلند، حداقل ۳۲ کاراکتر)

هیچ‌کدام را در GitHub، ZIP یا چت منتشر نکنید.

## ساخت مدیر اولیه
پس از استقرار موفق و اجرای migrationها، فقط یک بار درخواست زیر را ارسال کنید. مقادیر داخل <> را با مقادیر خودتان جایگزین کنید:

```bash
curl -X POST "https://rasmeh-api.tbeb13852026.workers.dev/api/v1/auth/setup" \
  -H "Authorization: Bearer <ADMIN_API_TOKEN>" \
  -H "x-school-id: school-demo" \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"<STRONG_PASSWORD>","display_name":"مدیر مدرسه"}'
```

گذرواژه باید حداقل ۱۲ کاراکتر باشد. این endpoint فقط وقتی کار می‌کند که برای مدرسه هنوز مدیر ثبت نشده باشد. توکن مدیر را در اختیار هیچ‌کس قرار ندهید.

## ورود مدیر
```bash
curl -X POST "https://rasmeh-api.tbeb13852026.workers.dev/api/v1/auth/login" \
  -H "x-school-id: school-demo" \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"<STRONG_PASSWORD>"}'
```

پاسخ شامل نشست شخصی است. مقدار `token` را محرمانه نگه دارید.

## ثبت webhook بله
با توکن مدیریتی یا نشست مدیر:

```bash
curl -X POST "https://rasmeh-api.tbeb13852026.workers.dev/api/v1/bots/bale/webhook" \
  -H "Authorization: Bearer <ADMIN_API_TOKEN_OR_SESSION>" \
  -H "x-school-id: school-demo"
```

## اتصال گروه
ربات را به گروه مدرسه اضافه کنید و در گروه بفرستید:

`/rasmeh-bind school-demo`

گروه ابتدا غیرفعال ثبت می‌شود. مدیر باید شناسه مقصد برگشتی از `GET /api/v1/bots/bale/destinations` را با `POST /api/v1/bots/bale/destinations/activate` فعال کند؛ سپس ارسال آزمایشی با `POST /api/v1/bots/bale/send` ممکن است.

## API و مهاجرت
- Health: `GET /health`
- Setup: `POST /api/v1/auth/setup`
- Login: `POST /api/v1/auth/login`
- Bale webhook registration: `POST /api/v1/bots/bale/webhook`
- Bale destinations: `GET /api/v1/bots/bale/destinations`
- Activate destination: `POST /api/v1/bots/bale/destinations/activate`
- Send test: `POST /api/v1/bots/bale/send`

برای همه مسیرهای مدرسه، هدر `x-school-id` لازم است. migrationها افزایشی هستند؛ دیتابیس را حذف یا از نو ایجاد نکنید.

## آزمون و استقرار
در GitHub Actions گردش‌کار Build and Deploy RASMEH Cloudflare را بررسی کنید. سبزشدن آن نشان می‌دهد آزمون‌ها، migrationها و دستور deploy موفق بوده‌اند؛ اما ثبت webhook و دریافت پیام در گروه باید جداگانه تأیید شود.
