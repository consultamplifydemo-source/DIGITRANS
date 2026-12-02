# Drop 19.86: amendments checked against the budget. (title, text, hi title, hi text, ml title, ml text, keys)
AM = ("An amendment that goes over the budget",
  "When an amendment raises an order's value and the budget is checked (Settings: budget check warn or block), the new value is checked as sending the order was: the pop-up Over the budget shows the ledger, what is budgeted and used. With warn you may Go ahead with a reason (it is kept as over the budget); with block it is stopped until someone allowed lets it through (Ask for it to be allowed). Lowering an order is never stopped.",
  "बजट से अधिक जाने वाला संशोधन",
  "जब संशोधन से ऑर्डर का मूल्य बढ़ता है और बजट जांचा जाता है (सेटिंग्स: बजट जांच warn या block), तो नया मूल्य वैसे ही जांचा जाता है जैसे ऑर्डर भेजते समय: बजट से अधिक पॉप-अप खाता, बजट और उपयोग दिखाता है। warn में आप कारण देकर आगे बढ़ें कर सकते हैं (यह बजट से अधिक के रूप में रखा जाता है); block में अनुमति मिलने तक रुका रहता है (अनुमति के लिए पूछें)। ऑर्डर घटाना कभी नहीं रुकता।",
  "ബജറ്റ് കവിയുന്ന ഭേദഗതി",
  "ഭേദഗതി ഓർഡറിന്റെ മൂല്യം കൂട്ടുകയും ബജറ്റ് പരിശോധിക്കുകയും ചെയ്യുമ്പോൾ (ക്രമീകരണങ്ങൾ: ബജറ്റ് പരിശോധന warn അല്ലെങ്കിൽ block), ഓർഡർ അയയ്ക്കുമ്പോൾ എന്നപോലെ പുതിയ മൂല്യം പരിശോധിക്കും: ബജറ്റ് കവിയുന്നു പോപ്പ്-അപ്പ് ലെഡ്ജർ, ബജറ്റ്, ഉപയോഗം എന്നിവ കാണിക്കും. warn-ൽ കാരണം നൽകി മുന്നോട്ട് പോകാം (ബജറ്റ് കവിഞ്ഞതായി സൂക്ഷിക്കും); block-ൽ അനുമതി ലഭിക്കുന്നതുവരെ നിർത്തും (അനുവദിക്കാൻ ചോദിക്കുക). ഓർഡർ കുറയ്ക്കുന്നത് ഒരിക്കലും നിർത്തില്ല.")
IFS = {'buy': [AM + ([],)], 'budgets': [AM + ([],)]}
