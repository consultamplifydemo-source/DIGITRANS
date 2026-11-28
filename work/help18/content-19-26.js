// Drop 19.26 Help content: a UPI QR on the bill.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    bill: { add: [E(
      ['A QR code to pay by UPI', 'When the bank account printed on bills has a UPI id (Chart of accounts › Bank and cash accounts), a bill with money still due shows Scan to pay by UPI: a QR code for what is due, to that UPI id, with the bill number in the note. The customer scans it with any UPI app. The QR is on the bill screen and its print; it goes once the bill is paid, and bills in another currency have none. The payment is still recorded under Collect.'],
      ['UPI से भुगतान के लिए QR कोड', 'जब बिल पर छपने वाले बैंक खाते में UPI आईडी हो (खातों का चार्ट › बैंक और नकद खाते), तो जिस बिल पर पैसा बाकी है उस पर UPI से भुगतान के लिए स्कैन करें दिखता है: बाकी राशि का, उस UPI आईडी पर, नोट में बिल नंबर के साथ एक QR कोड। ग्राहक किसी भी UPI ऐप से स्कैन करता है। QR बिल की स्क्रीन और उसके प्रिंट पर है; बिल चुकने पर हट जाता है, और दूसरी मुद्रा के बिलों पर नहीं होता। भुगतान फिर भी वसूली में दर्ज किया जाता है।'],
      ['UPI വഴി പണമടയ്ക്കാൻ QR കോഡ്', 'ബില്ലുകളിൽ അച്ചടിക്കുന്ന ബാങ്ക് അക്കൗണ്ടിന് UPI ഐഡി ഉണ്ടെങ്കിൽ (അക്കൗണ്ടുകളുടെ ചാർട്ട് › ബാങ്ക്, പണ അക്കൗണ്ടുകൾ), ഇനിയും പണം ബാക്കിയുള്ള ബില്ലിൽ UPI വഴി പണമടയ്ക്കാൻ സ്കാൻ ചെയ്യുക കാണാം: ബാക്കി തുകയ്ക്ക്, ആ UPI ഐഡിയിലേക്ക്, കുറിപ്പിൽ ബിൽ നമ്പറോടെ ഒരു QR കോഡ്. ഉപഭോക്താവ് ഏത് UPI ആപ്പ് കൊണ്ടും സ്കാൻ ചെയ്യും. QR ബില്ലിന്റെ സ്ക്രീനിലും പ്രിന്റിലുമുണ്ട്; ബിൽ അടച്ചാൽ പോകും, മറ്റ് കറൻസിയിലുള്ള ബില്ലുകളിൽ ഇല്ല. പണം എന്നിട്ടും കളക്റ്റിൽ രേഖപ്പെടുത്തണം.'],
      [])] }
  },
  howto: [
    ['h_bill_upi', 'bill', 'A QR code to pay by UPI', 'How do I put a UPI QR code on my bills?', 'upi qr code pay scan bill gpay phonepe paytm',
      'बिल पर UPI QR कोड कैसे लगाऊँ?', 'UPI QR बिल स्कैन', 'ബില്ലിൽ UPI QR കോഡ് എങ്ങനെ ചേർക്കാം?', 'UPI QR ബിൽ സ്കാൻ']
  ],
  allow: {}
};
