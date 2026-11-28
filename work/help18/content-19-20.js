// Drop 19.20 Help content: the last rate ordered from this vendor on purchase order lines.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    buy: { add: [E(
      ['What did we pay this vendor last time?', 'Once the vendor is picked, each line shows Last from this vendor: the rate after discount, before GST, on the last approved order to this vendor for that item, with its date and number. Drafts and cancelled orders do not count. Last bought, beside it, is the last rate from any vendor.'],
      ['इस विक्रेता को पिछली बार क्या दिया?', 'विक्रेता चुनने के बाद हर पंक्ति में इस विक्रेता से पिछली बार दिखता है: उस सामान के लिए इस विक्रेता को पिछले स्वीकृत ऑर्डर का छूट के बाद, GST से पहले का दाम, उसकी तारीख और नंबर के साथ। ड्राफ़्ट और रद्द ऑर्डर नहीं गिने जाते। पास में पिछली ख़रीद किसी भी विक्रेता से पिछला दाम है।'],
      ['ഈ വെണ്ടർക്ക് കഴിഞ്ഞ തവണ എത്ര നൽകി?', 'വെണ്ടറെ തിരഞ്ഞെടുത്താൽ, ഓരോ വരിയിലും ഈ വെണ്ടറിൽ നിന്ന് കഴിഞ്ഞ തവണ കാണാം: ആ ഇനത്തിന് ഈ വെണ്ടർക്കുള്ള അവസാന അംഗീകൃത ഓർഡറിലെ കിഴിവിന് ശേഷവും GST-ക്ക് മുമ്പുമുള്ള നിരക്ക്, തീയതിയും നമ്പറും സഹിതം. ഡ്രാഫ്റ്റും റദ്ദാക്കിയ ഓർഡറുകളും കണക്കാക്കില്ല. തൊട്ടടുത്തുള്ള അവസാനം വാങ്ങിയത് ഏത് വെണ്ടറിൽ നിന്നുമുള്ള അവസാന നിരക്കാണ്.'],
      [])] }
  },
  howto: [], allow: {}
};
