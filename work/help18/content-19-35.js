// Drop 19.35 Help content: the WhatsApp payment reminder from a bill.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    bill: { add: [E(
      ['Reminding a customer to pay', 'A bill with money still due shows Remind on WhatsApp when the customer has a mobile number. It opens WhatsApp with a message naming the bill, its date, what is due and by when, and the UPI link to pay when the bill has one. Check it and send it from WhatsApp. Bills in another currency do not show it.'],
      ['ग्राहक को भुगतान की याद दिलाना', 'जिस बिल पर पैसा बाकी है, ग्राहक का मोबाइल नंबर होने पर उस पर WhatsApp पर याद दिलाएँ दिखता है। यह WhatsApp में संदेश खोलता है जिसमें बिल, उसकी तारीख, कितना बाकी है और कब तक, और बिल पर हो तो भुगतान का UPI लिंक होता है। जाँचें और WhatsApp से भेजें। दूसरी मुद्रा के बिलों पर यह नहीं दिखता।'],
      ['പണമടയ്ക്കാൻ ഉപഭോക്താവിനെ ഓർമ്മിപ്പിക്കൽ', 'ഇനിയും പണം ബാക്കിയുള്ള ബില്ലിൽ, ഉപഭോക്താവിന് മൊബൈൽ നമ്പറുണ്ടെങ്കിൽ WhatsApp-ൽ ഓർമ്മിപ്പിക്കുക കാണാം. ബിൽ, തീയതി, ബാക്കി തുക, എന്ന് വരെ എന്നിവയും ബില്ലിലുണ്ടെങ്കിൽ പണമടയ്ക്കാനുള്ള UPI ലിങ്കും ഉള്ള സന്ദേശവുമായി അത് WhatsApp തുറക്കും. പരിശോധിച്ച് WhatsApp-ൽ നിന്ന് അയയ്ക്കുക. മറ്റ് കറൻസിയിലുള്ള ബില്ലുകളിൽ ഇത് കാണില്ല.'],
      [])] }
  },
  howto: [
    ['h_bill_remind', 'bill', 'Reminding a customer to pay', 'How do I remind a customer to pay a bill?', 'remind payment whatsapp due customer pay reminder',
      'ग्राहक को बिल चुकाने की याद कैसे दिलाऊँ?', 'याद भुगतान WhatsApp', 'ബിൽ അടയ്ക്കാൻ ഉപഭോക്താവിനെ എങ്ങനെ ഓർമ്മിപ്പിക്കാം?', 'ഓർമ്മിപ്പിക്കുക പണം WhatsApp']
  ],
  allow: {}
};
