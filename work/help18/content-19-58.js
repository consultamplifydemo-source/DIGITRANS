// Drop 19.58 Help content: the parties, items and stock lists for Excel.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
const csv = (what, hiWhat, mlWhat) => E(
  ['Taking the list to Excel', 'Download for Excel (CSV) saves the ' + what + ' you see (with the search and filters you set, every row, not just the first ones on the screen) as a file Excel opens. The headings are in your language.'],
  ['सूची Excel में ले जाना', 'Excel के लिए डाउनलोड करें (CSV) आपको दिख रही ' + hiWhat + ' (आपकी खोज और फ़िल्टर के साथ, हर पंक्ति, केवल स्क्रीन की पहली नहीं) ऐसी फ़ाइल में सहेजता है जिसे Excel खोलता है। शीर्षक आपकी भाषा में होते हैं।'],
  ['ലിസ്റ്റ് Excel-ലേക്ക്', 'Excel-നായി ഡൗൺലോഡ് ചെയ്യുക (CSV) നിങ്ങൾ കാണുന്ന ' + mlWhat + ' (നിങ്ങളുടെ തിരയലും ഫിൽട്ടറുകളും സഹിതം, എല്ലാ വരികളും, സ്ക്രീനിലെ ആദ്യത്തേത് മാത്രമല്ല) Excel തുറക്കുന്ന ഫയലായി സേവ് ചെയ്യും. തലക്കെട്ടുകൾ നിങ്ങളുടെ ഭാഷയിലായിരിക്കും.'],
  []);
module.exports = {
  topics: {
    party: { add: [csv('parties', 'पार्टियों की सूची', 'പാർട്ടികളുടെ ലിസ്റ്റ്')] },
    item: { add: [csv('items, with their GST, rate and stock', 'आइटम सूची, GST, दर और स्टॉक के साथ', 'ഇനങ്ങളുടെ ലിസ്റ്റ്, GST, നിരക്ക്, സ്റ്റോക്ക് സഹിതം')] },
    stock: { add: [csv('stock, place by place and batch by batch', 'स्टॉक सूची, जगह और बैच के अनुसार', 'സ്റ്റോക്ക് ലിസ്റ്റ്, സ്ഥലവും ബാച്ചും തിരിച്ച്')] }
  },
  howto: [], allow: {}
};
