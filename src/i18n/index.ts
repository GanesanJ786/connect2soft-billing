export type Lang = 'en' | 'hi' | 'ta';
export const LANGUAGES: { code: Lang; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'ta', label: 'தமிழ்' },
];

/** Every key must have all three languages: `satisfies` makes a missing one a compile error. */
export const STRINGS = {
  billing: ['Billing', 'बिल', 'பில்'],
  items: ['Prices', 'दाम', 'விலை'],
  customers: ['Credit', 'उधार', 'கடன்'],
  dayEnd: ['Day-end', 'दिन अंत', 'நாள் முடிவு'],
  analytics: ['Analytics', 'विश्लेषण', 'அலசல்'],
  settings: ['Settings', 'सेटिंग', 'அமைப்பு'],

  search: ['Search', 'खोजें', 'தேடுக'],
  save: ['Save', 'सेव करें', 'சேமி'],
  close: ['Close', 'बंद करें', 'மூடு'],
  add: ['Add', 'जोड़ें', 'சேர்'],
  remove: ['Remove', 'हटाएँ', 'நீக்கு'],
  saved: ['Saved', 'सेव हो गया', 'சேமிக்கப்பட்டது'],
  loading: ['Loading…', 'लोड हो रहा है…', 'ஏற்றுகிறது…'],
  nothingHere: ['Nothing here yet', 'अभी कुछ नहीं है', 'இன்னும் எதுவும் இல்லை'],
  name: ['Name', 'नाम', 'பெயர்'],
  phone: ['Phone number', 'फ़ोन नंबर', 'தொலைபேசி எண்'],
  address: ['Address', 'पता', 'முகவரி'],
  date: ['Date', 'तारीख', 'தேதி'],

  kg: ['kg', 'किलो', 'கிலோ'],
  piece: ['piece', 'नग', 'எண்'],
  bunch: ['bunch', 'गुच्छा', 'கட்டு'],

  quantity: ['Quantity', 'मात्रा', 'அளவு'],
  pay: ['Pay', 'भुगतान', 'பணம் செலுத்து'],
  clearBill: ['Clear', 'खाली करें', 'அழி'],
  tapItems: ['Tap a vegetable to add it', 'जोड़ने के लिए सब्ज़ी दबाएँ', 'சேர்க்க காய்கறியைத் தொடவும்'],
  noPrice: ['Set price', 'दाम डालें', 'விலை இடவும்'],
  subtotal: ['Subtotal', 'उप-योग', 'கூட்டுத்தொகை'],
  discount: ['Discount', 'छूट', 'தள்ளுபடி'],
  roundOff: ['Round off', 'राउंड ऑफ', 'முழுமையாக்கல்'],
  total: ['Total', 'कुल', 'மொத்தம்'],
  cash: ['Cash', 'नकद', 'ரொக்கம்'],
  upi: ['UPI', 'UPI', 'UPI'],
  credit: ['Credit', 'उधार', 'கடன்'],
  split: ['Split', 'बाँटें', 'பிரி'],
  saveBill: ['Save bill', 'बिल सेव करें', 'பில் சேமி'],
  newBill: ['New bill', 'नया बिल', 'புதிய பில்'],
  customer: ['Customer', 'ग्राहक', 'வாடிக்கையாளர்'],
  chooseCustomer: ['Choose customer', 'ग्राहक चुनें', 'வாடிக்கையாளரைத் தேர்வுசெய்'],
  belowCost: ['Selling below cost', 'लागत से कम दाम', 'அடக்க விலைக்குக் கீழ் விற்பனை'],

  oldPrices: ["Today's prices are not saved for some items", 'कुछ सब्ज़ियों के आज के दाम सेव नहीं हैं', 'சில பொருட்களின் இன்றைய விலை சேமிக்கப்படவில்லை'],
  saveToday: ["Save today's prices", 'आज के दाम सेव करें', 'இன்றைய விலையைச் சேமி'],
  cost: ['Cost', 'लागत', 'அடக்கம்'],
  price: ['Sell', 'बिक्री', 'விற்பனை'],
  margin: ['Margin', 'मार्जिन', 'லாப %'],
  item: ['Item', 'सब्ज़ी', 'பொருள்'],
  addItem: ['Add item', 'सब्ज़ी जोड़ें', 'பொருள் சேர்'],
  nameEn: ['Name (English)', 'नाम (अंग्रेज़ी)', 'பெயர் (ஆங்கிலம்)'],
  nameHi: ['Name (Hindi)', 'नाम (हिन्दी)', 'பெயர் (இந்தி)'],
  nameTa: ['Name (Tamil)', 'नाम (तमिल)', 'பெயர் (தமிழ்)'],

  findCustomer: ['Name, phone or QR code', 'नाम, फ़ोन या QR कोड', 'பெயர், எண் அல்லது QR குறியீடு'],
  addCustomer: ['Add customer', 'ग्राहक जोड़ें', 'வாடிக்கையாளர் சேர்'],
  due: ['Due', 'बाकी', 'பாக்கி'],
  totalDue: ['Total due', 'कुल बाकी', 'மொத்த பாக்கி'],
  collect: ['Collect payment', 'भुगतान लें', 'பணம் வசூல்'],
  amount: ['Amount', 'रकम', 'தொகை'],
  customerQr: ['Customer QR', 'ग्राहक QR', 'வாடிக்கையாளர் QR'],

  sales: ['Sales', 'बिक्री', 'விற்பனை'],
  bills: ['Bills', 'बिल', 'பில்கள்'],
  creditGiven: ['Credit given', 'दिया उधार', 'கொடுத்த கடன்'],
  creditCollected: ['Credit collected', 'वसूला उधार', 'வசூலான கடன்'],
  cashExpected: ['Cash that should be in the box', 'गल्ले में होना चाहिए', 'பெட்டியில் இருக்க வேண்டிய ரொக்கம்'],
  cashHint: ['Not counting opening cash or expenses', 'शुरुआती नकद और खर्च शामिल नहीं', 'ஆரம்ப ரொக்கம், செலவுகள் சேர்க்கப்படவில்லை'],
  cashCounted: ['Cash you counted', 'गिना हुआ नकद', 'எண்ணிய ரொக்கம்'],
  matches: ['Cash matches', 'नकद सही है', 'ரொக்கம் சரியாக உள்ளது'],
  short: ['Short', 'कम', 'குறைவு'],
  extra: ['Extra', 'ज़्यादा', 'அதிகம்'],

  today: ['Today', 'आज', 'இன்று'],
  days7: ['7 days', '7 दिन', '7 நாட்கள்'],
  days30: ['30 days', '30 दिन', '30 நாட்கள்'],
  profit: ['Gross profit', 'सकल लाभ', 'மொத்த லாபம்'],
  averageBill: ['Average bill', 'औसत बिल', 'சராசரி பில்'],
  profitByItem: ['Profit by item', 'सब्ज़ी अनुसार लाभ', 'பொருள் வாரியாக லாபம்'],
  noCost: ['Sales with no cost entered (not in profit)', 'बिना लागत की बिक्री (लाभ में नहीं)', 'அடக்க விலை இல்லாத விற்பனை (லாபத்தில் இல்லை)'],

  shopName: ['Shop name', 'दुकान का नाम', 'கடையின் பெயர்'],
  language: ['Language', 'भाषा', 'மொழி'],
  roundToRupee: ['Round bill to whole rupee', 'बिल पूरे रुपये में', 'பில்லை முழு ரூபாயாக்கு'],
  yes: ['Yes', 'हाँ', 'ஆம்'],
  no: ['No', 'नहीं', 'இல்லை'],
  paperWidth: ['Paper width', 'कागज़ की चौड़ाई', 'காகித அகலம்'],

  billNo: ['Bill no', 'बिल नं', 'பில் எண்'],
  print: ['Print', 'प्रिंट', 'அச்சிடு'],
  mockPrinter: ['Test printer: nothing is printed on paper', 'टेस्ट प्रिंटर: कागज़ पर नहीं छपता', 'சோதனை அச்சுப்பொறி: காகிதத்தில் அச்சாகாது'],
  mockPrinted: ['Sent to test printer', 'टेस्ट प्रिंटर को भेजा', 'சோதனை அச்சுப்பொறிக்கு அனுப்பப்பட்டது'],
  thankYou: ['Thank you, visit again', 'धन्यवाद, फिर आइए', 'நன்றி, மீண்டும் வருக'],

  version: ['Version', 'संस्करण', 'பதிப்பு'],
  updateTitle: ['New update available', 'नया अपडेट उपलब्ध है', 'புதிய அப்டேட் உள்ளது'],
  updateDataSafe: ['Your bills and credit stay safe', 'आपके बिल और उधार सुरक्षित रहेंगे', 'உங்கள் பில்களும் கடன் கணக்கும் பாதுகாப்பாக இருக்கும்'],
  updateRequired: ['You must update to continue', 'आगे बढ़ने के लिए अपडेट ज़रूरी है', 'தொடர அப்டேட் செய்வது அவசியம்'],
  update: ['Update', 'अपडेट करें', 'அப்டேட் செய்'],
  later: ['Later', 'बाद में', 'பிறகு'],
  tryAgain: ['Try again', 'फिर कोशिश करें', 'மீண்டும் முயற்சி'],
  downloading: ['Downloading…', 'डाउनलोड हो रहा है…', 'பதிவிறக்குகிறது…'],
  openSettings: ['Open phone settings', 'फ़ोन सेटिंग खोलें', 'ஃபோன் அமைப்பைத் திற'],
  checkUpdate: ['Check for update', 'अपडेट देखें', 'அப்டேட் சரிபார்'],
  upToDate: ['You have the latest version', 'आपके पास नया संस्करण है', 'உங்களிடம் சமீபத்திய பதிப்பு உள்ளது'],

  errCheckUpdate: ['Could not check. Billing still works without internet.', 'जाँच नहीं हो पाई। बिना इंटरनेट भी बिल बनेंगे।', 'சரிபார்க்க முடியவில்லை. இணையம் இல்லாமலும் பில் போடலாம்.'],
  errNoInternet: ['No internet. Connect and try again.', 'इंटरनेट नहीं है। जोड़कर फिर कोशिश करें।', 'இணையம் இல்லை. இணைத்து மீண்டும் முயற்சிக்கவும்.'],
  errDownload: ['Download failed. Try again.', 'डाउनलोड नहीं हुआ। फिर कोशिश करें।', 'பதிவிறக்கம் தோல்வி. மீண்டும் முயற்சிக்கவும்.'],
  errNoSpace: ['Phone storage is full. Delete some photos or videos and try again.', 'फ़ोन में जगह नहीं है। कुछ फ़ोटो या वीडियो हटाकर फिर कोशिश करें।', 'ஃபோனில் இடம் இல்லை. சில படங்கள் அல்லது வீடியோக்களை நீக்கி மீண்டும் முயற்சிக்கவும்.'],
  errBadApk: ['The update file is wrong. Contact support.', 'अपडेट फ़ाइल सही नहीं है। सपोर्ट से बात करें।', 'அப்டேட் கோப்பு சரியில்லை. உதவியைத் தொடர்புகொள்ளவும்.'],
  errInstallPermission: ['Open phone settings, turn on "Allow from this source", come back and tap Try again.', 'फ़ोन सेटिंग खोलें, "इस स्रोत से अनुमति दें" चालू करें, वापस आकर फिर कोशिश करें दबाएँ।', 'ஃபோன் அமைப்பைத் திறந்து "இந்த மூலத்திலிருந்து அனுமதி" என்பதை இயக்கி, திரும்பி வந்து மீண்டும் முயற்சி என்பதைத் தொடவும்.'],
  errGeneric: ['Something went wrong. Nothing was saved.', 'कुछ गड़बड़ हुई। कुछ सेव नहीं हुआ।', 'பிழை ஏற்பட்டது. எதுவும் சேமிக்கப்படவில்லை.'],
  errStart: ['Could not open the shop database', 'दुकान का डेटाबेस नहीं खुला', 'கடை தரவுத்தளத்தைத் திறக்க முடியவில்லை'],
  errPhone: ['Enter a 10-digit mobile number', '10 अंकों का मोबाइल नंबर डालें', '10 இலக்க மொபைல் எண்ணை உள்ளிடவும்'],
  errPhoneExists: ['This phone number is already added', 'यह नंबर पहले से है', 'இந்த எண் ஏற்கனவே உள்ளது'],
  errName: ['Enter a name', 'नाम डालें', 'பெயரை உள்ளிடவும்'],
  errPrice: ['Check the prices marked in red', 'लाल निशान वाले दाम जाँचें', 'சிவப்பில் உள்ள விலைகளைச் சரிபார்க்கவும்'],
  errAmount: ['Check the amount', 'रकम जाँचें', 'தொகையைச் சரிபார்க்கவும்'],
  errOverDue: ['Amount is more than the due', 'रकम बाकी से ज़्यादा है', 'தொகை பாக்கியை விட அதிகம்'],
  errCreditCustomer: ['Choose a customer to give credit', 'उधार के लिए ग्राहक चुनें', 'கடனுக்கு வாடிக்கையாளரைத் தேர்வுசெய்யவும்'],
} satisfies Record<string, [en: string, hi: string, ta: string]>;

export type StringKey = keyof typeof STRINGS;
const INDEX: Record<Lang, 0 | 1 | 2> = { en: 0, hi: 1, ta: 2 };

export const translate = (lang: Lang, key: StringKey): string => STRINGS[key][INDEX[lang]];

export function deviceLanguage(tag: string | undefined): Lang {
  const base = tag?.toLowerCase().split('-')[0];
  return base === 'hi' || base === 'ta' ? base : 'en';
}

export function itemName(item: { name_en: string; name_hi: string; name_ta: string }, lang: Lang): string {
  return item[`name_${lang}`] || item.name_en;
}

/** An error the user can act on, shown in their language. */
export class AppError extends Error {
  constructor(readonly key: StringKey) {
    super(translate('en', key));
  }
}
