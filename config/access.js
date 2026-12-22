// ─────────────────────────────────────────────────────────────
//  Pricing, payment info and access codes. Edit freely: no UI code
//  needs to change. `days` = how long a redeemed code stays active.
// ─────────────────────────────────────────────────────────────

export const PLANS = [
  {
    id: 'free',
    name: 'FREE',
    price: 0,
    days: 0,
    period: 'Үндсэн боломж',
    cta: 'Үнэгүй эхлэх',
    features: ['Анхны үнэгүй оношилгоо', 'Үндсэн үр дүн', 'Хязгаарлагдмал дасгал', 'Сонгогдсон хичээл', 'Үндсэн ахиц хяналт'],
  },
  {
    id: '1m',
    name: 'MONTHLY',
    price: 9900,
    days: 30,
    period: '30 хоног',
    cta: 'Эрх авах',
    features: ['Бүх асуултын сан', 'Шалгалтын симулятор', 'Бүх тайлбар, дасгал', 'Алдааны тэмдэглэл', 'Видео сан'],
  },
  {
    id: '3m',
    name: '3 MONTHS',
    price: 24900,
    days: 90,
    period: '90 хоног',
    cta: 'Эрх авах',
    features: ['MONTHLY-ийн бүх боломж', 'Шинэ хувилбар нэмэгдэхэд шууд нээгдэнэ', 'Улирлын турш бэлдэхэд тохиромжтой'],
  },
  {
    id: 'until-eesh',
    name: 'UNTIL ЭЕШ',
    price: 39900,
    days: 0, // special: expires at the configured exam date, not after N days
    untilEesh: true,
    period: 'ЭЕШ-ийн хугацаа хүртэл',
    badge: 'ЭЕШ хүртэл',
    highlight: true,
    cta: 'Эрх авах',
    features: [
      '3 MONTHS-ын бүх боломж',
      'Тохируулсан ЭЕШ-ийн огноо хүртэл хүчинтэй',
      'Шалгалт өгөхөд нэг ч өдөр хугацаа алдахгүй',
    ],
  },
  {
    id: '1y',
    name: 'YEARLY',
    price: 89900,
    days: 365,
    period: '365 хоног',
    badge: 'Хамгийн их хэмнэлт',
    cta: 'Эрх авах',
    features: [
      'UNTIL ЭЕШ-ийн бүх боломж',
      '✨ Бонус: цээжлэх хураангуй хуудас (cheat sheet)',
      '✨ Шинэ хувилбаруудыг нэмэлт төлбөргүй',
    ],
  },
];

// The configured ЭЕШ examination date. UNTIL ЭЕШ plans expire at this date.
// Update each year; null disables the countdown.
export const EESH_DATE = '2027-06-01'; // placeholder — owner must set the real exam date

// Shown on /unlock. Replace with your real details.
export const PAYMENT = {
  bank: 'Хаан банк',
  account: '5000 000 000',
  holder: 'Таны нэр',
  notePrefix: 'ЭЕШ', // transfer note becomes e.g. "ЭЕШ-3M 99112233"
  contactLabel: 'Facebook Messenger',
  contactUrl: 'https://m.me/your-page', // where people send the receipt
  responseTime: '1–2 цагийн дотор',
};

// code → plan id. Codes are case-insensitive. Add one line per sale.
// ⚠️ MVP: this file ships to the browser, so treat codes as "soft" protection.
export const ACCESS_CODES = {
  'DEMO-1M': '1m',
  'DEMO-3M': '3m',
  'DEMO-EESH': 'until-eesh',
  'DEMO-1Y': '1y',
};
