// Drop 19.19 Help content: the last price billed to this customer on order lines.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    order: { add: [E(
      ['What did this customer pay last time?', 'Once the customer is picked, each line shows Last to this customer: the price per unit before tax, after discount, of the last bill to this customer for that item, with the bill date and number. A cancelled bill does not count. It is shown to help, not applied: the price on the order still comes from the price list.'],
      ['इस ग्राहक ने पिछली बार क्या दिया?', 'ग्राहक चुनने के बाद हर पंक्ति में इस ग्राहक को पिछली बार दिखता है: उस सामान के लिए इस ग्राहक के पिछले बिल का टैक्स से पहले, छूट के बाद प्रति इकाई दाम, बिल की तारीख और नंबर के साथ। रद्द बिल नहीं गिना जाता। यह केवल जानकारी के लिए है, लगाया नहीं जाता: ऑर्डर पर दाम अब भी मूल्य सूची से आता है।'],
      ['ഈ ഉപഭോക്താവ് കഴിഞ്ഞ തവണ എത്ര നൽകി?', 'ഉപഭോക്താവിനെ തിരഞ്ഞെടുത്താൽ, ഓരോ വരിയിലും ഈ ഉപഭോക്താവിന് കഴിഞ്ഞ തവണ കാണാം: ആ ഇനത്തിന് ഈ ഉപഭോക്താവിനുള്ള അവസാന ബില്ലിലെ നികുതിക്ക് മുമ്പും കിഴിവിന് ശേഷവുമുള്ള ഒരു യൂണിറ്റ് വില, ബില്ലിന്റെ തീയതിയും നമ്പറും സഹിതം. റദ്ദാക്കിയ ബിൽ കണക്കാക്കില്ല. ഇത് സഹായത്തിന് മാത്രം, പ്രയോഗിക്കില്ല: ഓർഡറിലെ വില ഇപ്പോഴും വില പട്ടികയിൽ നിന്നാണ്.'],
      [])] }
  },
  howto: [], allow: {}
};
