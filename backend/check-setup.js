#!/usr/bin/env node

/**
 * NutriCare Setup Checker
 * این اسکریپت چک می‌کنه که آیا همه چیز برای اجرای Backend آماده است یا نه
 */

require('dotenv').config();
const mongoose = require('mongoose');

console.log('\n🔍 بررسی تنظیمات NutriCare Backend...\n');
console.log('='.repeat(60));

let hasErrors = false;
const warnings = [];
const success = [];

// ==================== چک کردن Environment Variables ====================

console.log('\n📋 بررسی Environment Variables:\n');

// MongoDB
if (process.env.MONGODB_URI) {
  success.push('✅ MONGODB_URI: تنظیم شده');
  if (process.env.MONGODB_URI === 'mongodb://localhost:27017/nutricare') {
    warnings.push('⚠️  MONGODB_URI: از MongoDB Local استفاده می‌کنید (مطمئن شوید MongoDB نصب و اجرا شده)');
  } else if (process.env.MONGODB_URI.includes('mongodb+srv://')) {
    success.push('✅ MONGODB_URI: از MongoDB Cloud استفاده می‌کنید');
  }
} else {
  console.error('❌ MONGODB_URI: تنظیم نشده!');
  console.error('   👉 باید MongoDB connection string را در .env تنظیم کنید');
  hasErrors = true;
}

// OpenAI API Key
if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.startsWith('sk-')) {
  if (process.env.OPENAI_API_KEY === 'your-openai-api-key-here' ||
      process.env.OPENAI_API_KEY.length < 40) {
    console.error('❌ OPENAI_API_KEY: کلید معتبر نیست!');
    console.error('   👉 باید OpenAI API key واقعی را از https://platform.openai.com/api-keys بگیرید');
    hasErrors = true;
  } else {
    success.push('✅ OPENAI_API_KEY: تنظیم شده');
  }
} else {
  console.error('❌ OPENAI_API_KEY: تنظیم نشده یا فرمت اشتباه!');
  console.error('   👉 باید با sk-proj- یا sk- شروع شود');
  hasErrors = true;
}

// OpenRouter API Key (اختیاری)
if (process.env.OPENROUTER_API_KEY &&
    process.env.OPENROUTER_API_KEY !== 'REPLACE_WITH_OPENROUTER_API_KEY_VALUE') {
  if (process.env.OPENROUTER_API_KEY.startsWith('sk-or-v1-')) {
    success.push('✅ OPENROUTER_API_KEY: تنظیم شده (اختیاری)');
    if (process.env.USE_OPENROUTER === 'true') {
      success.push('✅ USE_OPENROUTER: فعال - از OpenRouter استفاده می‌کند (صرفه‌جویی در هزینه)');
    }
  } else {
    warnings.push('⚠️  OPENROUTER_API_KEY: فرمت اشتباه (باید با sk-or-v1- شروع شود)');
  }
} else {
  warnings.push('⚠️  OPENROUTER_API_KEY: تنظیم نشده (اختیاری - برای صرفه‌جویی توصیه می‌شود)');
}

// JWT Secrets
if (process.env.JWT_SECRET) {
  success.push('✅ JWT_SECRET: تنظیم شده');
} else {
  console.error('❌ JWT_SECRET: تنظیم نشده!');
  hasErrors = true;
}

if (process.env.REFRESH_SECRET) {
  success.push('✅ REFRESH_SECRET: تنظیم شده');
} else {
  console.error('❌ REFRESH_SECRET: تنظیم نشده!');
  hasErrors = true;
}

// Server Config
const port = process.env.PORT || 3000;
success.push(`✅ PORT: ${port}`);
success.push(`✅ NODE_ENV: ${process.env.NODE_ENV || 'development'}`);

// AWS (اختیاری)
if (process.env.AWS_ACCESS_KEY && process.env.AWS_ACCESS_KEY !== 'REPLACE_WITH_AWS_ACCESS_KEY_VALUE') {
  success.push('✅ AWS S3: تنظیم شده (اختیاری)');
} else {
  warnings.push('⚠️  AWS S3: تنظیم نشده (اختیاری - فعلاً نیاز نیست)');
}

// ==================== نمایش نتایج ====================

console.log('\n' + '='.repeat(60));
console.log('\n📊 نتیجه بررسی:\n');

// Success items
if (success.length > 0) {
  success.forEach(item => console.log(item));
}

// Warnings
if (warnings.length > 0) {
  console.log('');
  warnings.forEach(item => console.log(item));
}

console.log('\n' + '='.repeat(60));

// ==================== تست اتصال MongoDB ====================

if (!hasErrors && process.env.MONGODB_URI) {
  console.log('\n🔌 تست اتصال به MongoDB...\n');

  mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
      console.log('✅ اتصال به MongoDB موفقیت‌آمیز بود!');
      console.log('');
      console.log('='.repeat(60));
      console.log('\n🎉 همه چیز آماده است! می‌توانید Backend را اجرا کنید:\n');
      console.log('   npm start\n');
      console.log('='.repeat(60));
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ خطا در اتصال به MongoDB:');
      console.error('   ', error.message);
      console.log('\n💡 راهنما:');
      console.log('   1. اگر از MongoDB Cloud استفاده می‌کنید:');
      console.log('      - مطمئن شوید connection string درست است');
      console.log('      - مطمئن شوید پسورد درست است');
      console.log('      - IP Address را whitelist کرده‌اید (0.0.0.0/0)');
      console.log('   2. اگر از MongoDB Local استفاده می‌کنید:');
      console.log('      - مطمئن شوید MongoDB نصب و اجرا شده است:');
      console.log('        brew services start mongodb-community');
      console.log('');
      console.log('='.repeat(60));
      process.exit(1);
    });
} else {
  console.log('\n❌ خطاهای بالا را ابتدا برطرف کنید!\n');
  console.log('💡 راهنما:');
  console.log('   1. فایل backend/.env را باز کنید');
  console.log('   2. مقادیر لازم را پر کنید');
  console.log('   3. فایل را SAVE کنید');
  console.log('   4. دوباره این اسکریپت را اجرا کنید: node check-setup.js');
  console.log('');
  console.log('📖 راهنمای کامل: SETUP_GUIDE_FA.md');
  console.log('📋 چک‌لیست: QUICK_START_CHECKLIST.md');
  console.log('');
  console.log('🔑 API Keys:');
  console.log('   OpenAI: https://platform.openai.com/api-keys');
  console.log('   OpenRouter: https://openrouter.ai/keys');
  console.log('   MongoDB: https://www.mongodb.com/cloud/atlas');
  console.log('');
  console.log('='.repeat(60));
  process.exit(1);
}
