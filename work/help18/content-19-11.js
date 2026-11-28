// Drop 19.11 Help content: the secondary score of quotes.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
const EN = ['What the secondary score means', 'Quotes are ranked by landed cost (price after discount plus freight), and the lowest is marked: that decides. Beside it the Secondary score, 0–100, weighs delivery time (fewest days best), payment terms (most days of credit best) and the vendor\'s monthly score; a new vendor has no record yet. It never changes the order of the list. When you choose a quote that is not the lowest, it is shown with the lowest so your reason can refer to it, and the approver sees both on the order. The weights are under Settings › purchase.'];
const HI = ['द्वितीयक अंक का अर्थ', 'कोटेशन पहुँच लागत (छूट के बाद दाम और भाड़ा) से क्रम में लगते हैं, और सबसे कम पर निशान होता है: वही तय करता है। उसके साथ द्वितीयक अंक, 0–100, डिलीवरी समय (कम दिन बेहतर), भुगतान शर्तें (अधिक उधार दिन बेहतर) और विक्रेता का मासिक अंक तौलता है; नए विक्रेता का अभी रिकॉर्ड नहीं होता। यह सूची का क्रम कभी नहीं बदलता। जब आप सबसे कम के अलावा कोई कोटेशन चुनते हैं, वह सबसे कम के साथ दिखाया जाता है ताकि आपका कारण उसका उल्लेख कर सके, और मंज़ूर करने वाला ऑर्डर पर दोनों देखता है। भार सेटिंग्स › खरीद में हैं।'];
const ML = ['രണ്ടാം സ്കോർ എന്താണ്', 'ക്വട്ടേഷനുകൾ ലാൻഡഡ് ചെലവ് (കിഴിവിന് ശേഷമുള്ള വിലയും കടത്തുകൂലിയും) അനുസരിച്ച് ക്രമീകരിക്കും, ഏറ്റവും കുറഞ്ഞത് അടയാളപ്പെടുത്തും: അതാണ് തീരുമാനിക്കുന്നത്. അതിനൊപ്പം രണ്ടാം സ്കോർ, 0–100, ഡെലിവറി സമയം (കുറഞ്ഞ ദിവസം നല്ലത്), പണമടവ് വ്യവസ്ഥ (കൂടുതൽ കടദിവസം നല്ലത്), വെണ്ടറുടെ പ്രതിമാസ സ്കോർ എന്നിവ തൂക്കും; പുതിയ വെണ്ടർക്ക് ഇതുവരെ രേഖയില്ല. ഇത് പട്ടികയുടെ ക്രമം ഒരിക്കലും മാറ്റില്ല. ഏറ്റവും കുറഞ്ഞതല്ലാത്ത ക്വട്ടേഷൻ തിരഞ്ഞെടുക്കുമ്പോൾ അത് ഏറ്റവും കുറഞ്ഞതിനൊപ്പം കാണിക്കും, നിങ്ങളുടെ കാരണത്തിൽ അത് പരാമർശിക്കാം, അംഗീകരിക്കുന്നയാൾ ഓർഡറിൽ രണ്ടും കാണും. ഭാരങ്ങൾ ക്രമീകരണങ്ങൾ › പർച്ചേസിൽ.'];
module.exports = {
  topics: {
    rfq: { add: [E(EN, HI, ML, [])] },
    buy: { add: [E(EN, HI, ML, [])] }
  },
  howto: [
    ['h_secondary', 'rfq', 'What the secondary score means', 'What is the secondary score on quotes?', 'secondary score quotes delivery payment terms vendor record compare',
      'कोटेशन पर द्वितीयक अंक क्या है?', 'द्वितीयक अंक कोटेशन', 'ക്വട്ടേഷനുകളിലെ രണ്ടാം സ്കോർ എന്താണ്?', 'രണ്ടാം സ്കോർ ക്വട്ടേഷൻ']
  ],
  allow: {}
};
