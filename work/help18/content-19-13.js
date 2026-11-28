// Drop 19.13 Help content: bank and cash accounts with overdraft and cash credit limits.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    coa: { add: [E(
      ['Adding a bank account, and overdraft or cash credit limits', 'Bank and cash accounts are listed on the Chart of accounts. Add a bank account makes the account and its ledger; the account number is typed twice and kept hidden. For an overdraft or cash credit account, enter the sanctioned limit: the list shows what is still available. When a payment would take an account beyond its limit (or below nil when it has none), the save shows a warning, or is refused, as set in Settings › payments. Only people who look after bank accounts see Add a bank account.'],
      ['बैंक खाता जोड़ना, और ओवरड्राफ्ट या कैश क्रेडिट सीमा', 'बैंक और नकद खाते खातों के चार्ट पर दिखते हैं। बैंक खाता जोड़ें खाता और उसका लेजर बनाता है; खाता संख्या दो बार भरी जाती है और छिपी रहती है। ओवरड्राफ्ट या कैश क्रेडिट खाते के लिए स्वीकृत सीमा भरें: सूची में दिखता है कि कितना अभी उपलब्ध है। जब कोई भुगतान खाते को उसकी सीमा से आगे (या सीमा न हो तो शून्य से नीचे) ले जाए, तो सहेजते समय चेतावनी आती है, या मना हो जाता है, जैसा सेटिंग्स › भुगतान में तय है। बैंक खाता जोड़ें केवल बैंक खाते देखने वालों को दिखता है।'],
      ['ബാങ്ക് അക്കൗണ്ട് ചേർക്കൽ, ഓവർഡ്രാഫ്റ്റ് അല്ലെങ്കിൽ ക്യാഷ് ക്രെഡിറ്റ് പരിധികൾ', 'ബാങ്ക്, പണ അക്കൗണ്ടുകൾ അക്കൗണ്ടുകളുടെ ചാർട്ടിൽ കാണാം. ബാങ്ക് അക്കൗണ്ട് ചേർക്കുക അക്കൗണ്ടും അതിന്റെ ലെഡ്ജറും ഉണ്ടാക്കും; അക്കൗണ്ട് നമ്പർ രണ്ടുതവണ നൽകും, മറച്ചുവയ്ക്കും. ഓവർഡ്രാഫ്റ്റ് അല്ലെങ്കിൽ ക്യാഷ് ക്രെഡിറ്റ് അക്കൗണ്ടിന് അനുവദിച്ച പരിധി നൽകുക: ഇനി എത്ര ലഭ്യമാണെന്ന് പട്ടികയിൽ കാണാം. ഒരു പേയ്മെന്റ് അക്കൗണ്ടിനെ പരിധിക്കപ്പുറം (പരിധിയില്ലെങ്കിൽ പൂജ്യത്തിന് താഴെ) കൊണ്ടുപോകുമ്പോൾ, സേവ് ചെയ്യുമ്പോൾ മുന്നറിയിപ്പ് കാണിക്കും, അല്ലെങ്കിൽ നിരസിക്കും, ക്രമീകരണങ്ങൾ › പേയ്മെന്റിൽ നിശ്ചയിച്ചതുപോലെ. ബാങ്ക് അക്കൗണ്ടുകൾ നോക്കുന്നവർക്ക് മാത്രമേ ബാങ്ക് അക്കൗണ്ട് ചേർക്കുക കാണൂ.'],
      ['coa:x.add_bank'])] }
  },
  howto: [
    ['h_add_bank', 'coa', 'Adding a bank account, and overdraft or cash credit limits', 'How do I add a new bank account?', 'bank account add overdraft cash credit limit ifsc',
      'नया बैंक खाता कैसे जोड़ूँ?', 'बैंक खाता जोड़ें ओवरड्राफ्ट', 'പുതിയ ബാങ്ക് അക്കൗണ്ട് എങ്ങനെ ചേർക്കാം?', 'ബാങ്ക് അക്കൗണ്ട് ഓവർഡ്രാഫ്റ്റ്']
  ],
  allow: {}
};
