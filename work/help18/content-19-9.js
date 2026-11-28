// Drop 19.9 Help content: selling on credit at the counter.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    pos: { add: [E(
      ['A regular customer pays later', 'Under Customer and second way of paying, pick the customer, tick On credit and enter what is paid now (0 for nothing). The rest stays due on the bill by the customer\'s payment terms and is collected as any bill. Only a named customer with a credit limit, within it; not the walk-in customer. On credit shows only when the manager has switched it on in Settings › sales. At closing, credit sales are listed apart: they are not in the drawer.'],
      ['नियमित ग्राहक बाद में चुकाएगा', 'ग्राहक और भुगतान का दूसरा तरीका में ग्राहक चुनें, उधार चुनें और अभी चुकाई रकम भरें (कुछ नहीं तो 0)। बाकी रकम ग्राहक की भुगतान शर्तों के अनुसार बिल पर बकाया रहती है और किसी भी बिल की तरह वसूली जाती है। केवल क्रेडिट सीमा वाला नामित ग्राहक, सीमा के भीतर; वॉक-इन ग्राहक नहीं। उधार तभी दिखता है जब मैनेजर ने सेटिंग्स › बिक्री में इसे चालू किया हो। बंद करते समय उधार बिक्री अलग दिखती है: वह दराज़ में नहीं होती।'],
      ['സ്ഥിരം ഉപഭോക്താവ് പിന്നീട് പണം നൽകും', 'ഉപഭോക്താവും പണമടയ്ക്കാനുള്ള രണ്ടാമത്തെ വഴിയും എന്നതിൽ ഉപഭോക്താവിനെ തിരഞ്ഞെടുത്ത്, കടമായി തിരഞ്ഞെടുത്ത്, ഇപ്പോൾ നൽകിയ തുക നൽകുക (ഒന്നുമില്ലെങ്കിൽ 0). ബാക്കി ഉപഭോക്താവിന്റെ പണമടവ് വ്യവസ്ഥകൾ പ്രകാരം ബില്ലിൽ കുടിശ്ശികയായി നിൽക്കും, ഏത് ബില്ലും പോലെ പിരിക്കും. ക്രെഡിറ്റ് പരിധിയുള്ള, പേരുള്ള ഉപഭോക്താവിന് മാത്രം, പരിധിക്കുള്ളിൽ; വാക്ക്-ഇൻ ഉപഭോക്താവിനില്ല. മാനേജർ ക്രമീകരണങ്ങൾ › വിൽപ്പനയിൽ ഓണാക്കിയാൽ മാത്രമേ കടമായി കാണൂ. അടയ്ക്കുമ്പോൾ കടമായുള്ള വിൽപ്പന വേറെ കാണിക്കും: അത് ഡ്രോയറിൽ ഇല്ല.'],
      ['pos:x.on_credit'])] }
  },
  howto: [
    ['h_counter_credit', 'pos', 'A regular customer pays later', 'A regular customer will pay later: how do I sell at the counter?', 'credit counter pay later udhaar regular customer',
      'नियमित ग्राहक बाद में चुकाएगा: काउंटर पर कैसे बेचूँ?', 'उधार काउंटर बाद में', 'സ്ഥിരം ഉപഭോക്താവ് പിന്നീട് പണം നൽകും: കൗണ്ടറിൽ എങ്ങനെ വിൽക്കാം?', 'കടം കൗണ്ടർ പിന്നീട്']
  ],
  allow: {}
};
