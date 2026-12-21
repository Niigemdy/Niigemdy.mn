// ─────────────────────────────────────────────────────────────
//  Pricing, payment info and access codes. Edit freely: no UI code
//  needs to change. `days` = how long a redeemed code stays active.
// ─────────────────────────────────────────────────────────────

export const PLANS = [
  {
    id: 'free',
    name: 'Үнэгүй сорил',
    price: 0,
    days: 0,
    period: 'Бүртгэлгүй, төлбөргүй',
    cta: 'Үнэгүй сорих',
    features: ['1 жишиг ЭЕШ-ийн хувилбар', 'Дасгалын нээлттэй хэсэг', 'Асуулт бүрийн тайлбар'],
  },
  {
    id: '1m',
    name: '1 сар',
    price: 9900,
    days: 30,
    period: '30 хоногийн эрх',
    cta: 'Эрх авах',
    features: ['Бүх ЭЕШ-ийн хувилбар', 'Бүх сэдвийн EASY, MEDIUM, HARD дасгал', 'Асуулт бүрийн тайлбар'],
  },
  {
    id: '3m',
    name: '3 сар',
    price: 24900,
    days: 90,
    period: '90 хоногийн эрх',
    badge: 'Хамгийн эрэлттэй',
    highlight: true,
    cta: 'Эрх авах',
    features: ['1 сарын бүх боломж', 'Шинэ хувилбар нэмэгдэхэд шууд нээгдэнэ', 'Улирлын турш бэлдэхэд тохиромжтой'],
  },
  {
    id: '1y',
    name: '1 жил',
    price: 89000,
    days: 365,
    period: '365 хоногийн эрх',
    badge: 'Бүтэн жилийн эрх',
    cta: 'Эрх авах',
    features: [
      '3 сарын бүх боломж',
      '✨ Бонус: цээжлэх хураангуй хуудас (cheat sheet)',
      '✨ Шинэ хувилбаруудыг нэмэлт төлбөргүй',
    ],
  },
];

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
  'DEMO-1Y': '1y',
};
