import i18n from 'i18next';
import {I18nManager} from 'react-native';
I18nManager.allowRTL(false);
I18nManager.forceRTL(false);
import { initReactI18next } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import en from './locales/en.json';
import fa from './locales/fa.json';

const LANGUAGE_KEY = '@nutricare_language';

const languageDetector = {
  type: 'languageDetector' as const,
  async: true,
  detect: async (callback: (lang: string) => void) => {
    try {
      const savedLanguage = await AsyncStorage.getItem(LANGUAGE_KEY);
      callback('en');
    } catch (error) {
      callback('en');
    }
  },
  init: () => {},
  cacheUserLanguage: async (language: string) => {
    try {
      await AsyncStorage.setItem(LANGUAGE_KEY, 'en');
    } catch (error) {
      console.error('Error caching language:', error);
    }
  },
};

i18n
  .use(languageDetector as any)
  .use(initReactI18next)
  .init({
    compatibilityJSON: 'v4',
    resources: {
      en: { translation: en },

    },
    lng: 'en',
    supportedLngs: ['en'],
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  });

export default i18n;

export const changeLanguage = async (language: 'en' | 'fa') => {
  await i18n.changeLanguage('en');
  await AsyncStorage.setItem(LANGUAGE_KEY, 'en');
};

export const getCurrentLanguage = () => i18n.language;
