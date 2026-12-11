# Safba Platform

این پروژه نسخه بازطراحی‌شده فایل HTML سافبا است: وب عمومی فارسی و راست‌به‌چپ، API، دیتابیس PostgreSQL، پنل مدیریت و Android Native WebView.

## اجرا

```powershell
cd C:\Users\elect\Documents\Codex\2026-07-07\ld\outputs\safba-platform
npm start
```

سایت عمومی: `http://localhost:3000`

پنل مدیریت: `http://localhost:3000/admin.html`

ورود و عضویت کاربران: `http://localhost:3000/account.html`

ورود پیش‌فرض:

- نام کاربری: `admin`
- رمز عبور: `admin12345`

در سرور واقعی حتماً `SESSION_SECRET` را تنظیم کنید و رمز مدیر را تغییر دهید.

برای فعال شدن پاسخ‌گویی هوش مصنوعی آروان‌کلاد، Endpoint اختصاصی ساخته‌شده در پنل AIaaS را در `.env` قرار دهید:

```env
ARVAN_AI_API_URL=https://...
ARVAN_AI_API_KEY=...
ARVAN_AI_MODEL=...
```

اگر این مقادیر تنظیم نشده باشند، ربات فقط از متن مرتبط پایگاه دانش بارگذاری‌شده در پنل مدیریت پاسخ کنترل‌شده می‌دهد.

برای اتصال رمز یکبار مصرف به سرویس SOAP مرکز پیامک میهن، مقادیر زیر را فقط در فایل `.env` سرور تنظیم کنید:

```env
SMS_PROVIDER=soap
SMS_SOAP_URL=https://www.mihansmscenter.com/webservice/index.php
SMS_SOAP_USERNAME=...
SMS_SOAP_PASSWORD=...
SMS_SOAP_FROM=...
SMS_SOAP_ACTION=send
SMS_SOAP_NAMESPACE=http://www.mihansmscenter.com/webservice/
SMS_SOAP_ACTION_HEADER=http://www.mihansmscenter.com/webservice/#send
SMS_SOAP_TIMEOUT_MS=15000
```

سرویس با SOAP 1.1 و متد `send` فراخوانی می‌شود و پاسخ تنها در صورت دریافت `status=0` موفق در نظر گرفته می‌شود. برای آزمون محلی می‌توان `OTP_TEST_MODE=true` و `NODE_ENV=development` را تنظیم کرد؛ کد آزمایشی در محیط production هرگز بازگردانده نمی‌شود. حالت webhook قبلی نیز با `SMS_PROVIDER=webhook`، `SMS_API_URL` و `SMS_API_KEY` همچنان پشتیبانی می‌شود.

## مقایسه رابط‌های کاربری

- رابط فعلی در `/` بدون تغییر باقی مانده است.
- رابط جایگزین، با طرح فایل مرجع `safba-new-ui.html`، در `/new/` است. حساب در `/new/account.html` و صفحات تکمیلی در `/new/details.html` همچنان در دسترس‌اند.
- فایل‌های رابط جایگزین در `frontend/public/new` هستند؛ ساخت آیکون‌های Lucide در فرمان build فرانت‌اند انجام می‌شود.
- محاسبات، مشاوره، چت، مقررات، مجوز و حساب کاربری از همان API و دیتابیس مشترک استفاده می‌کنند. این رابط دیتابیس جدا یا داده نمایشی در محیط اجرا ندارد.
- برای مشاهده محلی، `npm run dev --prefix frontend` و سپس `http://localhost:5173/new/index.html` را باز کنید. درخواست‌های API در محیط توسعه به `API_PROXY_TARGET` (پیش‌فرض `https://safba.ir`) فرستاده می‌شوند.

## امکانات پیاده‌سازی‌شده

- ثبت فرم مشاوره در دیتابیس به جای Google Form
- محاسبه صرفه‌جویی در API سرور
- ضرایب قابل تغییر از پنل مدیریت: نرخ عادی، اوج و کم‌باری
- مشاهده فرم‌های تکمیل‌شده، وضعیت پیگیری و یادداشت مدیر
- چت آنلاین سایت با ثبت شماره موبایل، پایگاه دانش قابل بارگذاری و تاریخچه قابل دانلود
- ورود و عضویت کاربران با OTP، نشست امن و مدیریت فعال/غیرفعال‌سازی کاربران
- ذخیره تصویر قبض به صورت فایل در `data/uploads`
- رابط عمومی responsive، فارسی و RTL
- آماده اتصال Android از طریق API یا WebView

## استقرار پیشنهادی

برای MVP می‌توانید این برنامه را پشت Nginx و با PM2 اجرا کنید:

```powershell
$env:PORT=3000
$env:SESSION_SECRET="a-long-random-production-secret"
npm start
```

داده‌های فرم‌ها، کاربران، تنظیمات و اسناد در PostgreSQL نگهداری می‌شوند.
