// Drop 19.2 Help content: the counter receipt for thermal printers.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    pos: { add: [E(
      ['A small receipt for the counter printer', 'After the sale tap Print the receipt: a narrow receipt for a thermal printer, with the tax, the total, the cash given and the change. The paper width (58 or 80 mm) is set by the manager in Settings › sales. Print the bill still gives the full A4 invoice.'],
      ['काउंटर प्रिंटर के लिए छोटी रसीद', 'बिक्री के बाद रसीद छापें दबाएँ: थर्मल प्रिंटर के लिए पतली रसीद, जिसमें कर, कुल, दिया गया नकद और वापस राशि हो। काग़ज़ की चौड़ाई (58 या 80 mm) मैनेजर सेटिंग्स › बिक्री में तय करते हैं। बिल छापें अब भी पूरा A4 बिल देता है।'],
      ['കൗണ്ടർ പ്രിന്ററിനായി ചെറിയ രസീത്', 'വിൽപ്പനയ്ക്ക് ശേഷം രസീത് അച്ചടിക്കുക തൊടുക: നികുതി, ആകെ, നൽകിയ പണം, തിരികെ നൽകേണ്ടത് എന്നിവയുള്ള, തെർമൽ പ്രിന്ററിനുള്ള ഇടുങ്ങിയ രസീത്. പേപ്പറിന്റെ വീതി (58 അല്ലെങ്കിൽ 80 mm) മാനേജർ ക്രമീകരണങ്ങൾ › വിൽപ്പനയിൽ നിശ്ചയിക്കും. ബിൽ അച്ചടിക്കുക ഇപ്പോഴും മുഴുവൻ A4 ബിൽ നൽകും.'],
      [])] }
  },
  howto: [
    ['h_receipt', 'pos', 'A small receipt for the counter printer', 'How do I print a small receipt at the counter?', 'receipt thermal printer slip counter',
      'काउंटर पर छोटी रसीद कैसे छापूँ?', 'रसीद थर्मल प्रिंटर', 'കൗണ്ടറിൽ ചെറിയ രസീത് എങ്ങനെ അച്ചടിക്കാം?', 'രസീത് തെർമൽ പ്രിന്റർ']
  ],
  allow: {}
};
