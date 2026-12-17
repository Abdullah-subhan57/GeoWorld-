export type LanguageCode = 'en' | 'ur' | 'ur-Latn';

export const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  ur: 'اردو (Urdu)',
  'ur-Latn': 'Roman Urdu',
};

const EN_STRINGS = {
  tagline: 'The World Is Your Strategy.',
  newCampaign: 'New Campaign',
  continueCampaign: 'Continue Campaign',
  loadCampaign: 'Load Campaign',
  historicalTimeline: 'Historical Timeline',
  modernWorld: 'Modern World',
  fictionalSandbox: 'Fictional Sandbox',
  worldExplorer: 'World Explorer',
  historyLearning: 'History Learning Mode',
  settings: 'Settings',
  tutorials: 'Tutorials',
  credits: 'Credits',
  treasury: 'Treasury',
  population: 'Population',
  stability: 'Stability',
  research: 'Research',
  save: 'Save',
  pause: 'Pause',
  resume: 'Resume',
} as const;

const UR_LATN_STRINGS: Partial<Record<keyof typeof EN_STRINGS, string>> = {
  tagline: 'Duniya Aapki Hikmat-e-Amli Hai.',
  newCampaign: 'Nayi Muhim',
  continueCampaign: 'Muhim Jari Rakhein',
  loadCampaign: 'Mehfooz Muhim Kholen',
  historicalTimeline: 'Tareekhi Zamana',
  modernWorld: 'Jadeed Duniya',
  fictionalSandbox: 'Takhayyuli Duniya',
  worldExplorer: 'Dunya Explorer',
  historyLearning: 'Tareekh Seekhein',
  settings: 'Settings',
  tutorials: 'Rehnumai',
  credits: 'Credits',
  treasury: 'Khazana',
  population: 'Abadi',
  stability: 'Istehkam',
  research: 'Tehqeeq',
  save: 'Mehfooz Karein',
  pause: 'Rokein',
  resume: 'Chalayein',
};

const UR_STRINGS: Partial<Record<keyof typeof EN_STRINGS, string>> = {
  tagline: 'دنیا آپ کی حکمت عملی ہے۔',
  newCampaign: 'نئی مہم',
  continueCampaign: 'مہم جاری رکھیں',
  loadCampaign: 'محفوظ مہم کھولیں',
  historicalTimeline: 'تاریخی ادوار',
  modernWorld: 'جدید دنیا',
  fictionalSandbox: 'تخیلی دنیا',
  worldExplorer: 'ورلڈ ایکسپلورر',
  historyLearning: 'تاریخ سیکھیں',
  settings: 'ترتیبات',
  tutorials: 'رہنمائی',
  credits: 'کریڈٹس',
  treasury: 'خزانہ',
  population: 'آبادی',
  stability: 'استحکام',
  research: 'تحقیق',
  save: 'محفوظ کریں',
  pause: 'توقف',
  resume: 'جاری',
};

export function t(key: keyof typeof EN_STRINGS, lang: LanguageCode = 'en'): string {
  if (lang === 'ur') return UR_STRINGS[key] ?? EN_STRINGS[key];
  if (lang === 'ur-Latn') return UR_LATN_STRINGS[key] ?? EN_STRINGS[key];
  return EN_STRINGS[key];
}
