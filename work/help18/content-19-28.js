// Drop 19.28 Help content: the RFQ evaluation sheet.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    rfq: { add: [E(
      ['Comparing the quotes and choosing one', 'Once quotes are in, tap Compare and choose on the RFQ. Each vendor has a column. Landed cost comes first with its rank: it decides. For one item, its rate, discount and value are shown, the lowest in green. Then each parameter: delivery days, days of credit and the vendor rating, with its score out of 100, its weight and the points it gives; the points add up to the secondary score. Change the weights to see the effect at once, and Use these weights to keep them for this RFQ. Award from the sheet: a quote that is not the lowest landed cost needs a reason, and the weights used are recorded.'],
      ['कोटेशन की तुलना करके एक चुनना', 'कोटेशन आने पर RFQ पर तुलना करें और चुनें दबाएँ। हर विक्रेता का एक कॉलम है। पहले पहुँच लागत अपने क्रम के साथ: यही निर्णय करती है। एक सामान के लिए उसका दाम, छूट और मूल्य दिखते हैं, सबसे कम हरे में। फिर हर मापदंड: डिलीवरी के दिन, उधार के दिन और विक्रेता रेटिंग, 100 में से अंक, भार और उससे मिले अंक; अंक जुड़कर द्वितीयक अंक बनते हैं। भार बदलें और असर तुरंत देखें, और ये भार लगाएँ से इस RFQ के लिए रखें। तालिका से ही दें: सबसे कम पहुँच लागत न हो तो कारण चाहिए, और इस्तेमाल हुए भार दर्ज होते हैं।'],
      ['ക്വോട്ടുകൾ താരതമ്യം ചെയ്ത് ഒന്ന് തിരഞ്ഞെടുക്കൽ', 'ക്വോട്ടുകൾ വന്നാൽ RFQ-യിൽ താരതമ്യം ചെയ്ത് തിരഞ്ഞെടുക്കുക അമർത്തുക. ഓരോ വെണ്ടർക്കും ഒരു കോളം. ആദ്യം ലാൻഡഡ് കോസ്റ്റ് സ്ഥാനത്തോടെ: ഇതാണ് തീരുമാനിക്കുന്നത്. ഒരു ഇനത്തിന് അതിന്റെ നിരക്ക്, കിഴിവ്, മൂല്യം കാണിക്കും, ഏറ്റവും കുറഞ്ഞത് പച്ചയിൽ. പിന്നെ ഓരോ ഘടകവും: ഡെലിവറി ദിവസങ്ങൾ, ക്രെഡിറ്റ് ദിവസങ്ങൾ, വെണ്ടർ റേറ്റിംഗ്, 100-ൽ സ്കോർ, വെയ്റ്റ്, അത് നൽകുന്ന പോയിന്റ്; പോയിന്റുകൾ കൂട്ടിയാൽ രണ്ടാം സ്കോർ. വെയ്റ്റുകൾ മാറ്റി ഫലം ഉടൻ കാണുക, ഈ വെയ്റ്റുകൾ ഉപയോഗിക്കുക അമർത്തി ഈ RFQ-ക്ക് സൂക്ഷിക്കുക. ഷീറ്റിൽ നിന്ന് തന്നെ നൽകുക: ഏറ്റവും കുറഞ്ഞ ലാൻഡഡ് കോസ്റ്റ് അല്ലെങ്കിൽ കാരണം വേണം, ഉപയോഗിച്ച വെയ്റ്റുകൾ രേഖപ്പെടുത്തും.'],
      ['rfqView:ev.title', 'rfqEval:ev.save_weights'])] }
  },
  howto: [
    ['h_rfq_compare', 'rfq', 'Comparing the quotes and choosing one', 'How do I compare the quotes for an RFQ and choose one?', 'compare quotes rfq choose award weight weightage parameter score evaluation',
      'RFQ के कोटेशन की तुलना करके एक कैसे चुनूँ?', 'तुलना कोटेशन RFQ भार', 'ഒരു RFQ-യുടെ ക്വോട്ടുകൾ താരതമ്യം ചെയ്ത് എങ്ങനെ തിരഞ്ഞെടുക്കാം?', 'താരതമ്യം ക്വോട്ട് RFQ വെയ്റ്റ്']
  ],
  allow: {}
};
