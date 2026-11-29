// Drop 21.15 Help topic: marketplace payouts.
module.exports = [{
  id: 'settlements', g: 'accounts', tiles: ['settlements'], icon: 'account_balance_wallet', pages: ['settlements'], by: ['ops.mkp_settlement.create'], rel: ['collect', 'vouchers', 'online'],
  en: { t: 'Marketplace payouts', kw: 'marketplace amazon flipkart meesho settlement payout commission fees tcs tds reconciliation order reference',
    sum: 'A marketplace\'s settlement file matched to our bills; the payout posted as a receipt and the fees and TCS as a payment voucher.',
    steps: [
      ['Bring in the file', 'Tap Bring in a settlement: the marketplace, the customer our bills to it are made to, the bank it was paid into, the day and the payout reference, then pick the settlement file (CSV).'],
      ['Check the match', 'Each order reference is matched to our bill (its order\'s PO number or the bill number). Lines with no bill, settled before, or whose sale less fees, TCS and TDS is not the payout are shown in red.'],
      ['Post', 'Tap Post the matched orders: a receipt of the sale less TDS (TDS kept back) settles those bills, and a draft payment voucher takes the fees and TCS out of the bank, for Accounts to post. The bank then shows the payout.']
    ],
    ifs: [
      ['Lines were left out', 'Post them from a later file once their bills are made; a line is never settled twice.'],
      ['Where the fees and TCS go', 'Fees to Marketplace commission and fees (5345), TCS to TCS collected by marketplaces (1496), to claim in the GST return.'],
      ['Bring in a settlement is missing', 'Settlements are posted by the Accounts Manager and the Accountant.', ['*right', 'settlements:mkp.new']]
    ],
    tips: ['Put the marketplace\'s order number in the order\'s PO number (Online orders does this) so the file matches by itself.'] },
  hi: { t: 'मार्केटप्लेस भुगतान', kw: 'मार्केटप्लेस अमेज़न फ़्लिपकार्ट मीशो सेटलमेंट भुगतान कमीशन फ़ीस tcs tds मिलान ऑर्डर संदर्भ',
    sum: 'मार्केटप्लेस की सेटलमेंट फ़ाइल हमारे बिलों से मिलाई; भुगतान रसीद के रूप में और फ़ीस व TCS भुगतान वाउचर के रूप में।',
    steps: [
      ['फ़ाइल लाएँ', 'सेटलमेंट लाएँ दबाएँ: मार्केटप्लेस, हमारे बिल किस ग्राहक को, किस बैंक में आया, दिन और भुगतान संदर्भ, फिर सेटलमेंट फ़ाइल (CSV) चुनें।'],
      ['मिलान देखें', 'हर ऑर्डर संदर्भ हमारे बिल से मिलता है (उसके ऑर्डर का PO नंबर या बिल नंबर)। बिना बिल, पहले सेटल, या जिनकी बिक्री से फ़ीस, TCS और TDS घटाकर भुगतान नहीं बनता, वे लाल में दिखते हैं।'],
      ['पोस्ट करें', 'मिलान हुए ऑर्डर पोस्ट करें दबाएँ: बिक्री घटा TDS (TDS रोका) की रसीद उन बिलों को निपटाती है, और एक ड्राफ़्ट भुगतान वाउचर फ़ीस और TCS बैंक से निकालता है, लेखा विभाग पोस्ट करे। फिर बैंक में भुगतान दिखता है।']
    ],
    ifs: [
      ['पंक्तियाँ छूट गईं', 'उनके बिल बनने पर बाद की फ़ाइल से पोस्ट करें; कोई पंक्ति दो बार सेटल नहीं होती।'],
      ['फ़ीस और TCS कहाँ जाते हैं', 'फ़ीस मार्केटप्लेस कमीशन और फ़ीस (5345) में, TCS मार्केटप्लेस द्वारा TCS (1496) में, GST रिटर्न में दावा करने के लिए।'],
      ['सेटलमेंट लाएँ नहीं दिख रहा', 'सेटलमेंट लेखा प्रबंधक और लेखाकार पोस्ट करते हैं।']
    ],
    tips: ['मार्केटप्लेस का ऑर्डर नंबर ऑर्डर के PO नंबर में रखें (ऑनलाइन ऑर्डर यह करता है) ताकि फ़ाइल अपने आप मिल जाए।'] },
  ml: { t: 'മാർക്കറ്റ്പ്ലേസ് പേഔട്ടുകൾ', kw: 'മാർക്കറ്റ്പ്ലേസ് ആമസോൺ ഫ്ലിപ്കാർട്ട് മീഷോ സെറ്റിൽമെന്റ് പേഔട്ട് കമ്മീഷൻ ഫീസ് tcs tds ഒത്തുനോക്കൽ ഓർഡർ റഫറൻസ്',
    sum: 'മാർക്കറ്റ്പ്ലേസിന്റെ സെറ്റിൽമെന്റ് ഫയൽ നമ്മുടെ ബില്ലുകളുമായി ഒത്തുനോക്കി; പേഔട്ട് രസീതായും ഫീസും TCS-ഉം പേയ്മെന്റ് വൗച്ചറായും.',
    steps: [
      ['ഫയൽ കൊണ്ടുവരിക', 'സെറ്റിൽമെന്റ് കൊണ്ടുവരിക അമർത്തുക: മാർക്കറ്റ്പ്ലേസ്, നമ്മുടെ ബില്ലുകൾ ഏത് ഉപഭോക്താവിന്, ഏത് ബാങ്കിൽ വന്നു, ദിവസം, പേഔട്ട് റഫറൻസ്, പിന്നെ സെറ്റിൽമെന്റ് ഫയൽ (CSV) തിരഞ്ഞെടുക്കുക.'],
      ['ഒത്തുനോക്കൽ കാണുക', 'ഓരോ ഓർഡർ റഫറൻസും നമ്മുടെ ബില്ലുമായി ഒത്തുനോക്കും (അതിന്റെ ഓർഡറിന്റെ PO നമ്പർ അല്ലെങ്കിൽ ബിൽ നമ്പർ). ബില്ലില്ലാത്തത്, മുമ്പ് സെറ്റിൽ ചെയ്തത്, അല്ലെങ്കിൽ വിൽപ്പനയിൽ നിന്ന് ഫീസും TCS-ഉം TDS-ഉം കുറച്ചാൽ പേഔട്ട് വരാത്തവ ചുവപ്പിൽ.'],
      ['പോസ്റ്റ് ചെയ്യുക', 'ഒത്തുവന്ന ഓർഡറുകൾ പോസ്റ്റ് ചെയ്യുക അമർത്തുക: വിൽപ്പനയിൽ നിന്ന് TDS കുറച്ച രസീത് (TDS പിടിച്ചത്) ആ ബില്ലുകൾ തീർക്കും, ഒരു ഡ്രാഫ്റ്റ് പേയ്മെന്റ് വൗച്ചർ ഫീസും TCS-ഉം ബാങ്കിൽ നിന്ന് എടുക്കും, അക്കൗണ്ട്സ് പോസ്റ്റ് ചെയ്യാൻ. അപ്പോൾ ബാങ്കിൽ പേഔട്ട് കാണിക്കും.']
    ],
    ifs: [
      ['വരികൾ ഒഴിവാക്കി', 'അവയുടെ ബില്ലുകൾ ഉണ്ടായാൽ പിന്നീടുള്ള ഫയലിൽ നിന്ന് പോസ്റ്റ് ചെയ്യുക; ഒരു വരിയും രണ്ടുതവണ സെറ്റിൽ ആകില്ല.'],
      ['ഫീസും TCS-ഉം എവിടേക്ക്', 'ഫീസ് മാർക്കറ്റ്പ്ലേസ് കമ്മീഷനും ഫീസും (5345), TCS മാർക്കറ്റ്പ്ലേസുകൾ പിരിച്ച TCS (1496), GST റിട്ടേണിൽ അവകാശപ്പെടാൻ.'],
      ['സെറ്റിൽമെന്റ് കൊണ്ടുവരിക കാണുന്നില്ല', 'സെറ്റിൽമെന്റുകൾ അക്കൗണ്ട്സ് മാനേജറും അക്കൗണ്ടന്റും പോസ്റ്റ് ചെയ്യും.']
    ],
    tips: ['മാർക്കറ്റ്പ്ലേസിന്റെ ഓർഡർ നമ്പർ ഓർഡറിന്റെ PO നമ്പറിൽ വെക്കുക (ഓൺലൈൻ ഓർഡറുകൾ ഇത് ചെയ്യും), ഫയൽ തനിയെ ഒത്തുവരും.'] }
}];
