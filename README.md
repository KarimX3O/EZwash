# EZwash — نظام إدارة المصبنة والوصولات (Pressing App)

<p align="center">
  <img src="./images/og-ezwash.jpg" alt="EZwash Logo" width="600" />
</p>

**EZwash** هو تطبيق ويب تقدمي (PWA) يعمل بدون إنترنت لإدارة محلات المصبنة والتصبين (**Pressing & Laundry Management**)، مصمم خصيصاً لسهولة الاستخدام باللغة العربية والعمل بالدرهم المغربي (`MAD`).

🔗 **الرابط المباشر:** https://karimx3o.github.io/EZwash/

## المميزات الأساسية

- **إنشاء الوصولات بسرعة:** دعم خدمات التحداد، التصبين + التحداد، الصباغة، والتصبين السريع مع حساب المجموع تلقائياً.
- **رموز QR للوصولات (`scanner.html`):** توليد رمز QR لكل وصل ومسحه للتحقق من تفاصيل الطلب، حالة الدفع، وإغلاق الوصل عند التسليم.
- **إرسال عبر واتساب:** مشاركة تفاصيل الوصل مباشرة مع رقم الزبون.
- **مواعيد الاستلام (`pickup.html`):** تحديد وتتبع مواعيد تسليم الملابس بسهولة.
- **إدارة الأثمنة والملابس (`items.html`):** إضافة وتعديل أسعار وقطع الملابس.
- **الدخل اليومي والشهري (`income.html`):** سجل موحّد للمداخيل والدفعات الجزئية والديون.
- **الإحصائيات (`stats.html`):** ملخص واضح للأرباح والوصولات والمبالغ المتبقية.
- **يعمل بدون إنترنت (Offline-First):** تخزين محلي عبر `IndexedDB` مع `Service Worker` وقابلية التثبيت كتطبيق على الهاتف (`manifest.json`).

## هيكل الصفحات

| الصفحة | الوصف |
| --- | --- |
| `index.html` | الصفحة الرئيسية وإنشاء الوصولات |
| `receipts.html` | قائمة الوصولات وإدارتها |
| `scanner.html` | مسح رمز QR للوصل |
| `pickup.html` | مواعيد الاستلام |
| `items.html` | إدارة الأثمنة والملابس |
| `income.html` | الدخل اليومي والشهري |
| `stats.html` | إحصائيات المصبنة |

## Technologies

- HTML5 / CSS3 / Vanilla JavaScript
- IndexedDB (`ezwash-db.js`)
- Progressive Web App (`manifest.json`, `sw.js`)
- QR Code Generation & Scanning (`lib/qrcode.min.js`, `lib/jsQR.min.js`, `qr-receipt.js`)

## Présentation (FR)

**EZwash** est une application web progressive (PWA) hors ligne dédiée à la gestion de pressing au Maroc : création de reçus (repassage, lavage, teinture), codes QR, envoi WhatsApp, suivi des retraits, recettes journalières et mensuelles, et statistiques.
