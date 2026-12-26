import { translate, type Lang, type StringKey } from './index';

type Text = [en: string, hi: string, ta: string];
export interface HelpTopic {
  icon: string;
  title: Text;
  steps: Text[];
}

/** {key} is replaced by that button's own label, so the help always matches the screen. */
export const HELP: HelpTopic[] = [
  {
    icon: '🥕',
    title: ['Update prices every morning', 'रोज़ सुबह दाम बदलें', 'தினமும் காலையில் விலையை மாற்றவும்'],
    steps: [
      ['Open "{items}".', '"{items}" खोलें।', '"{items}" திறக்கவும்.'],
      ['Type the cost and the selling price of each vegetable.', 'हर सब्ज़ी की लागत और बिक्री दाम डालें।', 'ஒவ்வொரு காய்கறியின் அடக்க விலையும் விற்பனை விலையும் உள்ளிடவும்.'],
      ['Tap "{saveToday}", even if no price changed.', 'दाम न बदले हों तब भी "{saveToday}" दबाएँ।', 'விலை மாறாவிட்டாலும் "{saveToday}" தொடவும்.'],
    ],
  },
  {
    icon: '📦',
    title: ['Stock and deleting an item', 'स्टॉक और सब्ज़ी हटाना', 'இருப்பும் பொருளை நீக்குதலும்'],
    steps: [
      ['Open "{items}" and tap the vegetable\'s name to see how much is sold.', '"{items}" खोलें और सब्ज़ी का नाम दबाएँ। कितना बिका, दिखेगा।', '"{items}" திறந்து காய்கறியின் பெயரைத் தொடவும். எவ்வளவு விற்றது என்று தெரியும்.'],
      ['Choose "{stockIn}" and type what you bought. "{stockLeft}" then goes down with every bill. This is optional.', '"{stockIn}" चुनें और खरीदी मात्रा डालें। हर बिल के साथ "{stockLeft}" घटेगा। यह ज़रूरी नहीं है।', '"{stockIn}" தேர்வுசெய்து வாங்கிய அளவை உள்ளிடவும். ஒவ்வொரு பில்லிலும் "{stockLeft}" குறையும். இது கட்டாயமில்லை.'],
      ['Spoiled goods or a wrong entry: choose "{stockOut}".', 'खराब माल या गलत एंट्री: "{stockOut}" चुनें।', 'கெட்டுப்போனவை அல்லது தவறான பதிவு: "{stockOut}" தேர்வுசெய்யவும்.'],
      ['To remove it, tap "{deleteItem}". To bring it back, open "{deletedItems}" at the bottom of "{items}".', 'हटाने के लिए "{deleteItem}" दबाएँ। वापस लाने के लिए "{items}" में सबसे नीचे "{deletedItems}" खोलें।', 'நீக்க "{deleteItem}" தொடவும். மீண்டும் சேர்க்க "{items}" திரையின் கீழே "{deletedItems}" திறக்கவும்.'],
    ],
  },
  {
    icon: '🧾',
    title: ['Make a bill', 'बिल बनाएँ', 'பில் போடுவது'],
    steps: [
      ['In "{billing}", tap a vegetable and choose the weight. For "₹50 worth", tap "{byAmount}".', '"{billing}" में सब्ज़ी दबाएँ और वज़न चुनें। "₹50 का" देने के लिए "{byAmount}" दबाएँ।', '"{billing}" திரையில் காய்கறியைத் தொட்டு எடையைத் தேர்வுசெய்யவும். "₹50-க்கு" கேட்டால் "{byAmount}" தொடவும்.'],
      ['Tap "{pay}" and choose how the customer pays. Name and phone are not needed, except for credit.', '"{pay}" दबाएँ और भुगतान का तरीका चुनें। उधार के अलावा नाम या फ़ोन ज़रूरी नहीं।', '"{pay}" தொட்டு பணம் செலுத்தும் முறையைத் தேர்வுசெய்யவும். கடனைத் தவிர பெயர், எண் தேவையில்லை.'],
      ['For UPI, check that the money has arrived. Then tap "{saveBill}".', 'UPI में पहले देखें कि पैसा आ गया। फिर "{saveBill}" दबाएँ।', 'UPI என்றால் பணம் வந்ததா பார்க்கவும். பிறகு "{saveBill}" தொடவும்.'],
      ['Wrong bill? Open "{dayEnd}", tap the bill and tap "{cancelBill}". Only on the same day.', 'गलत बिल? "{dayEnd}" खोलें, बिल दबाएँ और "{cancelBill}" दबाएँ। सिर्फ़ उसी दिन।', 'தவறான பில்லா? "{dayEnd}" திறந்து பில்லைத் தொட்டு "{cancelBill}" தொடவும். அதே நாளில் மட்டும்.'],
    ],
  },
  {
    icon: '👥',
    title: ['Give and collect credit', 'उधार देना और वसूलना', 'கடன் கொடுத்தல், வசூலித்தல்'],
    steps: [
      ['To give credit: tap "{pay}", choose "{credit}", choose the customer and tap "{saveBill}".', 'उधार देने के लिए: "{pay}" दबाएँ, "{credit}" चुनें, ग्राहक चुनें और "{saveBill}" दबाएँ।', 'கடன் கொடுக்க: "{pay}" தொட்டு, "{credit}" தேர்வுசெய்து, வாடிக்கையாளரைத் தேர்ந்து "{saveBill}" தொடவும்.'],
      ['To collect: open "{customers}", tap the customer, type the amount and tap "{collect}".', 'वसूलने के लिए: "{customers}" खोलें, ग्राहक दबाएँ, रकम डालें और "{collect}" दबाएँ।', 'வசூலிக்க: "{customers}" திறந்து, வாடிக்கையாளரைத் தொட்டு, தொகையை உள்ளிட்டு "{collect}" தொடவும்.'],
    ],
  },
  {
    icon: '📷',
    title: ['Know a returning customer', 'पुराने ग्राहक को पहचानें', 'மீண்டும் வரும் வாடிக்கையாளரை அறிய'],
    steps: [
      ['This is optional. Other bills need no name or phone.', 'यह ज़रूरी नहीं है। बाकी बिल में नाम या फ़ोन नहीं चाहिए।', 'இது கட்டாயமில்லை. மற்ற பில்களுக்குப் பெயர், எண் தேவையில்லை.'],
      ['In "{billing}", tap 📷 and scan the QR on the customer\'s old bill. Or tap 👤 and type the last 4 digits of the phone number.', '"{billing}" में 📷 दबाकर ग्राहक के पुराने बिल का QR स्कैन करें। या 👤 दबाकर फ़ोन के आखिरी 4 अंक डालें।', '"{billing}" திரையில் 📷 தொட்டு வாடிக்கையாளரின் பழைய பில்லில் உள்ள QR-ஐ ஸ்கேன் செய்யவும். அல்லது 👤 தொட்டு எண்ணின் கடைசி 4 இலக்கங்களை உள்ளிடவும்.'],
      ['Check the name before giving credit.', 'उधार देने से पहले नाम जाँचें।', 'கடன் கொடுக்கும் முன் பெயரைச் சரிபார்க்கவும்.'],
      ['After "{saveBill}", tap "{sendWhatsapp}" to send the bill, if the customer agrees.', '"{saveBill}" के बाद, ग्राहक राज़ी हो तो बिल भेजने के लिए "{sendWhatsapp}" दबाएँ।', '"{saveBill}" செய்த பிறகு, வாடிக்கையாளர் சம்மதித்தால் பில் அனுப்ப "{sendWhatsapp}" தொடவும்.'],
    ],
  },
  {
    icon: '💾',
    title: ['Back up every evening', 'रोज़ शाम बैकअप लें', 'தினமும் மாலையில் காப்புப்பிரதி எடுக்கவும்'],
    steps: [
      ['Open "{settings}" and tap "{backupNow}".', '"{settings}" खोलें और "{backupNow}" दबाएँ।', '"{settings}" திறந்து "{backupNow}" தொடவும்.'],
      ['Choose your own Google Drive or email, and check that the file is there.', 'अपना Google Drive या ईमेल चुनें और देखें कि फ़ाइल पहुँच गई।', 'உங்கள் Google Drive அல்லது மின்னஞ்சலைத் தேர்வுசெய்து, கோப்பு வந்ததா பார்க்கவும்.'],
      ['New phone? Install the app, open "{settings}", tap "{restore}" and choose the newest file.', 'नया फ़ोन? ऐप इंस्टॉल करें, "{settings}" खोलें, "{restore}" दबाएँ और सबसे नई फ़ाइल चुनें।', 'புதிய ஃபோனா? ஆப்பை நிறுவி, "{settings}" திறந்து, "{restore}" தொட்டு புதிய கோப்பைத் தேர்வுசெய்யவும்.'],
    ],
  },
  {
    icon: '🔑',
    title: ['Trial and licence', 'ट्रायल और लाइसेंस', 'சோதனையும் உரிமமும்'],
    steps: [
      ['The free trial lasts 14 days or 100 bills. For a licence, tap "{whatsappUs}".', 'मुफ़्त ट्रायल 14 दिन या 100 बिल तक है। लाइसेंस के लिए "{whatsappUs}" दबाएँ।', 'இலவச சோதனை 14 நாள் அல்லது 100 பில் வரை. உரிமம் பெற "{whatsappUs}" தொடவும்.'],
      ['Open "{settings}", type the code you get and tap "{activate}". Or tap "{scanCode}". This needs internet once.', '"{settings}" खोलें, मिला हुआ कोड डालें और "{activate}" दबाएँ। या "{scanCode}" दबाएँ। इसके लिए एक बार इंटरनेट चाहिए।', '"{settings}" திறந்து, கிடைத்த குறியீட்டை உள்ளிட்டு "{activate}" தொடவும். அல்லது "{scanCode}" தொடவும். இதற்கு ஒருமுறை இணையம் தேவை.'],
      ['When a licence is over you have 7 more days. After that, 5 new bills a day. Old bills, credit, reports and backup always stay open.', 'लाइसेंस खत्म होने पर 7 दिन और मिलते हैं। उसके बाद रोज़ 5 नए बिल। पुराने बिल, उधार, रिपोर्ट और बैकअप हमेशा खुले रहेंगे।', 'உரிமம் முடிந்த பிறகும் 7 நாள் கிடைக்கும். அதன் பின் தினமும் 5 புதிய பில். பழைய பில்கள், கடன், அறிக்கை, காப்புப்பிரதி எப்போதும் திறந்திருக்கும்.'],
      ['New phone? Ask us to move your licence. Make a backup on the old phone first.', 'नया फ़ोन? लाइसेंस बदलवाने के लिए हमें बताएँ। पहले पुराने फ़ोन पर बैकअप लें।', 'புதிய ஃபோனா? உரிமத்தை மாற்ற எங்களிடம் கேட்கவும். முதலில் பழைய ஃபோனில் காப்புப்பிரதி எடுக்கவும்.'],
    ],
  },
  {
    icon: '⬇️',
    title: ['Update the app', 'ऐप अपडेट करें', 'ஆப்பை அப்டேட் செய்வது'],
    steps: [
      ['When "{updateTitle}" appears, tap "{update}" and follow the phone\'s messages.', '"{updateTitle}" दिखे तो "{update}" दबाएँ और फ़ोन के निर्देश मानें।', '"{updateTitle}" என்று வந்தால் "{update}" தொட்டு ஃபோன் சொல்வதைப் பின்பற்றவும்.'],
      ['To check yourself: "{settings}", then "{checkUpdate}".', 'खुद देखने के लिए: "{settings}", फिर "{checkUpdate}"।', 'நீங்களே பார்க்க: "{settings}", பிறகு "{checkUpdate}".'],
      ['Never uninstall the app. That deletes all bills and credit.', 'ऐप कभी न हटाएँ। इससे सारे बिल और उधार मिट जाएँगे।', 'ஆப்பை ஒருபோதும் நீக்க வேண்டாம். எல்லா பில்களும் கடன் கணக்கும் அழிந்துவிடும்.'],
    ],
  },
];

const INDEX = { en: 0, hi: 1, ta: 2 } as const;

export const helpText = (text: Text, lang: Lang): string =>
  text[INDEX[lang]].replace(/\{(\w+)\}/g, (_, key: string) => translate(lang, key as StringKey));
