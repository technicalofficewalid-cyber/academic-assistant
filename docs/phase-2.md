# المرحلة الثانية: التصميم الفني

الهدف: إضافة تسجيل الدخول الحقيقي والمزامنة السحابية، وإخراج المفاتيح من المتصفح، **بلا بطاقة دفع**.

## القيود التي تحكم التصميم

- المستخدم لا يملك بطاقة دفع.
- Firebase Cloud Functions تتطلب خطة Blaze (بطاقة) حتى داخل الحد المجاني.
- لذلك: **Firebase على خطة Spark** للمصادقة وFirestore فقط، و**Cloudflare Workers** للوسيط.

| الطبقة | الخدمة | الخطة | بطاقة؟ |
| --- | --- | --- | --- |
| المصادقة | Firebase Auth (Google) | Spark | لا |
| قاعدة البيانات | Firestore | Spark | لا |
| الوسيط | Cloudflare Workers | Free | لا |
| الموقع | GitHub Pages | Free | لا |

حدود الخطة المجانية كافية لهذا الاستخدام: Spark تعطي ٥٠ ألف قراءة و٢٠ ألف كتابة يومياً، وWorkers تعطي ١٠٠ ألف طلب يومياً.

## ١. Firebase (Spark)

- **Auth:** موفّر Google فقط، Popup/Redirect على الويب.
- **Firestore:** المجموعات `users/{uid}/library` و`history` و`settings`، مع `firestore.rules` تمنع أي مستخدم من قراءة أو كتابة بيانات غيره:
  ```
  match /users/{uid}/{document=**} {
    allow read, write: if request.auth != null && request.auth.uid == uid;
  }
  ```
- **App Check:** غير متاح للـ Workers، لكنه ليس مطلوباً: الوسيط نفسه يفرض الأصل (Origin) وحدّ المعدل.
- **النطاقات المصرّح بها:** `localhost` ونطاق GitHub Pages.
- **الكود:** `src/auth/provider.ts` يعرّف العقد (`getCurrentUser`، `signInWithGoogle`، `signOut`، `deleteAccount`). المنفّذ الجديد `FirebaseAuthProvider` يطبّقه، ويُختار في `createAuthProvider()` عبر `VITE_AUTH_MODE=firebase`.
- **المزامنة:** تُكتب طبقة `storage` فوق `db.ts` الحالي: نفس الواجهة، ومنفّذ Firestore خلفها، مع العمل دون اتصال من IndexedDB.

## ٢. Cloudflare Worker (الوسيط)

- **المسار:** `https://academic-assistant-proxy.<subdomain>.workers.dev/<sourceId>/<path>` — نفس شكل `/proxy/<id>` الذي يستخدمه التطوير، فلا يتغيّر أي كود في التطبيق سوى `VITE_PROXY_BASE`.
- **ما يفعله:**
  1. يتحقق من الأصل: `Origin` يجب أن يكون نطاق GitHub Pages أو `localhost` في التطوير.
  2. يختار المضيف المسموح حسب `<sourceId>` من قائمة بيضاء (لا وسيط مفتوح).
  3. يضيف المفتاح من `env` (سرّ في Worker) بدل إرساله من المتصفح: OpenAlex وSemantic Scholar وCORE.
  4. يعيد ترويسات CORS للأصل المصرّح به فقط، ويمرّر الاستجابة بلا تخزين.
  5. حدّ معدل بسيط لكل IP (مثلاً ٦٠ طلباً في الدقيقة) عبر Cache API أو Durable Object خفيف.
- **الأسرار في لوحة Cloudflare:** `OPENALEX_API_KEY`, `SEMANTIC_SCHOLAR_API_KEY`, `CORE_API_KEY`.
- **لماذا Worker وليس دالة سحابية:** مجاني بلا بطاقة، زمن استجابة أقل، ولا حاجة إلى إدارة نشر Functions.

## ٣. ما يتغيّر في المستودع

- `src/auth/firebase.ts` — المنفّذ الجديد.
- `src/state/sync.ts` — مزامنة المكتبة والسجل والإعدادات.
- `firestore.rules` و`firebase.json`.
- `worker/` — سكربت الوسيط و`wrangler.toml`.
- `src/connectors/*` — لا تغيير: المفاتيح تنتقل من المتصفح إلى الوسيط فقط.

## ٤. المصادر العربية (المرحلة الثانية أيضاً)

- موصّل عام `oai` يقرأ `endpoint` و`metadataPrefix` من `registry.json`، فتُضاف أي مستودع DSpace أو OAI-PMH بسطر.
- المصادر بلا API رسمي تبقى deeplink، بلا تقييم آلي.

## ٥. ما لم يُحسم

- هيكل المستودع في المواصفات الأصلية (القسم ٩) وصل مقطوعاً؛ الشجرة الحالية قراءة للأقسام ١–٨.
