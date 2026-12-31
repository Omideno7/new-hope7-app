# نقشهٔ راه واحد نسخهٔ جدید New Hope 7

**مرجع جاری پروژه — ۳۱ دسامبر ۲۰۲۶ / 2026-12-31.** این فایل، جایگزین برنامهٔ قدیمی همین مسیر است؛ سابقهٔ آن در Git محفوظ است. هر عامل توسعه ابتدا این فایل، `AGENTS.md`، `docs/DEVELOPMENT_WORKFLOW.md` و گزارش‌های مرتبط را بخواند و وضعیت همین فایل را به‌روز کند. شمارهٔ نسخهٔ انتشار نهایی پس از QA تعیین می‌شود.

## ۱. مرجع قطعی و نظم تغییرات

- مخزن: `Omideno7/new-hope7-app`؛ **فقط `develop`** برای کدنویسی و تست. هیچ branch/PR یا نسخهٔ موازی جدید ایجاد نشود. ابتدای هر مرحله fetch، بررسی branch، SHA، upstream و وضعیت هم‌زمانی؛ فایل‌های فعلی اصلاح شوند، نه اینکه یک اپ موازی از فایل‌های قدیمی ساخته شود.
- نقطهٔ شروع تأییدشده: `3316844795eaeb1d4c772ef97045dce8d0cf24cf` روی develop، ۱۰۵ commit جلوتر از `main` (`15af811f78a17a0881c13171311e7ade6bc390f4`)، بدون عقب‌ماندگی از main. [Validate Develop #176](https://github.com/Omideno7/new-hope7-app/actions/runs/39128250551) در همین head موفق بوده است. این شاهد، جایگزین تست مجدد نسخهٔ جدید نیست.
- `main` فقط انتشار تأییدشده است. بدون تأیید صریح صاحب پروژه: نه merge/deploy/upload Store، نه تغییر Supabase Production/مهاجرت/فعال‌سازی provider یا صدور مدرک واقعی، نه پاک‌کردن داده‌های کاربر. آزمون‌ها با دادهٔ مصنوعی/محیط جدا؛ محافظ‌های امنیتی و تست‌های تاریخی حفظ شوند.
- نسخهٔ عمومی هر دو فروشگاه در بررسی روز جاری 2.5.0 است؛ منبع 2.5.1 RTL در Git محفوظ است، انتشار عمومی آن تأیید نشده. تصویر TestFlight صاحب پروژه، نسخهٔ نصب‌شدهٔ QA 2.5.0 (25001)، تاریخ 5 Oct 2026، انقضای 3 Jan 2027 ساعت 03:20 Zagreb و سازگاری Apple Watch را تأیید می‌کند. منبع آرشیو payload: `b62085749c41c21b9ca346a8439e80d065a3fd10`؛ در مقایسه با `0cb8fc2b` از 388 blob آرشیو، 294 یکسان، 74 تغییر و 20 غایب، به‌علاوه 700 مسیر جدید عمدتاً شامل کد/مستندات/تست. استخراج مستقیم binary گوشی انجام نشده است. از شمارهٔ Store برای حدس SHA فایل نصب‌شده استفاده نکنیم. پروژه‌های بومی اصلی iOS/Android در checkout فعلی موجود نیستند؛ مک آفلاین است. برای build آزمایشی به wrapper صحیح و ابزارهای واقعی نیاز داریم، نه بازسازی بی‌حساب از branch قدیمی.

### بررسی شاخه‌های قبلی (fetch واقعی ۳۱ دسامبر)

| شاخه / SHA | تعداد commit اختصاصی develop / شاخه | تصمیم |
|---|---:|---|
| `main` 15af811f | 105 / 0 | تولید، بدون تغییر |
| `codex/document-studio-regression-qa` 822b7062 | 200 / 6 | مفهوم Studio V2 در Wave5 روی develop بازسازی و آزموده شده؛ PR #240 پیش‌نویس؛ فعال‌سازی واقعی و QA هنوز باز است. |
| `codex/web-mobile-parity-safe-v573` a4c2ca0e | 200 / 9 | هندسه، منو، viewer و Notes در Wave6/7 و Batch2 بر اساس کد فعلی بازسازی شده؛ PR #241 پیش‌نویس، تست واقعی هنوز لازم. |
| `feature/final-qa-v2500-20261004` 374b9bfe | 328 / 172 | تاریخچهٔ QA، native و بهبودهای قبلی؛ گزارش‌های Wave6/7 مرور رفتار و جایگزینی ایمن را ثبت کرده‌اند. نسخهٔ کامل قدیمی نباید merge شود. |
| `feature/watchos-v2500-20261004` 8a580862 | 328 / 108 | PR #106 مرجع قدیمی. Watch عمومی امن در develop موجود است؛ پخش مستقیم خام قدیمی ناامن است و نباید احیا شود. کنترل صوت از طریق companion مجاز طراحی شود. |
| `optimize-supabase-disk-io-20261102` 57a7b61a | 105 / 4 | PR #247: دو فایل، کاهش درخواست Library. develop خود dedup، کش متادیتای عمومی دو دقیقه و توقف polling پس‌زمینه دارد؛ TTL شش‌دقیقه‌ای restricted در patch قدیمی با انقضای فعلی ۳۵ ثانیه ناسازگار است. **بدون بازطراحی و تست مجوزها وارد نشود.** |

شواهد تطبیق دقیق رفتارهای قدیمی: `docs/qa/WAVE5_DOCUMENT_STUDIO_BRANCH_CONVERGENCE.md`، `WAVE6_HISTORICAL_UI_CONVERGENCE.md`، `WAVE7_HISTORICAL_PLATFORM_CONVERGENCE.md`. باقی‌ماندهٔ خاص هر شاخه باید قبل از اصلاح همان قسمت بررسی شود؛ این جدول به معنی ادغام همهٔ commitهای قدیمی یا تأیید تمام قابلیت‌ها نیست. هیچ شاخه‌ای حذف یا ادغام نشد.

## ۲. فهرست واحد کارها / ترتیب تکمیل

### مرحله ۱ ـ دما، باتری، سرعت و هزینه (اولویت فوری)

- [ ] ثبت baseline واقعی مصرف CPU/RAM، timers/observers، درخواست‌ها و حجم انتقال به تفکیک Home، Bible، audio شروع/پخش/توقف، Library، School، Inbox و hidden/background/شارژ؛ هیچ دادهٔ واقعی کاربر یا analytics جدید جمع‌آوری نشود. تعویض صفحه و account و offline→online نیز تست شود.
- [ ] شناسایی و اصلاح کار تکراری، انیمیشن دائمی، پردازش پس‌زمینه غیرضروری، callback یا subscription نشت‌کننده و refresh/polling زائد؛ پخش صوت هنگام قفل صفحه و اعلان‌های موردنیاز حفظ شوند. مقایسهٔ قبل/بعد؛ آزمون انرژی/حرارت واقعی iPhone و Android الزامی.
- [ ] PR #247 را با کد فعلی تطبیق دهیم؛ بهینه‌سازی عمومی، درخواست هم‌زمان، lazy pagination و cache محتوای مجاز بدون تضعیف RLS/سرور/UID یا زمان انقضای داده محدود. با مقیاس کاربران، هزینهٔ DB/IO/Storage/egress اندازه‌گیری شود؛ ادعای صفر هزینه یا نیازنداشتن همیشگی به ارتقا نکنیم. وضعیت قبض Pro جداگانه پیگیری شود.
- [ ] بررسی سرعت شروع صوت، retry/seek/queue/background/lock/Bluetooth و حفظ فایل دانلودشده/اطلاعات هنگام ارتقا. داده‌های حساس و مجوزهای دسترسی فقط سرور؛ cache محلی امن و bounded. دو بار نمایش/ذخیرهٔ Note به‌طور canonical و غیرمخرب حل شود.

### مرحله ۲ ـ مدرسه، مدارک و امنیت

- [ ] سه بار مردودی هر امتحان درس یا امتحان نهایی ⇒ پایان چرخه و امکان شروع صریح از اول با همان حساب و Student ID، بدون حذف سابقه، با همان شناسه و شمارش و نمره‌گذاری server-authoritative/idempotent. تصادفی‌سازی مناسب پرسش‌ها و ترتیب، بررسی شباهت قابل توجه تکالیف با درس و تکالیف گذشته با بازبینی انسانی؛ صرف copy/paste تقلب محسوب نشود، clipboard نامرتبط ضبط نشود و دسترس‌پذیری حفظ شود. در حال توسعه: candidate مستقل SQL با بودجهٔ هر درس/کلاس و نهایی روی همان v580؛ UI سه‌زبانه، تست سازگاری و staging/concurrent QA پیش از فعال‌سازی باقی است. نمرات، تکالیف و مدارک قبلی محفوظ.
- [ ] تکمیل Studio V2، پیش‌نمایش، PDF/QR/Print، تحویل به My Documents با UID صحیح و کنترل Owner/delegate. صدور واقعی فقط بعد از preflight و staging و تأیید مستقل.
- [ ] تست شماره دانشجویی، ادمین فقط با مجوز، پروفایل، RTL یادداشت‌ها، اعلان واقعی foreground/background/closed، offline و آخرین ذخیره پس از قطع اتصال/OS kill. نیازمندی امنیتی و سازگاری clientهای قدیم محفوظ.

### مرحله ۳ ـ iPhone Duo، Fold8، iPad و طراحی

- [ ] حالت بسته/open/half-fold و rotation/keyboard/split-view، native safe area/inset، هدر و نوار پایین جمع‌وجور بدون سفیدی اضافی بالا و پایین، safe-area هم‌رنگ تم و بدون پوشاندن status/home indicator؛ صفحهٔ بزرگ از کل فضا استفاده کند. در گوشی معمولی منوی پایین و در عرض مناسب rail/دو ستون؛ هیچ fixed device-only width.
- [ ] Audio در FA: دسته‌بندی سمت راست و **فهرست کامل موعظه‌ها سمت چپ، اسکرول مستقل**؛ EN/HR جهت متناسب. فهرست، پلیر، کتاب‌مقدس+یادداشت، درس+تکلیف، حفظ route/پخش/متن در folding و resuming. تست physical علاوه بر viewport.
- [ ] تجربهٔ iPhone Duo (native split view، posture، Pencil در صورت سازگاری) و Android (Fold8 و دیگر Foldهای سازگار، posture/hinge/multiwindow). ماتریس دستگاه‌های واقعی و تست روی گوشی‌های عادی برای عدم regression.
- [ ] تم‌های واقعاً متمایز، نه صرفاً تغییر رنگ: شیشه‌ای/طلایی/آسمان شب/زمردی و کاغذ گرم مطالعه؛ texture و gradient سبک، شکل/عمق سطح و افکت ورود و انتخاب کوتاه و متنوع، کنتراست FA/EN/HR و حالت تاریک، Reduce Motion و حالت کم‌مصرف، بدون GPU loop دائمی و بدون افزایش هزینهٔ سرور.

- [ ] تجربه MacBook و iMac: [فهرست App Store](https://apps.apple.com/us/app/new-hope-7-bible-prayer/id6803187205) فعلاً M1+ و macOS 12+ را ذکر می‌کند، ولی Not verified for macOS. پنجره قابل تغییر اندازه/fullscreen، sidebar، mouse/trackpad و کیبورد/shortcuts، focus و منوها، audio/offline/print/privacy. بررسی wrapper و [Apple-silicon iOS-on-Mac](https://developer.apple.com/documentation/apple-silicon/running-your-ios-apps-in-macos) یا Mac Catalyst در صورت سازگاری؛ Intel جداگانه بررسی شود. تست فیزیکی قبل از ادعای نصب و تغییر Store فقط با تأیید.

### مرحله ۴ ـ محتوای جدید و مدیریت

- [ ] لیست موعظه‌ها فیلتر دقیق زبان فعال اپ FA/EN/HR؛ زبان و کاور مستقل هر موعظه در Admin. کاورهای فارسی موجود حفظ و EN/HR پس از آماده‌شدن قابلیت اضافه شوند. فیلتر در دسته‌بندی، جست‌وجو، queue و deep link هم consistent باشد؛ منبع عمومی فقط محتوای منتشرشده و مجاز، برای مهمان بدون ثبت‌نام اجباری؛ مسیر streaming/download محدود و مجاز. School/Library اعضا و اطلاعات شخصی/ادمین همچنان حفاظت شوند؛ bucket یا جدول خصوصی عمومی نشود.
- [ ] مجله دیجیتال ماهانه بدون قفل و حساب برای عموم؛ **فقط FA/EN/HR** در اپ، بدون دستکاری پنج زبان وب‌سایت؛ ماه/سال/زبان، PDF اصلی با کیفیت و صفحه‌بندی دقیق طراحی، pagination، zoom، کنترل‌های دسترس‌پذیر و دانلود/مطالعه آفلاین مجاز؛ بدون OCR/reflow یا تبدیل کم‌کیفیت. از فایل‌های مجاز سایت omideno7church.com پس از تطبیق byte/hash استفاده شود تا upload تکراری لازم نباشد. دسامبر 2026 هر سه زبان دریافت شده؛ ژانویه 2027 FA/EN، HR هنوز دریافت نشده. کرواتی دسامبر دو نسخه احتمالی تکراری، hash پیش از dedup بررسی شود. داده و دسترسی School/Library تغییر نکند.
- [ ] مجموعه پیام روزانه و اعلام ایمان یک‌ساله پس از دریافت فایل واقعی (PDFهای مجلات، دادهٔ روزانه نیستند). در پیام روزانه فقط عنوان مستقل «پژواک حقایق» حذف شود؛ اصل متن/ترتیب/تاریخ‌ها دست‌نخورده، UTF-8/RTL، تاریخ محلی month/day و چرخهٔ دوباره از 1 Jan، رفتار Feb29 صریح و بدون متن ساختگی. پنل مدیریت احرازشده برای آپلود سالانه، preview/validator کامل بودن و duplicate، نسخه‌بندی immutable و manifest، انتشار atomic پس از تأیید، rollback و cache محدود آخرین نسخه آفلاین؛ بدون نیاز به Store release جدید. اعلان ایمان ثابت، حفظ کامل متن، بدون تغییر سالانه. نه انتشار عمومی/Production قبل از تأیید و نه جایگزین‌کردن فایل قدیمی نامطمئن.

- [ ] تکمیل offline: کتاب مقدس، پیام روزانه و اعلام ایمان، صوت و مجلات دانلودشدهٔ مجاز و پیش‌نویس/یادداشت محلی؛ اندازهٔ دانلود، سقف ذخیره، sync مطمئن پس از اتصال، جداسازی UID و dedup. امتحان، نمرهٔ رسمی و تغییر مجوز محتوای محدود online بمانند.

### مرحله ۵ ـ ساعت هوشمند

- [ ] Apple Watch و Wear OS سازگار (Samsung Galaxy Watch و سایر مدل‌های دارای پشتیبانی): کنترل play/pause/seek/prev/next از companion، تقویم مسیحی، Daily Word/Confession، مطالب و برکت‌های مجاز، اعلان و متن کامل در صورت امکان، هماهنگی وضعیت با گوشی. بدون raw private URL یا JWT بلندمدت روی ساعت. بررسی حقیقی SDK و device؛ وعده پشتیبانی از همهٔ ساعت‌ها بدون اثبات داده نشود.

### مرحله ۶ ـ build و تحویل

- [ ] سیاست‌های جدید Apple/Google در هر مرحله و پیش از ارسال: [Apple review](https://developer.apple.com/app-store/review/guidelines/) (2.4.2 حرارت/مصرف، 5.1.1(v) عدم login غیرضروری و حذف حساب، 1.2 moderation/report/block، 4.2 قابلیت واقعی، privacy manifest و SDK/rights/age rating)؛ [Google target API](https://developer.android.com/google/play/requirements/target-sdk) API36 گوشی/API35 Wear، [16 KB](https://developer.android.com/guide/practices/page-sizes)، Data Safety/حذف حساب در اپ و وب، permissions/UGC/حقوق محتوا/Android Vitals. [Apple SDK](https://developer.apple.com/app-store/submitting/) در زمان انتشار مجدداً بررسی شود؛ الزام SDK27 از آوریل 2027. اعلامیه‌های Shared Location و Dating/Relationships در App Store Connect تا 12 Jan 2027 بررسی و براساس واقعیت تکمیل شوند.

- [ ] ساخت یک QA از **exact develop SHA** با wrapper فعلی صحیح و ابزارهای Xcode/Android پس از آماده‌شدن نسخه؛ نصب آزمایشی TestFlight/Android، ماتریس iPhone عادی/Duo/iPad/Fold8/Android/Watch/MacBook/iMac/Web؛ اندازه‌گیری انرژی و دما در دستگاه واقعی. نام QA فقط برای build تست، نام عرضه‌شده دقیقاً New Hope 7 (یا ترجمهٔ مورد تأیید کاربر) بدون QA/Test؛ ID/signing اصلی بدون تغییر.
- [ ] تمام regressionهای خودکار + تست واقعی + تأیید صاحب پروژه؛ سپس integration به main و ساخت iOS/Android/Web از **یک SHA مصوب**. بدون پاک‌کردن اپ کاربران/داده یا تغییر production قبل از مجوز. ثبت Build، SHA، hash فایل‌ها و نتیجهٔ نصب/QA در همین فایل و Release Provenance.

## ۳. سجل اجرای مراحل — یک مرجع، به ترتیب

### 2026-12-31: شروع و تطبیق شاخه‌ها

- DONE: fetch و checkout واقعی develop؛ ۷ head، جهت اختلاف همه، و گزارش‌های تطبیق قبلی بررسی شد. Validate Develop #176 روی SHA اولیه موفق است.
- DONE: اجرای محلی `verify-batch4-safety.py` (با `PYTHONDONTWRITEBYTECODE=1`) و `verify-performance-wave1.cjs` موفق؛ checkpoint مهاجرت 42/42 مطابقت و 2 pending **اعمال‌نشده**. این baseline برای fixtureهای امنیت، dedup، توقف polling و UID است، نه اندازه‌گیری دستگاه واقعی.
- BLOCKED_TOOLCHAIN (browser benchmark محلی): Chromium executable در محیط موجود نیست، دانلود رسمی Playwright پاسخ 403 داد. از GitHub Validate Develop برای مرورگر و از دستگاه واقعی برای native thermal/energy استفاده شود؛ نتیجهٔ مصرف باتری هنوز UNKNOWN. هیچ تغییر runtime در این checkpoint صورت نگرفته است.
- NEXT: اندازه‌گیری دقیق مرحله ۱، با regression کوچک و commit عادی روی develop. برای هر تغییر runtime جدید، scope و hash جدید را **مستقلاً** ثبت/تست کنیم؛ گرین کردن CI از طریق حذف یا تضعیف assertion ممنوع است. سپس مراحل ۲–۶ به‌ترتیب؛ چند عامل هم‌زمان فایل‌های وابسته را ویرایش نکنند.
- درخواست صاحب پروژه: نسخهٔ دقیق نصب‌شده روی iPhone/QA را از iPhone Storage or TestFlight و Build مشخص کند. تست فیزیکی مک/گوشی بعد از اتصال؛ داده‌های موجود پاک نشود.

### 2026-12-31: آغاز مرحله ۱

- PASS: [Validate Develop #178](https://github.com/Omideno7/new-hope7-app/actions/runs/53032917795) برای `0cb8fc2b507c2e3764c002d84b81d95c5271448c`؛ synthetic 60s visible/hidden و پخش صوت بدون درخواست اضافی؛ 8 interval فعال، 144 callback طی 62 ثانیه بعد از reconnect. این اندازه‌گیری مرورگر/fixture، نه انرژی native واقعی است.
- اصلاح هدفمند فرم ثبت‌نام: DOM writeهای یکسان دوباره انجام نمی‌شوند تا چرخهٔ MutationObserver/timeout خودتحریک متوقف شود؛ polling UI در پس‌زمینه متوقف، در بازگشت فعال می‌شود. هیچ تغییر در validation، ثبت درخواست، دسترسی، RLS یا دادهٔ کاربر. PASS آزمون مقایسه‌ای قطعی: 30 اسکن UI با وضعیت یکسان، 90 DOM write در baseline و صفر پس از اصلاح؛ تغییر رمز/زبان و توقف/بازگشت interval و عدم درخواست شبکه تأیید شد. تست‌های محلی Batch4، Batch3B/3A، School، Wave8 و performance-wave1 موفق؛ CI #179 در import مسیر namespace مربوط به تست offline متوقف شد؛ import مستقل و package هر دو اصلاح شدند، آزمون‌های offline و scope مجدد اجرا می‌شوند. CI کامل نسخهٔ جدید و تست فیزیکی هنوز لازم است. مرحله هنوز تکمیل نهایی نشده است.

### 2026-12-31: مرحله ۱ ـ اصلاح دوم Library

- PASS: تمامی مراحل [Validate Develop #180](https://github.com/Omideno7/new-hope7-app/actions/runs/53041648980) روی `87f359035fc7a554fb8bb6e7eefe7aba887d6743`؛ رفع چرخهٔ فرم ثبت‌نام و اجرای gateهای تاریخی تأیید شد.
- در reader کتاب، label فایل اصلی هر بار دوباره نوشته می‌شد؛ MutationObserver می‌توانست خود را تحریک کند. اسکن دوره‌ای چهارثانیه‌ای حتی خارج از Library و هنگام hidden فعال بود، و شکست refresh قبل از ثبت زمان آخرین تلاش، امکان درخواست تکراری داشت. اصلاح: label فقط در تغییر واقعی، اسکن فقط route دارای tile و هنگام visible، محدودیت retry خودکار همچنان 15s حتی در شکست، بدون تغییر TTL 35s restricted، RLS، احراز هویت، بازکردن مستقیم فایل یا refresh اجباری.
- PASS fixture مقایسه‌ای: 30 write تکراری → 0؛ 6 refresh ناموفق پشت‌سرهم → 1 در پنجره 15s؛ سه زبان و بازگشت از background، دسترسی مستقیم و حذف دکمه هنگام revocation حفظ شد. این شمارش آزمون ایزوله است، نه آمار واقعی Supabase یا اندازه‌گیری باتری. بازبینی CI دقیق SHA جدید و QA فیزیکی لازم است.

### 2027-01-01: مرحله ۱ ـ تأیید اولیه، شروع مرحله ۲

- PASS [Validate Develop #181](https://github.com/Omideno7/new-hope7-app/actions/runs/53048584077) برای `7ba8ac38b2395cf7aaa5d3c4cd4fb129b6fa458a` تمام gateها. Browser 60s visible/hidden/audio idle صفر درخواست اضافی؛ 143 interval callback در پنجره 62s در fixture reconnect. صرفه‌جویی واقعی باتری/دما/هزینهٔ live هنوز نیازمند QA فیزیکی و دادهٔ واقعی است؛ به این دلیل توسعهٔ سایر قابلیت‌ها متوقف نمی‌شود.
- شروع School: `supabase/review/school-progression-v580/retry-policy.sql` فقط candidate review روی v580 اعمال‌نشده، تولید قطعی از منبع canonical؛ existing migration و 42 checkpoint بدون تغییر؛ هیچ SQL روی Production اجرا نشده. هر درس و کلاس در Foundation School بودجه مستقل سه مردودی در همان cycle/UID/lesson-code؛ آزمون جایگزین با ID متفاوت شمارش را صفر نمی‌کند، تکرار request_id تلاش جدید مصرف نمی‌کند، سومین مردودی مسیر restart را باز می‌کند، چهارم و دور زدن با آزمون دیگر رد می‌شود. بودجه نهایی و owner-approved overrides قبلی مستقل، کاربر همان حساب و Student ID دارد؛ سابقه immutable. PGlite محلی آزمون واقعی SQL روی کاربران مصنوعی: PASS، از جمله سه مردودی نهایی و درس/کلاس، restart، UID/anon، تاریخچه، pass قبل از سه و replay. UI سه‌زبانهٔ جدید، گزارش/کنترل ادمین، بررسی تشابه تکالیف، آزمون هم‌زمان چند اتصال و rollout سازگار هنوز باقی است. Candidate هیچ وقت در Production بدون staging و تأیید فعال نشود.

### تاریخچهٔ قبلی

نقشهٔ راه قدیمی در commit `12749a99` همین فایل برای اپوکریفا، پلن‌های روحانی، کتابخانه، مدرسه و حساب‌ها، Android quality و Restore Credentials حفظ شده است. این موارد به‌عنوان قابلیت‌های موجود/کارهای آینده در صورت نیاز جداگانه بازبینی می‌شوند، نه با ایجاد دوباره شاخه‌های قدیمی یا جایگزینی کل برنامه. سیاست canonical branch بالا حاکم است.
