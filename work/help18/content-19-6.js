// Drop 19.6 Help content: quotations in a foreign currency.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    quotes: { add: [E(
      ['A quotation in another currency', 'For a buyer abroad, pick the currency at the top: today\'s rate fills in (change it if agreed). Enter prices or amounts in that currency; they are before tax. The quotation and its PDF show the amounts in the currency and in rupees, and Make the order keeps the same currency, rate and amounts. The currency shows only when your company buys and sells in other currencies.'],
      ['दूसरी मुद्रा में कोटेशन', 'विदेशी खरीदार के लिए ऊपर मुद्रा चुनें: आज की दर भर जाती है (सहमति हो तो बदलें)। दाम या रकम उसी मुद्रा में भरें; वे कर से पहले हैं। कोटेशन और उसकी PDF रकम मुद्रा में और रुपये में दिखाते हैं, और ऑर्डर बनाएँ वही मुद्रा, दर और रकम रखता है। मुद्रा तभी दिखती है जब आपकी कंपनी दूसरी मुद्राओं में खरीद-बिक्री करती है।'],
      ['മറ്റൊരു കറൻസിയിൽ ക്വട്ടേഷൻ', 'വിദേശത്തുള്ള വാങ്ങുന്നയാൾക്ക് മുകളിൽ കറൻസി തിരഞ്ഞെടുക്കുക: ഇന്നത്തെ നിരക്ക് വരും (സമ്മതിച്ചാൽ മാറ്റുക). വിലയോ തുകയോ ആ കറൻസിയിൽ നൽകുക; അവ നികുതിക്ക് മുമ്പാണ്. ക്വട്ടേഷനും അതിന്റെ PDF-ഉം തുകകൾ കറൻസിയിലും രൂപയിലും കാണിക്കും, ഓർഡർ ഉണ്ടാക്കുക അതേ കറൻസിയും നിരക്കും തുകകളും നിലനിർത്തും. നിങ്ങളുടെ കമ്പനി മറ്റ് കറൻസികളിൽ വാങ്ങുകയും വിൽക്കുകയും ചെയ്യുമ്പോൾ മാത്രമേ കറൻസി കാണൂ.'],
      ['quoteForm:x.rate'])] }
  },
  howto: [
    ['h_quote_fx', 'quotes', 'A quotation in another currency', 'How do I quote a buyer abroad in dollars?', 'quotation dollar currency export foreign usd',
      'विदेशी खरीदार को डॉलर में कोटेशन कैसे दूँ?', 'कोटेशन डॉलर मुद्रा निर्यात', 'വിദേശ വാങ്ങുന്നയാൾക്ക് ഡോളറിൽ എങ്ങനെ ക്വട്ടേഷൻ നൽകാം?', 'ക്വട്ടേഷൻ ഡോളർ കറൻസി കയറ്റുമതി']
  ],
  allow: {}
};
