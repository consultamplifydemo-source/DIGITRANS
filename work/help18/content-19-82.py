# Drop 19.82: an e-way bill when goods go back to a vendor. (title, text, hi title, hi text, ml title, ml text, audit keys)
DN = ("Goods going back above the e-way limit",
  "When a debit note sends goods back and they are worth more than the e-way limit with GST (₹50,000 unless Settings say otherwise), make the e-way bill on the e-way bill portal first. Before Post, enter the E-way bill number (12 digits) and the Vehicle number; posting without it is refused. Both are kept on the note and shown on it. A note for a rate difference or a discount moves no goods and asks for none.",
  "ई-वे सीमा से अधिक मूल्य का माल वापस जाना",
  "जब डेबिट नोट से माल वापस जाता है और जीएसटी सहित उसका मूल्य ई-वे सीमा से अधिक है (सेटिंग्स में अलग न हो तो ₹50,000), पहले ई-वे बिल पोर्टल पर ई-वे बिल बनाएं। पोस्ट करने से पहले ई-वे बिल नंबर (12 अंक) और वाहन नंबर दर्ज करें; इसके बिना पोस्ट करना अस्वीकार होता है। दोनों नोट पर रखे और दिखाए जाते हैं। दर के अंतर या छूट का नोट माल नहीं भेजता और कुछ नहीं मांगता।",
  "ഇ-വേ പരിധിക്ക് മുകളിൽ മൂല്യമുള്ള സാധനങ്ങൾ തിരികെ പോകുന്നത്",
  "ഡെബിറ്റ് നോട്ട് സാധനങ്ങൾ തിരികെ അയയ്ക്കുകയും ജിഎസ്ടി ഉൾപ്പെടെ അവയുടെ മൂല്യം ഇ-വേ പരിധിയേക്കാൾ കൂടുകയും ചെയ്താൽ (ക്രമീകരണങ്ങൾ മറിച്ചല്ലെങ്കിൽ ₹50,000), ആദ്യം ഇ-വേ ബിൽ പോർട്ടലിൽ ഇ-വേ ബിൽ ഉണ്ടാക്കുക. പോസ്റ്റ് ചെയ്യുന്നതിന് മുമ്പ് ഇ-വേ ബിൽ നമ്പറും (12 അക്കം) വാഹന നമ്പറും നൽകുക; അതില്ലാതെ പോസ്റ്റ് ചെയ്യുന്നത് നിരസിക്കും. രണ്ടും നോട്ടിൽ സൂക്ഷിച്ച് കാണിക്കും. നിരക്ക് വ്യത്യാസത്തിനോ കിഴിവിനോ ഉള്ള നോട്ട് സാധനങ്ങൾ നീക്കുന്നില്ല, ഒന്നും ചോദിക്കുന്നില്ല.")
RN = ("The vendor collects goods worth more than the e-way limit",
  "A return note shows what the goods are worth at the order's rate with GST. Above the e-way limit (₹50,000 unless Settings say otherwise), enter the E-way bill number and the Vehicle number before Collected; without them it is refused. Below the limit Collected needs nothing more.",
  "विक्रेता ई-वे सीमा से अधिक मूल्य का माल ले जाता है",
  "वापसी नोट ऑर्डर की दर पर जीएसटी सहित माल का मूल्य दिखाता है। ई-वे सीमा से अधिक होने पर (सेटिंग्स में अलग न हो तो ₹50,000) ले गए से पहले ई-वे बिल नंबर और वाहन नंबर दर्ज करें; इनके बिना अस्वीकार होता है। सीमा से कम होने पर ले गए के लिए और कुछ नहीं चाहिए।",
  "വെണ്ടർ ഇ-വേ പരിധിക്ക് മുകളിൽ മൂല്യമുള്ള സാധനങ്ങൾ കൊണ്ടുപോകുന്നു",
  "റിട്ടേൺ നോട്ട് ഓർഡറിന്റെ നിരക്കിൽ ജിഎസ്ടി ഉൾപ്പെടെ സാധനങ്ങളുടെ മൂല്യം കാണിക്കുന്നു. ഇ-വേ പരിധിക്ക് മുകളിലാണെങ്കിൽ (ക്രമീകരണങ്ങൾ മറിച്ചല്ലെങ്കിൽ ₹50,000) കൊണ്ടുപോയി എന്നതിന് മുമ്പ് ഇ-വേ ബിൽ നമ്പറും വാഹന നമ്പറും നൽകുക; അവയില്ലാതെ നിരസിക്കും. പരിധിക്ക് താഴെയാണെങ്കിൽ കൊണ്ടുപോയി എന്നതിന് മറ്റൊന്നും വേണ്ട.")
IFS = {'debit_notes': [DN + ([],)], 'returns': [RN + ([],)]}
