# Safba Platform

این پروژه نسخه بازطراحی‌شده فایل HTML سافبا است: وب عمومی فارسی و راست‌به‌چپ، API، دیتابیس SQLite، پنل مدیریت و اسکلت Android Native WebView.

## اجرا

```powershell
cd C:\Users\elect\Documents\Codex\2026-07-07\ld\outputs\safba-platform
npm start
```

سایت عمومی: `http://localhost:3000`

پنل مدیریت: `http://localhost:3000/admin.html`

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

## امکانات پیاده‌سازی‌شده

- ثبت فرم مشاوره در دیتابیس به جای Google Form
- محاسبه صرفه‌جویی در API سرور
- ضرایب قابل تغییر از پنل مدیریت: نرخ عادی، اوج و کم‌باری
- مشاهده فرم‌های تکمیل‌شده، وضعیت پیگیری و یادداشت مدیر
- چت آنلاین سایت با ثبت شماره موبایل، پایگاه دانش قابل بارگذاری و تاریخچه قابل دانلود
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

برای نسخه تولیدی بزرگ‌تر، SQLite را می‌توان به PostgreSQL مهاجرت داد و همین API را حفظ کرد.
