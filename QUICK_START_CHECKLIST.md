# ✅ چک‌لیست سریع راه‌اندازی NutriCare

## قبل از شروع - چیزهایی که باید بگیری:

### 1️⃣ OpenAI API Key (حتماً لازمه!)
- [ ] برو به: https://platform.openai.com/signup
- [ ] ثبت‌نام کن
- [ ] برو به: https://platform.openai.com/api-keys
- [ ] ساخت یه key جدید
- [ ] کپی کن و ذخیره کن (یکبار نشون میده!)
- [ ] شروع با: `sk-proj-...`

💵 هزینه: $5 رایگان اول

---

### 2️⃣ MongoDB Database (حتماً لازمه!)
**گزینه A: MongoDB Cloud (ساده‌تر - توصیه میشه)**
- [ ] برو به: https://www.mongodb.com/cloud/atlas/register
- [ ] ثبت‌نام کن
- [ ] ساخت یه Cluster رایگان (M0 Free)
- [ ] ساخت User و Password
- [ ] Allow Access from Anywhere: `0.0.0.0/0`
- [ ] گرفتن Connection String
- [ ] مثال: `mongodb+srv://nutricare:PASSWORD@cluster0.xxxxx.mongodb.net/nutricare`

💵 هزینه: رایگان (512MB)

**گزینه B: MongoDB Local**
```bash
brew install mongodb-community
brew services start mongodb-community
```
Connection String: `mongodb://localhost:27017/nutricare`

---

### 3️⃣ OpenRouter API Key (اختیاری - ولی بهتره!)
- [ ] برو به: https://openrouter.ai/
- [ ] ثبت‌نام کن (با Google یا GitHub)
- [ ] برو به: https://openrouter.ai/keys
- [ ] ساخت یه key جدید
- [ ] کپی کن و ذخیره کن
- [ ] شروع با: `sk-or-v1-...`

💵 هزینه: $5 رایگان اول + خیلی ارزون‌تر از OpenAI

---

## راه‌اندازی Backend:

### 4️⃣ نصب Dependencies
```bash
cd /Users/amirtaha/Desktop/nutricare2/backend
npm install
```

### 5️⃣ تنظیم .env File
- [ ] باز کن: `/Users/amirtaha/Desktop/nutricare2/backend/.env`
- [ ] پر کن `MONGODB_URI` با connection string MongoDB
- [ ] پر کن `OPENAI_API_KEY` با کلید OpenAI
- [ ] (اختیاری) پر کن `OPENROUTER_API_KEY` با کلید OpenRouter
- [ ] Save کن فایل رو

**مثال .env:**
```bash
MONGODB_URI=mongodb+srv://nutricare:YOUR_PASSWORD@cluster0.xxxxx.mongodb.net/nutricare
OPENAI_API_KEY=sk-proj-AbCdEfGh1234567890...
OPENROUTER_API_KEY=sk-or-v1-abcdef1234567890...
USE_OPENROUTER=true
JWT_SECRET=REPLACE_WITH_JWT_SECRET_VALUE
REFRESH_SECRET=REPLACE_WITH_REFRESH_SECRET_VALUE
PORT=3000
NODE_ENV=development
```

### 6️⃣ اجرای Backend
```bash
cd /Users/amirtaha/Desktop/nutricare2/backend
npm start
```

- [ ] چک کن پیام `✅ MongoDB connected successfully` رو میبینی
- [ ] چک کن پیام `Server running on port 3000` رو میبینی

**تست:**
```bash
curl http://localhost:3000/api/health
```
باید برگردونه: `{"status":"ok"}`

---

## راه‌اندازی اپلیکیشن:

### 7️⃣ نصب Dependencies
```bash
cd /Users/amirtaha/Desktop/nutricare2
npm install
```

### 8️⃣ راه‌اندازی Metro
**ترمینال 1:**
```bash
cd /Users/amirtaha/Desktop/nutricare2
npx react-native start --reset-cache
```

### 9️⃣ اجرای روی Emulator
**ترمینال 2 (جدید):**
```bash
cd /Users/amirtaha/Desktop/nutricare2

# روشن کردن Emulator:
~/Library/Android/sdk/emulator/emulator -avd NutriCare_Pixel5 &

# اجرای اپ:
npx react-native run-android
```

---

## تست فیچرها:

### 🧪 تست 1: ثبت‌نام و لاگین
- [ ] باز کن اپ
- [ ] ثبت‌نام با یوزر جدید
- [ ] لاگین کن

### 🧪 تست 2: اسکن غذا (مهم!)
- [ ] برو به Nutrition
- [ ] عکس از یه غذا بگیر
- [ ] باید تحلیل کامل رو بهت بده (کالری، پروتئین، کربو...)

### 🧪 تست 3: AI Chat
- [ ] برو به Chat
- [ ] بپرس: "چه غذایی برای کم کردن وزن خوبه؟"
- [ ] باید جواب بهت بده

### 🧪 تست 4: Meal Planning
- [ ] برو به Meal Plans
- [ ] ساخت برنامه غذایی جدید
- [ ] باید برنامه بهت بده

---

## 🔧 عیب‌یابی سریع:

### Backend وصل نمیشه؟
```bash
# چک کن Backend داره کار میکنه:
curl http://localhost:3000/api/health

# اگه جواب نداد، ببین MongoDB متصله:
# لاگ Backend رو بخون
```

### MongoDB Error?
```
❌ MongoDB connection failed
```
✅ چک کن:
- پسورد درسته؟
- IP whitelist کردی؟ (0.0.0.0/0)
- Connection string درسته؟

### OpenAI Error?
```
Invalid API key
```
✅ چک کن:
- API key درست کپی شده؟
- Credit داری؟ https://platform.openai.com/usage
- .env رو save کردی؟

### App Network Error?
```
Network request failed
```
✅ Android Emulator باید از `10.0.2.2` استفاده کنه نه `localhost`

فایلی که باید ویرایش کنی:
```typescript
// src/services/api.ts یا مشابه
const API_BASE_URL = 'http://10.0.2.2:3000/api';
```

---

## 💰 خلاصه هزینه:

| سرویس | هزینه رایگان | هزینه ماهانه بعدش |
|-------|--------------|-------------------|
| MongoDB Cloud | رایگان 512MB | رایگان |
| OpenAI | $5 credit | $5-10 (بسته به مصرف) |
| OpenRouter | $5 credit | $2-5 (ارزون‌تر) |
| **جمع** | **$10 credit رایگان** | **$7-15/ماه** |

برای تست و توسعه، $10 credit رایگان حدود 1-2 ماه کافیه.

---

## 🎯 مراحل بعدی (بعد از تست موفق):

1. **Deploy Backend روی سرور:**
   - Railway.app (رایگان، ساده)
   - Heroku
   - DigitalOcean

2. **ساخت APK نهایی:**
   ```bash
   cd android && ./gradlew assembleRelease
   ```

3. **منتشر در Google Play:**
   - نیاز به Developer Account ($25 یکبار)

---

## 📞 کمک بیشتر:

- راهنمای کامل: `SETUP_GUIDE_FA.md`
- Documentation: `README.md`

**موفق باشی! 🚀**
