# Drop 19.79: scanning at the gate and on the day-end count, the order's QR, the GST portal look-up, the booking page finished.
# Each item: (title, text, hindi title, hindi text, malayalam title, malayalam text, audit keys)
GATE = ("Scanning the order number",
  "Tap Scan the order number and scan the QR on our purchase order the vendor brought, or type the order number from their challan: the order is picked for the arrival. An order not yet approved, cancelled or fully received is not offered (Not an order we are waiting for).",
  "ऑर्डर नंबर स्कैन करना",
  "ऑर्डर नंबर स्कैन करें दबाएं और विक्रेता के लाए हमारे खरीद ऑर्डर का QR स्कैन करें, या उनके चालान से ऑर्डर नंबर टाइप करें: आगमन के लिए वह ऑर्डर चुन लिया जाता है। जो ऑर्डर अभी स्वीकृत नहीं, रद्द या पूरा प्राप्त हो चुका है, वह नहीं मिलता (यह ऐसा ऑर्डर नहीं जिसकी हम प्रतीक्षा कर रहे हैं)।",
  "ഓർഡർ നമ്പർ സ്കാൻ ചെയ്യൽ",
  "ഓർഡർ നമ്പർ സ്കാൻ ചെയ്യുക തൊട്ട് വെണ്ടർ കൊണ്ടുവന്ന ഞങ്ങളുടെ പർച്ചേസ് ഓർഡറിലെ QR സ്കാൻ ചെയ്യുക, അല്ലെങ്കിൽ അവരുടെ ചലാനിലെ ഓർഡർ നമ്പർ ടൈപ്പ് ചെയ്യുക: വരവിനായി ആ ഓർഡർ തിരഞ്ഞെടുക്കും. അംഗീകരിക്കാത്തതോ റദ്ദാക്കിയതോ മുഴുവൻ ലഭിച്ചതോ ആയ ഓർഡർ കിട്ടില്ല (ഞങ്ങൾ കാത്തിരിക്കുന്ന ഓർഡറല്ല).")
COUNT = ("Scanning an item on the day-end sheet",
  "On an open sheet, tap Scan and scan the item's label or bar code (or type its code): the page goes to that item's closing count box. An item not on today's sheet is said so (Not in this count).",
  "दिन के अंत की शीट पर आइटम स्कैन करना",
  "खुली शीट पर स्कैन दबाएं और आइटम का लेबल या बार कोड स्कैन करें (या कोड टाइप करें): पेज उस आइटम के अंतिम गिनती बॉक्स पर पहुंच जाता है। जो आइटम आज की शीट पर नहीं है, उसके लिए बताया जाता है (इस गिनती में नहीं)।",
  "ദിവസാവസാന ഷീറ്റിൽ ഇനം സ്കാൻ ചെയ്യൽ",
  "തുറന്ന ഷീറ്റിൽ സ്കാൻ തൊട്ട് ഇനത്തിന്റെ ലേബലോ ബാർ കോഡോ സ്കാൻ ചെയ്യുക (അല്ലെങ്കിൽ കോഡ് ടൈപ്പ് ചെയ്യുക): പേജ് ആ ഇനത്തിന്റെ അവസാന എണ്ണൽ ബോക്സിലേക്ക് പോകും. ഇന്നത്തെ ഷീറ്റിലില്ലാത്ത ഇനമാണെങ്കിൽ അത് പറയും (ഈ എണ്ണലിലില്ല).")
BUY = ("The QR on the printed order",
  "An approved purchase order shows a QR in its corner. Print it for the vendor: at the gate it is scanned to pick the order for the arrival.",
  "छपे ऑर्डर पर QR",
  "स्वीकृत खरीद ऑर्डर के कोने में एक QR दिखता है। इसे विक्रेता के लिए प्रिंट करें: गेट पर इसे स्कैन करके आगमन के लिए ऑर्डर चुना जाता है।",
  "അച്ചടിച്ച ഓർഡറിലെ QR",
  "അംഗീകരിച്ച പർച്ചേസ് ഓർഡറിന്റെ മൂലയിൽ ഒരു QR കാണാം. വെണ്ടർക്കായി അത് പ്രിന്റ് ചെയ്യുക: ഗേറ്റിൽ അത് സ്കാൻ ചെയ്ത് വരവിനായി ഓർഡർ തിരഞ്ഞെടുക്കും.")
VERIFY = ("Checking the GST number on the portal",
  "Beside Checked on the GST portal, Look it up on the GST portal (GSTIN copied) opens the portal's search with the GST number copied: paste it, type the captcha, and tick only when the registration shows Active. The portal asks for a captcha, so DigiTrans cannot look it up by itself.",
  "पोर्टल पर जीएसटी नंबर जांचना",
  "जीएसटी पोर्टल पर जांचा के पास, जीएसटी पोर्टल पर देखें (GSTIN कॉपी हो गया) पोर्टल की खोज खोलता है और जीएसटी नंबर कॉपी कर देता है: उसे पेस्ट करें, कैप्चा टाइप करें, और तभी टिक करें जब पंजीकरण Active दिखे। पोर्टल कैप्चा मांगता है, इसलिए DigiTrans खुद नहीं देख सकता।",
  "പോർട്ടലിൽ ജിഎസ്ടി നമ്പർ പരിശോധിക്കൽ",
  "ജിഎസ്ടി പോർട്ടലിൽ പരിശോധിച്ചു എന്നതിനരികെ, ജിഎസ്ടി പോർട്ടലിൽ നോക്കുക (GSTIN പകർത്തി) ജിഎസ്ടി നമ്പർ പകർത്തി പോർട്ടലിന്റെ തിരയൽ തുറക്കുന്നു: അത് പേസ്റ്റ് ചെയ്ത് ക്യാപ്ച ടൈപ്പ് ചെയ്യുക, രജിസ്ട്രേഷൻ Active എന്ന് കാണുമ്പോൾ മാത്രം ടിക്ക് ചെയ്യുക. പോർട്ടൽ ക്യാപ്ച ചോദിക്കുന്നതിനാൽ DigiTrans-ന് സ്വയം നോക്കാനാവില്ല.")
MANY = ("Declining several requests together",
  "When more than one request waits, each has a tick box. Tick them and tap Decline the ticked, then give one reason (the customers see it): each is declined in turn. One that someone else decided meanwhile stops the rest and says so.",
  "कई अनुरोध एक साथ अस्वीकार करना",
  "जब एक से अधिक अनुरोध प्रतीक्षा में हों, हर एक के पास टिक बॉक्स होता है। उन्हें टिक करें और चुने हुए अस्वीकार करें दबाएं, फिर एक कारण दें (ग्राहक उसे देखते हैं): हर एक बारी-बारी से अस्वीकार होता है। जिसे इस बीच किसी और ने तय कर दिया, वह बाकी को रोक देता है और बताता है।",
  "പല അഭ്യർത്ഥനകളും ഒരുമിച്ച് നിരസിക്കൽ",
  "ഒന്നിലധികം അഭ്യർത്ഥനകൾ കാത്തിരിക്കുമ്പോൾ ഓരോന്നിനും ടിക്ക് ബോക്സ് ഉണ്ട്. അവ ടിക്ക് ചെയ്ത് തിരഞ്ഞെടുത്തവ നിരസിക്കുക തൊടുക, പിന്നെ ഒരു കാരണം നൽകുക (ഉപഭോക്താക്കൾ അത് കാണും): ഓരോന്നും ക്രമമായി നിരസിക്കും. ഇതിനിടെ മറ്റൊരാൾ തീരുമാനിച്ച ഒന്നുണ്ടെങ്കിൽ ബാക്കി നിർത്തി അത് പറയും.")
CHANGED = ("The customer changed or cancelled",
  "From their status link a customer may change the time (or the days) or cancel, until it starts. A change waits for confirmation again, even one confirmed before, and shows Changed online; the old time is freed. A cancel frees the time. Whoever confirmed it and those it was put to are told. A customer abroad picks their country for the mobile. One mobile, and one phone or computer, may have only as many requests waiting as Settings allow.",
  "ग्राहक ने बदला या रद्द किया",
  "अपने स्थिति लिंक से ग्राहक शुरू होने तक समय (या दिन) बदल सकता है या रद्द कर सकता है। बदलाव फिर से पुष्टि की प्रतीक्षा करता है, पहले पुष्टि हुआ भी, और ऑनलाइन बदला गया दिखाता है; पुराना समय खाली हो जाता है। रद्द करने से समय खाली होता है। जिसने पुष्टि की और जिनसे पूछा गया, उन्हें बताया जाता है। विदेश का ग्राहक मोबाइल के लिए अपना देश चुनता है। एक मोबाइल, और एक फोन या कंप्यूटर, के उतने ही अनुरोध प्रतीक्षा में रह सकते हैं जितने सेटिंग्स में तय हैं।",
  "ഉപഭോക്താവ് മാറ്റുകയോ റദ്ദാക്കുകയോ ചെയ്തു",
  "തുടങ്ങുന്നതുവരെ സ്റ്റാറ്റസ് ലിങ്കിൽ നിന്ന് ഉപഭോക്താവിന് സമയം (അല്ലെങ്കിൽ ദിവസങ്ങൾ) മാറ്റാനോ റദ്ദാക്കാനോ കഴിയും. മാറ്റം വീണ്ടും സ്ഥിരീകരണത്തിനായി കാത്തിരിക്കും, മുമ്പ് സ്ഥിരീകരിച്ചതും, ഓൺലൈനായി മാറ്റി എന്ന് കാണിക്കും; പഴയ സമയം ഒഴിവാകും. റദ്ദാക്കിയാൽ സമയം ഒഴിവാകും. സ്ഥിരീകരിച്ചയാളെയും ചോദിച്ചവരെയും അറിയിക്കും. വിദേശത്തുള്ള ഉപഭോക്താവ് മൊബൈലിനായി രാജ്യം തിരഞ്ഞെടുക്കുന്നു. ഒരു മൊബൈലിനും ഒരു ഫോണിനോ കമ്പ്യൂട്ടറിനോ ക്രമീകരണങ്ങൾ അനുവദിക്കുന്നത്ര അഭ്യർത്ഥനകൾ മാത്രമേ കാത്തിരിക്കാനാവൂ.")
IFS = {
 'gate': [GATE + ([],)],
 'count': [COUNT + ([],)],
 'buy': [BUY + ([],)],
 'verify_parties': [VERIFY + ([],)],
 'appointments': [MANY + (['appointments:bk.pick', 'appointments:bk.decline_ticked'],), CHANGED + ([],)],
 'bookings': [MANY + (['bookings:bk.pick', 'bookings:bk.decline_ticked'],), CHANGED + ([],)],
}
