# إعداد Firebase على الخطة المجانية (Spark) — خطوة بخطوة

المطلوب: مشروع Firebase للمصادقة وقاعدة البيانات، بلا بطاقة دفع وبلا دوال سحابية.
الوقت: حوالي ٦ دقائق. كل الخطوات من متصفح الموبايل.

## ١. إنشاء المشروع
1. افتح `console.firebase.google.com` وسجّل الدخول بحساب `walid.it.consultant@gmail.com`.
2. اضغط **Create a project** (أو **إنشاء مشروع**).
3. الاسم: `academic-assistant`. اقبل الشروط.
4. شيل علامة **Enable Google Analytics** (مش محتاجينها).
5. اضغط **Create project** واستنى لحد ما يخلص، ثم **Continue**.

## ٢. تفعيل الدخول بحساب Google
1. من القائمة الشمال: **Build → Authentication**، ثم **Get started**.
2. تبويب **Sign-in method** → اختار **Google** → فعّل **Enable**.
3. **Project public-facing name**: `الباحث الأكاديمي الذكي`.
4. **Support email**: اختار بريدك.
5. **Save**.

## ٣. إنشاء قاعدة البيانات
1. من القائمة الشمال: **Build → Firestore Database**، ثم **Create database**.
2. اختار **Production mode** ثم **Next**.
3. **Location**: `europe-west1` ثم **Enable**. (لو ظهرت أسماء مناطق تانية، أي واحدة في أوروبا تنفع.)

## ٤. إضافة تطبيق الويب وأخذ الإعدادات
1. اضغط الترس ⚙️ فوق → **Project settings**.
2. انزل لـ **Your apps** → اضغط أيقونة الويب `</>`.
3. **App nickname**: `academic-assistant-web` → **Register app**.
4. هتلاقي بلوك اسمه `firebaseConfig` فيه `apiKey` و`authDomain` و`projectId` وغيرهم. انسخه كله وابعته. ده مش سر، مجرد تعريف بالمشروع.
5. اضغط **Continue to console**.

## ٥. السماح لنطاق الموقع
1. **Authentication → Settings → Authorized domains**.
2. **Add domain**: `technicalofficewalid-cyber.github.io` → **Add**.

## ملاحظات
- الخطة المجانية Spark كافية: ٥٠ ألف قراءة و٢٠ ألف كتابة يومياً، وبلا بطاقة.
- لا تفعّل **Blaze** ولا **Cloud Functions**: الوسيط بتاعنا على Cloudflare Worker، مش دالة سحابية.
- لما ترجّع `firebaseConfig` هنفعّل الدخول الحقيقي في التطبيق ونشيل التسجيل المحلي المؤقت.
