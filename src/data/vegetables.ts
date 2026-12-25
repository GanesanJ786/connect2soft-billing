import type { Unit } from '../db/repository';

/** SAMPLE prices in rupees, for the pilot demo only. The owner must set real ones every morning. */
export interface SampleItem {
  en: string;
  hi: string;
  ta: string;
  unit: Unit;
  cost: number;
  price: number;
}

const v = (en: string, hi: string, ta: string, unit: Unit, cost: number, price: number): SampleItem => ({
  en, hi, ta, unit, cost, price,
});

export const VEGETABLES: SampleItem[] = [
  v('Tomato', 'टमाटर', 'தக்காளி', 'kg', 22, 30),
  v('Onion', 'प्याज', 'பெரிய வெங்காயம்', 'kg', 28, 36),
  v('Small Onion', 'छोटा प्याज', 'சின்ன வெங்காயம்', 'kg', 50, 65),
  v('Potato', 'आलू', 'உருளைக்கிழங்கு', 'kg', 24, 32),
  v('Carrot', 'गाजर', 'கேரட்', 'kg', 40, 55),
  v('Beetroot', 'चुकंदर', 'பீட்ரூட்', 'kg', 30, 42),
  v('Beans', 'फलियाँ', 'பீன்ஸ்', 'kg', 55, 75),
  v('Cabbage', 'पत्ता गोभी', 'முட்டைக்கோஸ்', 'kg', 18, 28),
  v('Cauliflower', 'फूल गोभी', 'காலிஃபிளவர்', 'piece', 25, 35),
  v('Brinjal', 'बैंगन', 'கத்தரிக்காய்', 'kg', 32, 45),
  v("Lady's Finger", 'भिंडी', 'வெண்டைக்காய்', 'kg', 35, 48),
  v('Drumstick', 'सहजन', 'முருங்கைக்காய்', 'piece', 4, 7),
  v('Bottle Gourd', 'लौकी', 'சுரைக்காய்', 'piece', 18, 28),
  v('Bitter Gourd', 'करेला', 'பாகற்காய்', 'kg', 38, 52),
  v('Ridge Gourd', 'तोरई', 'பீர்க்கங்காய்', 'kg', 35, 48),
  v('Snake Gourd', 'चिचिंडा', 'புடலங்காய்', 'kg', 26, 38),
  v('Ash Gourd', 'पेठा', 'வெள்ளைப் பூசணி', 'kg', 15, 24),
  v('Pumpkin', 'कद्दू', 'மஞ்சள் பூசணி', 'kg', 18, 28),
  v('Cucumber', 'खीरा', 'வெள்ளரிக்காய்', 'kg', 22, 32),
  v('Radish', 'मूली', 'முள்ளங்கி', 'kg', 22, 34),
  v('Capsicum', 'शिमला मिर्च', 'குடைமிளகாய்', 'kg', 48, 65),
  v('Green Chilli', 'हरी मिर्च', 'பச்சை மிளகாய்', 'kg', 45, 65),
  v('Ginger', 'अदरक', 'இஞ்சி', 'kg', 90, 120),
  v('Garlic', 'लहसुन', 'பூண்டு', 'kg', 160, 210),
  v('Coriander Leaves', 'हरा धनिया', 'கொத்தமல்லி', 'bunch', 8, 15),
  v('Curry Leaves', 'करी पत्ता', 'கறிவேப்பிலை', 'bunch', 5, 10),
  v('Mint Leaves', 'पुदीना', 'புதினா', 'bunch', 7, 12),
  v('Spinach', 'पालक', 'பசலைக்கீரை', 'bunch', 12, 20),
  v('Raw Banana', 'कच्चा केला', 'வாழைக்காய்', 'piece', 5, 8),
  v('Lemon', 'नींबू', 'எலுமிச்சை', 'piece', 3, 5),
];
