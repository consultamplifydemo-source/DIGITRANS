// Drop 19.46 Help content: a party named like one already there.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    party: { add: [E(
      ['It says a party with the same name already exists', 'A new customer or vendor whose trade or legal name matches a party already there (ignoring capitals, spaces and punctuation) is not saved at once: open that party instead (and add the customer or vendor role there), or say it is a different business and a separate party is made. Two parties with the same name are easy to mix up on orders and payments, so add the town to the name if they really differ.'],
      ['बताता है कि इस नाम की पार्टी पहले से है', 'जिस नए ग्राहक या विक्रेता का व्यापारिक या कानूनी नाम पहले से मौजूद पार्टी से मिलता है (बड़े अक्षर, जगह और चिह्न छोड़कर), वह तुरंत नहीं सहेजा जाता: उसके बजाय वह पार्टी खोलें (और वहाँ ग्राहक या विक्रेता की भूमिका जोड़ें), या बताएँ कि यह अलग व्यवसाय है और अलग पार्टी बन जाती है। एक ही नाम की दो पार्टियाँ ऑर्डर और भुगतान में आसानी से गड़बड़ाती हैं, इसलिए सचमुच अलग हों तो नाम में शहर जोड़ें।'],
      ['ഈ പേരിൽ ഒരു പാർട്ടി ഇതിനകം ഉണ്ടെന്ന് പറയുന്നു', 'വ്യാപാര പേരോ നിയമപരമായ പേരോ നിലവിലുള്ള പാർട്ടിയുമായി ചേരുന്ന (വലിയക്ഷരം, ഇടം, ചിഹ്നങ്ങൾ ഒഴിവാക്കി) പുതിയ ഉപഭോക്താവോ വെണ്ടറോ ഉടൻ സേവ് ചെയ്യില്ല: പകരം ആ പാർട്ടി തുറക്കുക (അവിടെ ഉപഭോക്താവ് അല്ലെങ്കിൽ വെണ്ടർ റോൾ ചേർക്കുക), അല്ലെങ്കിൽ ഇത് വേറെ സ്ഥാപനമാണെന്ന് പറഞ്ഞാൽ വേറെ പാർട്ടി ഉണ്ടാക്കും. ഒരേ പേരുള്ള രണ്ട് പാർട്ടികൾ ഓർഡറുകളിലും പേയ്മെന്റുകളിലും എളുപ്പം മാറിപ്പോകും, അതിനാൽ ശരിക്കും വ്യത്യസ്തമാണെങ്കിൽ പേരിൽ സ്ഥലം ചേർക്കുക.'],
      [])] }
  },
  howto: [], allow: {}
};
