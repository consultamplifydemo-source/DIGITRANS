// Drop 19.7 Help content: optional items on quotations.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    quotes: { add: [E(
      ['Offering an item as an option', 'Tick Optional on a line: it is priced and printed, marked "Optional: not in the total", and the total leaves it out. When the customer accepts, Make the order asks which optional items they took; only those go on the order. At least one line must be firm.'],
      ['किसी वस्तु को विकल्प के रूप में देना', 'पंक्ति पर वैकल्पिक चुनें: उसका दाम लगता है और छपता है, "वैकल्पिक: कुल में नहीं" लिखा होता है, और कुल में नहीं जुड़ता। ग्राहक के मानने पर ऑर्डर बनाएँ पूछता है कि कौन सी वैकल्पिक वस्तुएँ लीं; केवल वही ऑर्डर में जाती हैं। कम से कम एक पंक्ति पक्की होनी चाहिए।'],
      ['ഒരു ഇനം ഐച്ഛികമായി വാഗ്ദാനം ചെയ്യൽ', 'വരിയിൽ ഐച്ഛികം തിരഞ്ഞെടുക്കുക: അതിന് വില കണക്കാക്കി അച്ചടിക്കും, "ഐച്ഛികം: ആകെയിൽ ഇല്ല" എന്ന് അടയാളപ്പെടുത്തും, ആകെയിൽ കൂട്ടില്ല. ഉപഭോക്താവ് സ്വീകരിക്കുമ്പോൾ ഓർഡർ ഉണ്ടാക്കുക ഏതെല്ലാം ഐച്ഛിക ഇനങ്ങൾ എടുത്തു എന്ന് ചോദിക്കും; അവ മാത്രം ഓർഡറിൽ പോകും. കുറഞ്ഞത് ഒരു വരിയെങ്കിലും ഉറപ്പായിരിക്കണം.'],
      [])] }
  },
  howto: [
    ['h_quote_optional', 'quotes', 'Offering an item as an option', 'How do I offer an item as an option in a quotation?', 'optional item quotation extra add-on',
      'कोटेशन में किसी वस्तु को विकल्प के रूप में कैसे दूँ?', 'वैकल्पिक वस्तु कोटेशन', 'ക്വട്ടേഷനിൽ ഒരു ഇനം ഐച്ഛികമായി എങ്ങനെ നൽകാം?', 'ഐച്ഛിക ഇനം ക്വട്ടേഷൻ']
  ],
  allow: {}
};
