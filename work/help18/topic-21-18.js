// Drop 21.18 Help topic: donations and funds.
module.exports = [{
  id: 'funds', g: 'accounts', tiles: ['funds'], icon: 'volunteer_activism', pages: ['funds', 'donationReceipt'], by: ['ops.donation.create', 'ops.fund.create'], rel: ['vouchers', 'budgets'],
  en: { t: 'Donations and funds', kw: 'ngo trust society non profit donation donor 80g receipt fund grant csr restricted corpus form 10bd cost centre',
    sum: 'Funds and grants, donations received with their 80G receipt, what each fund has spent, and the data for Form 10BD.',
    steps: [
      ['Set up the funds', 'Under Funds, tap Add a fund: general (income), for a purpose or a grant (held for it), who gave it, a budget and dates. Each fund gets its own cost centre.'],
      ['Record a donation', 'Tap Record a donation: the donor (a customer), the fund, the amount, how it was given and its reference, where it went, the kind for Form 10BD, and the donor\'s PAN and address. It is posted at once and its receipt opens to print.'],
      ['Spend from a fund', 'Tag the expense lines of vouchers and expense bills with the fund\'s cost centre: the fund shows what is received, spent and left, and how much of the budget is used.'],
      ['Form 10BD', 'Under Form 10BD, give the financial year and download the year\'s donations to upload on the income tax portal.']
    ],
    ifs: [
      ['No 80G on a receipt', 'Cash above ₹2,000 is not deductible under section 80G; the receipt says so. Our 80G registration number is set in Settings › payments.'],
      ['Where the money goes in the books', 'A general fund\'s gifts are income (Donations received); a fund for a purpose and a grant are held as Restricted funds and grants received until spent.'],
      ['A button is missing', 'Funds are set up by the Accounts Manager and the GM; donations are recorded by Accounts and the cashier.', ['*right', 'funds:fund.new', 'funds:fund.donate']]
    ],
    tips: ['Ask for the donor\'s PAN: Form 10BD rows without an ID are listed apart.'] },
  hi: { t: 'दान और फ़ंड', kw: 'ngo ट्रस्ट सोसाइटी गैर-लाभ दान दानदाता 80g रसीद फ़ंड अनुदान csr प्रतिबंधित कॉर्पस फ़ॉर्म 10bd कॉस्ट सेंटर',
    sum: 'फ़ंड और अनुदान, 80G रसीद के साथ मिले दान, हर फ़ंड का खर्च, और फ़ॉर्म 10BD का डेटा।',
    steps: [
      ['फ़ंड बनाएँ', 'फ़ंड में फ़ंड जोड़ें दबाएँ: सामान्य (आय), किसी उद्देश्य के लिए या अनुदान (उसी के लिए रखा), किसने दिया, बजट और तारीखें। हर फ़ंड का अपना कॉस्ट सेंटर बनता है।'],
      ['दान दर्ज करें', 'दान दर्ज करें दबाएँ: दानदाता (एक ग्राहक), फ़ंड, राशि, कैसे दिया और संदर्भ, कहाँ गया, फ़ॉर्म 10BD का प्रकार, और दानदाता का PAN व पता। यह तुरंत पोस्ट होता है और रसीद छापने को खुलती है।'],
      ['फ़ंड से खर्च', 'वाउचर और खर्च बिलों की खर्च पंक्तियों पर फ़ंड का कॉस्ट सेंटर लगाएँ: फ़ंड मिला, खर्च और बचा, और बजट का कितना इस्तेमाल हुआ, दिखाता है।'],
      ['फ़ॉर्म 10BD', 'फ़ॉर्म 10BD में वित्त वर्ष दें और साल के दान डाउनलोड कर आयकर पोर्टल पर अपलोड करें।']
    ],
    ifs: [
      ['रसीद पर 80G नहीं', '₹2,000 से ज़्यादा नकद धारा 80G में छूट योग्य नहीं; रसीद यही कहती है। हमारा 80G पंजीकरण नंबर सेटिंग्स › भुगतान में है।'],
      ['खातों में पैसा कहाँ जाता है', 'सामान्य फ़ंड का दान आय है (मिले दान); उद्देश्य वाला फ़ंड और अनुदान खर्च होने तक प्रतिबंधित फ़ंड और अनुदान में रहते हैं।'],
      ['कोई बटन नहीं दिख रहा', 'फ़ंड लेखा प्रबंधक और GM बनाते हैं; दान लेखा विभाग और कैशियर दर्ज करते हैं।']
    ],
    tips: ['दानदाता का PAN माँगें: बिना ID वाली फ़ॉर्म 10BD पंक्तियाँ अलग दिखती हैं।'] },
  ml: { t: 'സംഭാവനകളും ഫണ്ടുകളും', kw: 'ngo ട്രസ്റ്റ് സൊസൈറ്റി ലാഭേതര സംഭാവന ദാതാവ് 80g രസീത് ഫണ്ട് ഗ്രാന്റ് csr നിയന്ത്രിത കോർപ്പസ് ഫോം 10bd കോസ്റ്റ് സെന്റർ',
    sum: 'ഫണ്ടുകളും ഗ്രാന്റുകളും, 80G രസീതോടെ കിട്ടിയ സംഭാവനകൾ, ഓരോ ഫണ്ടും ചെലവാക്കിയത്, ഫോം 10BD-ക്കുള്ള വിവരം.',
    steps: [
      ['ഫണ്ടുകൾ ഉണ്ടാക്കുക', 'ഫണ്ടുകൾ എന്നതിൽ ഫണ്ട് ചേർക്കുക അമർത്തുക: പൊതു (വരുമാനം), ഒരു ലക്ഷ്യത്തിന് അല്ലെങ്കിൽ ഗ്രാന്റ് (അതിനായി സൂക്ഷിക്കുന്നത്), ആര് നൽകി, ബജറ്റ്, തീയതികൾ. ഓരോ ഫണ്ടിനും സ്വന്തം കോസ്റ്റ് സെന്റർ കിട്ടും.'],
      ['സംഭാവന രേഖപ്പെടുത്തുക', 'സംഭാവന രേഖപ്പെടുത്തുക അമർത്തുക: ദാതാവ് (ഒരു ഉപഭോക്താവ്), ഫണ്ട്, തുക, നൽകിയ രീതിയും റഫറൻസും, എവിടേക്ക്, ഫോം 10BD-യുടെ തരം, ദാതാവിന്റെ PAN, വിലാസം. ഉടൻ പോസ്റ്റ് ചെയ്യും, രസീത് പ്രിന്റിന് തുറക്കും.'],
      ['ഫണ്ടിൽ നിന്ന് ചെലവാക്കുക', 'വൗച്ചറുകളുടെയും ചെലവ് ബില്ലുകളുടെയും ചെലവ് വരികളിൽ ഫണ്ടിന്റെ കോസ്റ്റ് സെന്റർ ചേർക്കുക: ഫണ്ട് കിട്ടിയതും ചെലവായതും ബാക്കിയും, ബജറ്റിന്റെ എത്ര ഉപയോഗിച്ചു എന്നതും കാണിക്കും.'],
      ['ഫോം 10BD', 'ഫോം 10BD എന്നതിൽ സാമ്പത്തിക വർഷം നൽകി വർഷത്തെ സംഭാവനകൾ ഡൗൺലോഡ് ചെയ്ത് ആദായനികുതി പോർട്ടലിൽ അപ്‌ലോഡ് ചെയ്യുക.']
    ],
    ifs: [
      ['രസീതിൽ 80G ഇല്ല', '₹2,000-ൽ കൂടുതൽ പണം 80G വകുപ്പ് പ്രകാരം കിഴിവിന് അർഹമല്ല; രസീത് അത് പറയും. നമ്മുടെ 80G രജിസ്ട്രേഷൻ നമ്പർ സെറ്റിംഗ്സ് › പേയ്മെന്റുകളിൽ.'],
      ['കണക്കിൽ പണം എവിടേക്ക്', 'പൊതു ഫണ്ടിലെ സംഭാവന വരുമാനമാണ് (കിട്ടിയ സംഭാവനകൾ); ലക്ഷ്യമുള്ള ഫണ്ടും ഗ്രാന്റും ചെലവാകും വരെ നിയന്ത്രിത ഫണ്ടുകളിലും ഗ്രാന്റുകളിലും സൂക്ഷിക്കും.'],
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'ഫണ്ടുകൾ അക്കൗണ്ട്സ് മാനേജറും GM-ഉം ഉണ്ടാക്കും; സംഭാവനകൾ അക്കൗണ്ട്സും കാഷ്യറും രേഖപ്പെടുത്തും.']
    ],
    tips: ['ദാതാവിന്റെ PAN ചോദിക്കുക: ID ഇല്ലാത്ത ഫോം 10BD വരികൾ വേറെ കാണിക്കും.'] }
}];
