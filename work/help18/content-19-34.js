// Drops 19.33 and 19.34 Help content: Order again.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
const again = (who, en2, hi2, ml2) => E(
  ['Ordering the same again', 'On an order that has been sent, Order again makes a new draft ' + en2 + ' with the same items and quantities. Check the prices and quantities, change what you need and send it as usual: nothing is sent until you do.'],
  ['वही फिर से ऑर्डर करना', 'भेजे जा चुके ऑर्डर पर, फिर से ऑर्डर करें उन्हीं सामानों और मात्राओं के साथ ' + hi2 + ' नया ड्राफ़्ट बनाता है। दाम और मात्रा जाँचें, जो चाहिए बदलें और हमेशा की तरह भेजें: आपके भेजने तक कुछ नहीं जाता।'],
  ['അതേത് വീണ്ടും ഓർഡർ ചെയ്യൽ', 'അയച്ച ഓർഡറിൽ, വീണ്ടും ഓർഡർ ചെയ്യുക അതേ ഇനങ്ങളും അളവുകളുമായി ' + ml2 + ' പുതിയ ഡ്രാഫ്റ്റ് ഉണ്ടാക്കും. വിലയും അളവും പരിശോധിച്ച്, വേണ്ടത് മാറ്റി സാധാരണ പോലെ അയയ്ക്കുക: നിങ്ങൾ അയയ്ക്കും വരെ ഒന്നും പോകില്ല.'],
  [who]);
module.exports = {
  topics: {
    order: { add: [again('orderForm:so.again', 'for the same customer, at today\'s prices (discounts are not carried)', 'उसी ग्राहक के लिए आज के दाम पर (छूट साथ नहीं जाती)', 'അതേ ഉപഭോക്താവിനായി ഇന്നത്തെ വിലയിൽ (കിഴിവ് കൂടെ പോകില്ല)')] },
    buy: { add: [again('poView:so.again', 'to the same vendor, with the same rates (change them if they have moved)', 'उसी विक्रेता को, उन्हीं दरों पर (बदली हों तो बदलें)', 'അതേ വെണ്ടർക്ക്, അതേ നിരക്കുകളോടെ (മാറിയെങ്കിൽ മാറ്റുക)')] }
  },
  howto: [
    ['h_order_again', 'order', 'Ordering the same again', 'How do I repeat an earlier order?', 'repeat order again copy same reorder previous',
      'पिछला ऑर्डर फिर से कैसे करूँ?', 'फिर से ऑर्डर दोहराएँ', 'മുമ്പത്തെ ഓർഡർ വീണ്ടും എങ്ങനെ ചെയ്യാം?', 'വീണ്ടും ഓർഡർ ആവർത്തിക്കുക']
  ],
  allow: {}
};
