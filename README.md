# SPORTIX AI

نظام إدارة نادي رياضي متكامل باسم **SPORTIX AI**، لنادي **نادي سراقب الرياضي — SARAQEB SPORTING CLUB**.

## التشغيل السريع

### عبر Docker

أنشئ ملف إعداد محلياً من المثال، ثم أدخل مفتاح Django وكلمة مرور PostgreSQL عشوائيين قبل التشغيل:

```powershell
Copy-Item .env.example .env
python -c "import secrets; print(secrets.token_urlsafe(64))"
```

ضع قيمة المفتاح الناتجة في `DJANGO_SECRET_KEY`، وكلمة مرور طويلة من أحرف وأرقام فقط في `POSTGRES_PASSWORD` داخل `.env`.

```bash
docker compose up --build
```

- الواجهة: http://localhost:5173
- الموقع الرسمي العام: 
- تسجيل دخول الإدارة: http://localhost:5173/login
- نظام SPORTIX AI الإداري: http://localhost:5173/app
- API: http://localhost:8000/api/
- توثيق Swagger: http://localhost:8000/api/docs/
- لإنشاء حساب العرض التجريبي أول مرة، شغّل `python manage.py seed_demo`؛ ينشئ حساباً محدوداً بدور مدير نادٍ باسم `demo-manager` ويطبع كلمة المرور عند الإنشاء. يمكن تحديدها أو تدويرها عبر `DEMO_ADMIN_PASSWORD`.

### التطوير المحلي

```bash
cd backend
python -m pip install -r requirements.txt
python manage.py makemigrations
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

في نافذة أخرى:

```bash
cd frontend
npm install
npm run dev
```

### تطبيق Android على المحاكي

- ثبّت Android SDK Platform 36 وBuild Tools 36.0.0، وأنشئ محاكي Android وشغّله.
- شغّل Backend على المنفذ `8000`، ثم من مجلد `frontend` نفّذ:

```powershell
Set-Location frontend
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
npm install
npm run android:run
```

يبني الأمر نسخة Android تجريبية ويثبتها على المحاكي المتصل. إذا ظهرت عدة أجهزة، اعرض معرّفاتها عبر `npx cap run android --list` ثم مرّر الجهاز المطلوب، مثلاً `npm run android:run -- --target emulator-5554`. يستخدم `.env.android` العنوان `10.0.2.2` للوصول من المحاكي إلى Backend على جهاز التطوير. يستعمل Gradle مستودع Google الرسمي ثم مرآة Aliyun عند تعذر الوصول إليه. السماح باتصالات HTTP مضبوط لنسخة Debug فقط؛ استخدم عنوان API عبر HTTPS لأي نسخة إنتاجية. ملف APK التجريبي الناتج: `frontend/android/app/build/outputs/apk/debug/app-debug.apk`.

## الهيكل

- `backend/`: Django REST Framework وJWT وعزل بيانات الأندية والصلاحيات.
- `frontend/`: React وTypeScript وشريط تنقل أفقي وتصميم Glassmorphism ووضعان للثيم.
- تطبيق Android مبني عبر Capacitor، مع استخدام شعار النادي الأصلي كأيقونة التطبيق.
- الشعار الرسمي محفوظ في `frontend/public/club-logo.jpg`.
- متطلبات المنتج: [SRS](./docs/SRS.md) و[مخطط البيانات ERD](./docs/ERD.md).

## إعدادات التشغيل

- انسخ `frontend/.env.example` إلى `frontend/.env.local` لتغيير عنوان API.
- PostgreSQL يُستخدم عند ضبط `DATABASE_URL` بصيغة `postgres://user:password@host:port/database`؛ وإلا يستخدم التطوير المحلي SQLite.
- `REDIS_URL` يفعّل Redis للقنوات وCelery. بيئة Docker تتضمن PostgreSQL وRedis وCelery worker/beat.
- التسجيل العام مغلق افتراضياً. لا تفتحه إلا بعد ضبط `ALLOW_PUBLIC_REGISTRATION=1` و`PUBLIC_REGISTRATION_CLUB_ID`.
- الموقع العام متاح دون تسجيل دخول؛ المسارات الأساسية `/`, `/about`, `/news`, `/matches`, `/teams`, `/players`, `/achievements`, `/gallery`, `/contact` و`/join`. الإدارة منفصلة على `/login` و`/app`.
- يدير مسؤولو النادي محتوى الموقع من `/app/cms`. يمكن منح دور «محرر محتوى» لإنشاء المسودات وإرسالها للاعتماد؛ لا يستطيع المحرر النشر أو الحذف، وأي تعديل على مادة منشورة يعيدها للمراجعة. المدراء المخولون يعتمدونها بالنشر. تتوفر معاينة محلية قبل الحفظ.
- صندوق الطلبات يتيح حالات «جديد، قيد المراجعة، تم التواصل، مغلق» وملاحظات داخلية لا يراها الزوار. تسجل تغييرات الحالات والمحتوى وإعدادات الموقع في سجل التدقيق.
- تقويم `/app/calendar` يجمع المباريات والتدريبات المسجلة في قاعدة البيانات، ويطبق صلاحيات قراءة هذه الموارد.
- يجهز `seed_demo` أمثلة عربية وإنجليزية لكل أقسام CMS، مع مباراة ونتيجة افتراضيتين ورسالة تجريبية. تظهر لافتة واضحة على الموقع التجريبي، وتبقى مسودة اللاعب غير منشورة لغياب الموافقة. لا تُستخدم صور رياضية غير معتمدة.
- قبل تشغيل الإنتاج، عطّل حسابات النادي التجريبي بالأمر `python manage.py disable_demo_account`، وراجع محتوى العرض واستبدله ببيانات موثقة.
- نسخ قاعدة SQLite احتياطياً: `python manage.py backup_database`. الاستعادة تتطلب ملف النسخة واسماً واضحاً لتأكيد الاستبدال: `python manage.py restore_database <backup-name.sqlite3> --confirm-restore`. تُنشأ نسخة تلقائية من قاعدة البيانات الحالية قبل الاستعادة. ملفات الصور/الوسائط غير مشمولة ويجب نسخها من `MEDIA_ROOT` منفصلة. هذه الأوامر لا تدعم PostgreSQL؛ للإنتاج استخدم نسخ مزود PostgreSQL أو `pg_dump` و`pg_restore`.
- يحافظ أمر البيانات التجريبية على النادي الحقيقي ولا يغيره إلى `is_demo`، ويستخدم حساب `demo-manager` محدوداً بنطاق النادي التجريبي. في وضع التطوير يختار الموقع النادي التجريبي تلقائياً؛ إذا ضبطت `PUBLIC_SITE_CLUB_ID` يدوياً، استخدم المعرّف الذي يطبعه الأمر للعرض التجريبي.
- عند تشغيل أكثر من نادٍ، اضبط `PUBLIC_SITE_CLUB_ID` على معرّف النادي المقصود. وإلا يختار الخادم النادي الحقيقي «نادي سراقب الرياضي» خارج وضع التطوير، ولا يعرض محتوى النادي التجريبي في الإنتاج افتراضياً.
- تظهر شاشة الترحيب للإدارة فقط لمدة 2.4 ثانية مرة واحدة في جلسة التبويب، ثم تتحقق من الجلسة قبل عرض أي صفحة إدارية. للاختبار المحلي فقط يمكن تجاوزها عبر `/app?skipSplash=1` في وضع التطوير.
- عند `DJANGO_DEBUG=0` يجب توفير `DJANGO_SECRET_KEY`، وإلا يرفض Django التشغيل.
- Docker Compose يرفض كلمات مرور قاعدة البيانات أو مفاتيح Django الفارغة، وتُربط منافذ الخدمات محلياً على `127.0.0.1`.

## الحالة والحدود المعروفة

هذه نسخة تطويرية موسعة وليست بعد جاهزة للإنتاج. يجب اعتماد محتوى النادي وصوره وسياسات الموافقة والاحتفاظ قبل النشر، وإجراء مراجعة أمنية كاملة لمصفوفة الصلاحيات وحماية النماذج. النسخ الاحتياطي والاستعادة المدمجان يخصان SQLite فقط؛ PostgreSQL يحتاج نسخاً احتياطية مستقلة، وملفات الوسائط تحتاج نسخاً منفصلة. يلزم اختبار نشر Docker الفعلي واختبارات واجهة أوسع. الطباعة/PDF تتم من نافذة الطباعة بالمتصفح، ورفع المستندات الخاصة غير متاح. تحليل الأداء وصفي، وتحليل الإصابات لا يعرض نسبة خطر دون بيانات كافية؛ لا توجد نماذج AI مدربة ومتحقق منها. رسوم لوحة التحكم تعرض إحصاءات الجلسات المسجلة، وليست نموذج أداء تاريخي للاعبين.

أوامر التحقق:

```bash
cd backend
python manage.py test core
python manage.py makemigrations --check --dry-run
python manage.py spectacular --file api-schema.yml --validate
cd ../frontend
npm run build
```

تم فحص صياغة Docker Compose، لكن Docker runtime لم يكن متاحاً في بيئة التطوير؛ يجب التحقق من `docker compose up --build` على جهاز يتوفر عليه Docker قبل النشر.
#   s p o r t i x _ a i  
 