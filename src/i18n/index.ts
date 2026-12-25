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
  sold: ['Sold', 'बिका', 'விற்றது'],
  soldToday: ['Sold today', 'आज बिका', 'இன்று விற்றது'],
  soldTotal: ['Sold so far', 'अब तक बिका', 'இதுவரை விற்றது'],
  stockTotal: ['Total stock', 'कुल स्टॉक', 'மொத்த இருப்பு'],
  stockLeft: ['Left', 'बचा', 'மீதி'],
  stockIn: ['Add stock', 'स्टॉक जोड़ें', 'இருப்பு சேர்'],
  stockOut: ['Take out', 'स्टॉक घटाएँ', 'இருப்பைக் குறை'],
  stockOutHint: ['For spoiled goods, or to correct a wrong entry', 'खराब माल या गलत एंट्री ठीक करने के लिए', 'கெட்டுப்போனவை அல்லது தவறான பதிவைச் சரிசெய்ய'],
  deleteItem: ['Delete item', 'सब्ज़ी हटाएँ', 'பொருளை நீக்கு'],
  deleteItemHint: ['It leaves billing and prices. Old bills stay, and you can put it back.', 'यह बिल और दाम से हट जाएगी। पुराने बिल रहेंगे और इसे वापस ला सकते हैं।', 'பில், விலைப் பட்டியலில் இருந்து நீங்கும். பழைய பில்கள் இருக்கும்; மீண்டும் சேர்க்கலாம்.'],
  deletedItems: ['Deleted items', 'हटाई गई सब्ज़ियाँ', 'நீக்கிய பொருட்கள்'],
  putBack: ['Put back', 'वापस लाएँ', 'மீண்டும் சேர்'],
  allTime: ['All', 'सब', 'எல்லாம்'],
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

  help: ['Help', 'मदद', 'உதவி'],
  whatsappHelp: ['Ask on WhatsApp', 'WhatsApp पर पूछें', 'WhatsApp-இல் கேளுங்கள்'],
  byWeight: ['Weight', 'वज़न', 'எடை'],
  byAmount: ['₹ Amount', '₹ रकम', '₹ தொகை'],
  weigh: ['Weigh', 'तौलें', 'எடை போடவும்'],
  optional: ['optional', 'ज़रूरी नहीं', 'கட்டாயமில்லை'],
  upiId: ['UPI ID for payment QR', 'भुगतान QR के लिए UPI ID', 'கட்டண QR-க்கான UPI ID'],
  upiMissing: ['Add your UPI ID in Settings to show a payment QR', 'भुगतान QR के लिए सेटिंग में UPI ID डालें', 'கட்டண QR காட்ட அமைப்பில் UPI ID சேர்க்கவும்'],
  scanToPay: ['Scan to pay', 'स्कैन करके भुगतान करें', 'ஸ்கேன் செய்து செலுத்தவும்'],
  upiCheck: ['Check that the money reached your UPI app before saving', 'सेव करने से पहले अपने UPI ऐप में पैसा आया देखें', 'சேமிக்கும் முன் உங்கள் UPI ஆப்பில் பணம் வந்ததா பார்க்கவும்'],

  cancelBill: ['Cancel this bill', 'यह बिल रद्द करें', 'இந்த பில்லை ரத்து செய்'],
  cancelled: ['CANCELLED', 'रद्द', 'ரத்து செய்யப்பட்டது'],
  cancelWarning: ['Return any cash or UPI already received. This cannot be undone.', 'मिला हुआ नकद या UPI लौटा दें। यह वापस नहीं होगा।', 'பெற்ற ரொக்கம் அல்லது UPI பணத்தைத் திருப்பிக் கொடுக்கவும். இதை மீட்டெடுக்க முடியாது.'],
  goBack: ['Go back', 'वापस', 'திரும்பு'],

  ownerPin: ['Owner PIN', 'मालिक PIN', 'உரிமையாளர் PIN'],
  enterPin: ['Enter owner PIN', 'मालिक PIN डालें', 'உரிமையாளர் PIN உள்ளிடவும்'],
  unlock: ['Unlock', 'खोलें', 'திற'],
  forgotPin: ['Forgot the PIN? Enter the recovery code here.', 'PIN भूल गए? यहाँ रिकवरी कोड डालें।', 'PIN மறந்துவிட்டதா? மீட்புக் குறியீட்டை இங்கே உள்ளிடவும்.'],
  pinRecovered: ['Old PIN removed. Set a new PIN in Settings.', 'पुराना PIN हट गया। सेटिंग में नया PIN बनाएँ।', 'பழைய PIN நீக்கப்பட்டது. அமைப்பில் புதிய PIN அமைக்கவும்.'],
  pinOff: ['No PIN: staff can open Settings and Analytics and cancel bills', 'PIN नहीं है: स्टाफ़ सेटिंग, विश्लेषण खोल सकता है और बिल रद्द कर सकता है', 'PIN இல்லை: ஊழியர்கள் அமைப்பு, அலசலைத் திறக்கவும் பில்லை ரத்து செய்யவும் முடியும்'],
  pinOn: ['PIN is on', 'PIN चालू है', 'PIN இயக்கத்தில் உள்ளது'],
  setPin: ['Set PIN', 'PIN बनाएँ', 'PIN அமை'],
  changePin: ['Change PIN', 'PIN बदलें', 'PIN மாற்று'],
  newPin: ['New PIN (4 to 6 digits)', 'नया PIN (4 से 6 अंक)', 'புதிய PIN (4 முதல் 6 இலக்கம்)'],
  repeatPin: ['Same PIN again', 'वही PIN फिर से', 'அதே PIN மீண்டும்'],
  recoveryCode: ['Recovery code', 'रिकवरी कोड', 'மீட்புக் குறியீடு'],
  recoveryHelp: ['Write this on paper and keep it at home. It is shown only once and is the only way in if you forget the PIN.', 'इसे कागज़ पर लिखकर घर पर रखें। यह एक ही बार दिखता है। PIN भूलने पर यही एक रास्ता है।', 'இதை காகிதத்தில் எழுதி வீட்டில் வைக்கவும். இது ஒருமுறை மட்டுமே காட்டப்படும். PIN மறந்தால் இதுவே ஒரே வழி.'],
  writtenDown: ['I have written it down', 'मैंने लिख लिया', 'எழுதிவிட்டேன்'],

  backup: ['Backup', 'बैकअप', 'காப்புப்பிரதி'],
  backupNow: ['Save a backup', 'बैकअप सेव करें', 'காப்புப்பிரதி சேமி'],
  backupHelp: ['Send the file to your own Google Drive or email every day. It contains customer names and phone numbers: do not share it with others.', 'यह फ़ाइल रोज़ अपने Google Drive या ईमेल पर भेजें। इसमें ग्राहकों के नाम और फ़ोन नंबर हैं: दूसरों को न दें।', 'இந்த கோப்பை தினமும் உங்கள் Google Drive அல்லது மின்னஞ்சலுக்கு அனுப்பவும். இதில் வாடிக்கையாளர் பெயர், எண்கள் உள்ளன: மற்றவர்களுடன் பகிர வேண்டாம்.'],
  lastBackup: ['Last backup', 'पिछला बैकअप', 'கடைசி காப்புப்பிரதி'],
  never: ['Never', 'कभी नहीं', 'இதுவரை இல்லை'],
  backupDue: ['No backup today. Open Settings and save one.', 'आज बैकअप नहीं हुआ। सेटिंग में जाकर सेव करें।', 'இன்று காப்புப்பிரதி இல்லை. அமைப்பில் சேமிக்கவும்.'],
  restore: ['Restore from a backup', 'बैकअप से वापस लाएँ', 'காப்புப்பிரதியிலிருந்து மீட்டெடு'],
  restoreWarning: ['This replaces everything now on this phone with the backup. Bills made after the backup will be lost.', 'इस फ़ोन का सारा डेटा बैकअप से बदल जाएगा। बैकअप के बाद बने बिल मिट जाएँगे।', 'இந்த ஃபோனில் உள்ள அனைத்தும் காப்புப்பிரதியால் மாற்றப்படும். அதற்குப் பின் போட்ட பில்கள் அழிந்துவிடும்.'],
  onPhone: ['On this phone', 'इस फ़ोन में', 'இந்த ஃபோனில்'],
  inBackup: ['In the backup', 'बैकअप में', 'காப்புப்பிரதியில்'],
  restored: ['Backup restored', 'बैकअप वापस आ गया', 'காப்புப்பிரதி மீட்டெடுக்கப்பட்டது'],

  errUpiId: ['Check the UPI ID. Example: shop@okaxis', 'UPI ID जाँचें। जैसे: shop@okaxis', 'UPI ID-ஐச் சரிபார்க்கவும். எ.கா: shop@okaxis'],
  errVoidOld: ["Only today's bills can be cancelled", 'सिर्फ़ आज के बिल रद्द हो सकते हैं', 'இன்றைய பில்களை மட்டுமே ரத்து செய்ய முடியும்'],
  errVoidPaid: ['The customer has already paid part of this credit, so the bill cannot be cancelled', 'ग्राहक इस उधार का कुछ हिस्सा दे चुका है, इसलिए बिल रद्द नहीं होगा', 'வாடிக்கையாளர் இந்தக் கடனில் ஒரு பகுதியைச் செலுத்திவிட்டதால் பில்லை ரத்து செய்ய முடியாது'],
  errPinFormat: ['Use 4 to 6 digits, the same both times', '4 से 6 अंक, दोनों बार एक जैसे', '4 முதல் 6 இலக்கம், இரண்டும் ஒன்றாக இருக்க வேண்டும்'],
  errPinWrong: ['Wrong PIN', 'गलत PIN', 'தவறான PIN'],
  errPinLocked: ['Too many wrong tries. Wait 1 minute.', 'कई बार गलत PIN। 1 मिनट रुकें।', 'பலமுறை தவறு. 1 நிமிடம் காத்திருக்கவும்.'],
  errBackupFile: ['This is not a good Connect2Soft backup file. Nothing was changed.', 'यह सही Connect2Soft बैकअप फ़ाइल नहीं है। कुछ नहीं बदला।', 'இது சரியான Connect2Soft காப்புப்பிரதி அல்ல. எதுவும் மாற்றப்படவில்லை.'],
  errBackupNewer: ['This backup is from a newer app version. Update the app first.', 'यह बैकअप नए ऐप संस्करण का है। पहले ऐप अपडेट करें।', 'இது புதிய ஆப் பதிப்பின் காப்புப்பிரதி. முதலில் ஆப்பை அப்டேட் செய்யவும்.'],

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
  errQty: ['Check the quantity', 'मात्रा जाँचें', 'அளவைச் சரிபார்க்கவும்'],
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
