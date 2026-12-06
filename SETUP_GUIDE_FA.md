# راهنمای نصب و راه‌اندازی NutriCare
**آخرین بروزرسانی: 2026-02-11**

## 📋 فهرست مطالب
1. [چیزهایی که باید بگیری (API Keys)](#1-چیزهایی-که-باید-بگیری)
2. [نصب MongoDB](#2-نصب-mongodb)
3. [راه‌اندازی Backend](#3-راه‌اندازی-backend)
4. [راه‌اندازی اپلیکیشن موبایل](#4-راه‌اندازی-اپلیکیشن-موبایل)
5. [تست و استفاده](#5-تست-و-استفاده)
6. [عیب‌یابی](#6-عیب‌یابی)

---

## 1. چیزهایی که باید بگیری

### 🔑 API Keys لازم:

#### 1.1. OpenAI API Key (اصلی و مهم)
**برای چی؟** تحلیل تصاویر غذا، AI Chat، توصیه‌های تغذیه‌ای

**چطور بگیرم؟**
1. برو به: https://platform.openai.com/signup
2. ثبت‌نام کن (نیاز به شماره تلفن خارج)
3. برو به API Keys: https://platform.openai.com/api-keys
4. کلیک کن روی "Create new secret key"
5. کپی کن کلید رو (یکبار نشون میده، پس ذخیره کن!)

**هزینه:**
- اولین بار $5 رایگان credit میده (برای تست کافیه)
- بعدش Pay as you go: حدود $0.01-0.03 به ازای هر درخواست
- GPT-4o: $2.50 به ازای هر 1M token input

**مثال کلید:**
```
sk-proj-AbCdEfGh1234567890...
```

---

#### 1.2. OpenRouter API Key (اختیاری اما توصیه میشه)
**برای چی؟** دسترسی به مدل‌های مختلف (Gemini, Claude, Llama) با یک API

**چطور بگیرم؟**
1. برو به: https://openrouter.ai/
2. ثبت‌نام کن (با Google یا GitHub)
3. برو به: https://openrouter.ai/keys
4. کلیک کن روی "Create Key"
5. کپی کن کلید رو

**هزینه:**
- $5 رایگان credit میده
- ارزون‌تر از OpenAI (برای بیشتر مدل‌ها)
- Gemini Flash: $0.075 به ازای 1M token (خیلی ارزون!)
- بعضی مدل‌ها رایگان هستن (مثل Llama)

**مثال کلید:**
```
sk-or-v1-abcdef1234567890...
```

---

#### 1.3. MongoDB (دیتابیس)
**برای چی؟** ذخیره اطلاعات کاربر، وعده‌های غذایی، تمرینات و...

**گزینه 1: MongoDB Cloud (توصیه میشه - رایگان)**
1. برو به: https://www.mongodb.com/cloud/atlas/register
2. ثبت‌نام کن
3. ساخت یه Cluster رایگان:
   - روی "Build a Database" کلیک کن
   - انتخاب کن "M0 Free"
   - Region: یکی از سرورهای نزدیک (مثلا Frankfurt)
4. ساخت User:
   - Username: `nutricare`
   - Password: یه پسورد قوی بساز (ذخیره کن!)
5. IP Whitelist:
   - Allow Access from Anywhere: `0.0.0.0/0`
6. گرفتن Connection String:
   - کلیک روی "Connect"
   - انتخاب "Connect your application"
   - کپی کن connection string
   - جایگزین کن `<password>` با پسورد واقعی

**Connection String مثال:**
```
mongodb+srv://nutricare:YOUR_PASSWORD@cluster0.xxxxx.mongodb.net/nutricare?retryWrites=true&w=majority
```

**گزینه 2: MongoDB Local (روی کامپیوتر خودت)**
```bash
# macOS:
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb-community

# Connection string:
mongodb://localhost:27017/nutricare
```

---

### 📝 خلاصه API Keys:
| سرویس | ضروری؟ | هزینه | استفاده |
|--------|--------|-------|----------|
| OpenAI | ✅ بله | $5 رایگان + بعدش بر اساس مصرف | تحلیل تصاویر، AI Chat |
| OpenRouter | ⚠️ توصیه میشه | $5 رایگان + ارزون‌تر | مدل‌های مختلف AI |
| MongoDB | ✅ بله | رایگان (512MB) | دیتابیس |
| AWS S3 | ❌ اختیاری | از اول رایگانه | ذخیره تصاویر |

---

## 2. نصب MongoDB

### روی macOS (توصیه میشه MongoDB Cloud استفاده کنی):
```bash
# نصب MongoDB
brew tap mongodb/brew
brew install mongodb-community

# راه‌اندازی MongoDB
brew services start mongodb-community

# تست کن کار میکنه:
mongosh
```

### یا MongoDB Cloud (ساده‌تر):
از راهنمای بالا استفاده کن.

---

## 3. راه‌اندازی Backend

### قدم 1: نصب Node.js
اگه نداری، دانلود کن از: https://nodejs.org/ (نسخه LTS)

### قدم 2: نصب Dependencies
```bash
cd /Users/amirtaha/Desktop/nutricare2/backend
npm install
```

### قدم 3: تنظیم .env
فایل `/Users/amirtaha/Desktop/nutricare2/backend/.env` رو باز کن و این مقادیر رو پر کن:

```bash
# Database - MongoDB Connection String تو رو اینجا بزار
MONGODB_URI=mongodb+srv://nutricare:YOUR_PASSWORD@cluster0.xxxxx.mongodb.net/nutricare

# OpenAI API Key تو رو اینجا بزار
OPENAI_API_KEY=sk-proj-AbCdEfGh1234567890...

# OpenRouter API Key (اگه گرفتی)
OPENROUTER_API_KEY=sk-or-v1-abcdef1234567890...
USE_OPENROUTER=true

# این‌ها رو همینطوری نگه دار:
JWT_SECRET=REPLACE_WITH_JWT_SECRET_VALUE
REFRESH_SECRET=REPLACE_WITH_REFRESH_SECRET_VALUE
PORT=3000
NODE_ENV=development

# AWS S3 (فعلاً نیاز نیست - بعداً اگه خواستی پیکربندی کن)
AWS_ACCESS_KEY=REPLACE_WITH_AWS_ACCESS_KEY_VALUE
AWS_SECRET_KEY=REPLACE_WITH_AWS_SECRET_KEY_VALUE
AWS_BUCKET_NAME=nutricare-images
AWS_REGION=us-east-1
```

### قدم 4: راه‌اندازی Backend Server
```bash
cd /Users/amirtaha/Desktop/nutricare2/backend

# روش 1: حالت development با nodemon (auto-restart)
npm run dev

# روش 2: حالت عادی
npm start
```

اگه همه چیز درست باشه، باید این پیام‌ها رو ببینی:
```
✅ MongoDB connected successfully
Server running on port 3000
```

### تست Backend:
```bash
# تست کن سرور کار میکنه:
curl http://localhost:3000/api/health

# باید این رو برگردونه:
{"status":"ok","message":"Server is running"}
```

---

## 4. راه‌اندازی اپلیکیشن موبایل

### قدم 1: آدرس Backend رو تنظیم کن

اگه روی امولاتور تست میکنی، آدرس Backend باید `http://10.0.2.2:3000` باشه (نه localhost!)

**فایل: `src/services/api.ts` یا مشابه رو چک کن و آدرس Backend رو درست کن**

مثال:
```typescript
const API_BASE_URL = 'http://10.0.2.2:3000/api'; // برای Android Emulator
// یا
const API_BASE_URL = 'http://localhost:3000/api'; // برای iOS Simulator
```

### قدم 2: نصب Dependencies
```bash
cd /Users/amirtaha/Desktop/nutricare2
npm install
```

### قدم 3: راه‌اندازی Metro Bundler
```bash
npx react-native start --reset-cache
```

### قدم 4: اجرای روی Emulator
**ترمینال جدید باز کن:**
```bash
cd /Users/amirtaha/Desktop/nutricare2

# Android:
npx react-native run-android

# یا اگه امولاتور خاموشه:
~/Library/Android/sdk/emulator/emulator -avd NutriCare_Pixel5 &
npx react-native run-android
```

---

## 5. تست و استفاده

### تست کامل فیچرها:

1. **ثبت‌نام و لاگین:**
   - باز کن اپ رو
   - ثبت‌نام کن با یوزر جدید
   - چک کن لاگین کار میکنه

2. **اسکن غذا (AI Vision):**
   - برو به بخش Nutrition
   - عکس از یه غذا بگیر یا از گالری انتخاب کن
   - باید تحلیل کامل غذا رو بهت بده (کالری، پروتئین، کربوهیدرات...)

3. **AI Chat:**
   - برو به بخش Chat
   - یه سوال درباره تغذیه بپرس
   - باید جواب بهت بده

4. **Meal Planning:**
   - برو به بخش Meal Plans
   - یه برنامه غذایی جدید بساز
   - باید بر اساس کالری و بودجه برنامه بهت بده

5. **Exercise Tracking:**
   - برو به بخش Exercise
   - یه ورزش اضافه کن
   - باید کالری سوزانده شده رو محاسبه کنه

---

## 6. عیب‌یابی

### مشکل: Backend وصل نمیشه
```bash
# چک کن Backend داره کار میکنه:
curl http://localhost:3000/api/health

# اگه کار نکرد، ببین MongoDB متصل شده؟
# لاگ Backend رو چک کن
```

### مشکل: MongoDB متصل نمیشه
```
❌ MongoDB connection failed: MongoServerError: bad auth
```
**راه حل:**
- چک کن پسورد MongoDB درسته
- چک کن IP Address رو whitelist کردی (0.0.0.0/0)
- چک کن connection string درسته

### مشکل: OpenAI API کار نمیکنه
```
Error: Invalid API key
```
**راه حل:**
- چک کن API key رو درست کپی کردی
- چک کن credit داری (برو به: https://platform.openai.com/usage)
- چک کن `.env` فایل رو save کردی

### مشکل: اپ روی امولاتور باز نمیشه
```bash
# Metro bundler رو restart کن:
npx react-native start --reset-cache

# Cache رو پاک کن:
cd android && ./gradlew clean && cd ..
npx react-native run-android
```

### مشکل: آدرس Backend پیدا نمیکنه (Network Error)
**Android Emulator:** باید از `10.0.2.2` استفاده کنی نه `localhost`
```typescript
const API_BASE_URL = 'http://10.0.2.2:3000/api';
```

**دستگاه واقعی:** باید IP کامپیوترت رو پیدا کنی
```bash
# macOS - IP رو پیدا کن:
ipconfig getifaddr en0

# بعد استفاده کن:
const API_BASE_URL = 'http://192.168.1.xxx:3000/api';
```

---

## 💰 خلاصه هزینه‌ها

### برای تست و استفاده شخصی (ماهانه):
- **MongoDB Atlas:** رایگان (512MB کافیه)
- **OpenAI API:** $5 رایگان اول + حدود $5-10/ماه (بسته به مصرف)
- **OpenRouter:** $5 رایگان اول + حدود $2-5/ماه (ارزون‌تر)
- **جمع کل:** حدود $7-15/ماه بعد از credit رایگان

### برای استفاده production (با کاربر زیاد):
- بستگی به تعداد کاربرا داره
- میتونی از caching استفاده کنی تا هزینه کمتر بشه
- میتونی از مدل‌های ارزون‌تر OpenRouter استفاده کنی

---

## 📞 سوالات متداول

**Q: آیا بدون OpenAI API میشه استفاده کرد؟**
A: نه، برای تحلیل تصاویر غذا و AI Chat حتماً نیاز هست.

**Q: OpenRouter بهتره یا OpenAI؟**
A: OpenRouter ارزون‌تره و مدل‌های بیشتری داره. برای بیشتر کاربردها توصیه میشه.

**Q: آیا نیاز به سرور دائمی هست؟**
A: برای تست روی localhost کافیه. برای production باید Backend رو روی یه سرور (Heroku, Railway, DigitalOcean) بذاری.

**Q: چطور میتونم از دستگاه واقعی تست کنم؟**
A: باید IP کامپیوترت رو پیدا کنی و در API_BASE_URL استفاده کنی. همچنین firewall رو غیرفعال کن یا port 3000 رو باز کن.

**Q: چند وقت credit رایگان کافیه؟**
A: برای تست و توسعه (10-20 request در روز) حدود 1-2 ماه.

---

## 🚀 مراحل بعدی

بعد از اینکه همه چیز کار کرد:

1. **Deploy Backend به production:**
   - Railway.app (ساده و رایگان)
   - Heroku (خوب و stable)
   - DigitalOcean (قدرتمند)

2. **ساخت APK نهایی:**
   ```bash
   cd android
   ./gradlew assembleRelease
   ```

3. **منتشر کردن در Google Play Store:**
   - نیاز به Google Play Developer Account ($25 یکبار)
   - آماده‌سازی assets (آیکون، اسکرین‌شات، توضیحات)

---

**موفق باشی! 🎉**

اگه سوالی داشتی یا مشکلی پیش اومد، بهم بگو تا کمکت کنم.
