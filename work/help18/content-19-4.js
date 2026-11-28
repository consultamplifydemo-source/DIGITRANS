// Drop 19.4 Help content: the bank file for vendor payments.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    queue: { add: [E(
      ['Paying many vendors at once through the bank', 'Tick the bills, tap Bank file and upload the file in your bank\'s bulk payment page. Each vendor is one row, paid to its main bank account, with the bills as narration. A vendor with no bank account, or not yet verified, is listed apart: pay it another way. When the bank has paid, confirm each bill with the bank\'s reference. The tick boxes show to Accounts, not on bills held for the lab.'],
      ['बैंक से कई विक्रेताओं को एक साथ भुगतान', 'बिल चुनें, बैंक फ़ाइल दबाएँ और फ़ाइल को अपने बैंक के बल्क भुगतान पेज पर अपलोड करें। हर विक्रेता एक पंक्ति है, उसके मुख्य बैंक खाते में, बिलों के विवरण के साथ। जिस विक्रेता का बैंक खाता नहीं है या जो अभी सत्यापित नहीं है, वह अलग दिखता है: उसे दूसरे तरीके से चुकाएँ। बैंक के भुगतान करने पर हर बिल बैंक के संदर्भ के साथ पुष्टि करें। चुनने के बॉक्स लेखा विभाग को दिखते हैं, लैब के लिए रुके बिलों पर नहीं।'],
      ['ബാങ്ക് വഴി പല വെണ്ടർമാർക്ക് ഒരുമിച്ച് പണം നൽകൽ', 'ബില്ലുകൾ തിരഞ്ഞെടുത്ത് ബാങ്ക് ഫയൽ തൊട്ട് ഫയൽ നിങ്ങളുടെ ബാങ്കിന്റെ ബൾക്ക് പേയ്മെന്റ് പേജിൽ അപ്‌ലോഡ് ചെയ്യുക. ഓരോ വെണ്ടറും ഒരു വരിയാണ്, അതിന്റെ പ്രധാന ബാങ്ക് അക്കൗണ്ടിലേക്ക്, ബില്ലുകൾ വിവരണമായി. ബാങ്ക് അക്കൗണ്ട് ഇല്ലാത്തതോ ഇതുവരെ പരിശോധിക്കാത്തതോ ആയ വെണ്ടർ വേറെ കാണിക്കും: അവർക്ക് മറ്റൊരു വഴിയിൽ നൽകുക. ബാങ്ക് പണം നൽകിയാൽ ഓരോ ബില്ലും ബാങ്കിന്റെ റഫറൻസ് സഹിതം സ്ഥിരീകരിക്കുക. തിരഞ്ഞെടുക്കാനുള്ള ബോക്സുകൾ അക്കൗണ്ട്സിന് കാണും, ലാബിനായി തടഞ്ഞ ബില്ലുകളിൽ കാണില്ല.'],
      ['queue:pq.tick'])] }
  },
  howto: [
    ['h_bank_file', 'queue', 'Paying many vendors at once through the bank', 'How do I pay many vendors at once through the bank?', 'bank file bulk payment neft upload vendors',
      'बैंक से कई विक्रेताओं को एक साथ कैसे चुकाऊँ?', 'बैंक फ़ाइल बल्क भुगतान', 'ബാങ്ക് വഴി പല വെണ്ടർമാർക്ക് ഒരുമിച്ച് എങ്ങനെ പണം നൽകാം?', 'ബാങ്ക് ഫയൽ ബൾക്ക് പേയ്മെന്റ്']
  ],
  allow: {}
};
