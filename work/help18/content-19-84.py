# Drop 19.84: what a bill or a charge adds to goods still held goes into their value. (title, text, hi title, hi text, ml title, ml text, keys)
RATE = ("A rate difference on goods partly used",
  "When a bill's rate differs from the order and the difference is accepted (Accept the difference), the share for goods still held in their store goes into their value, so their cost per unit becomes what was really paid; the share for goods already used or sold goes to price differences. Example: 100 racks at ₹300 received, 40 used, billed at ₹310: ₹600 goes onto the 60 racks held, ₹400 to price differences.",
  "आंशिक रूप से उपयोग हुए माल पर दर का अंतर",
  "जब बिल की दर ऑर्डर से अलग हो और अंतर स्वीकार किया जाए (अंतर स्वीकार करें), तो स्टोर में अभी रखे माल का हिस्सा उसके मूल्य में जुड़ता है, ताकि प्रति इकाई लागत वही हो जो वास्तव में चुकाई गई; पहले से उपयोग या बिक चुके माल का हिस्सा मूल्य अंतर में जाता है। उदाहरण: ₹300 पर 100 रैक प्राप्त, 40 उपयोग हुए, बिल ₹310 पर: ₹600 रखे हुए 60 रैक पर, ₹400 मूल्य अंतर में।",
  "ഭാഗികമായി ഉപയോഗിച്ച സാധനങ്ങളിലെ നിരക്ക് വ്യത്യാസം",
  "ബില്ലിന്റെ നിരക്ക് ഓർഡറിൽ നിന്ന് വ്യത്യസ്തമാവുകയും വ്യത്യാസം അംഗീകരിക്കുകയും ചെയ്താൽ (വ്യത്യാസം അംഗീകരിക്കുക), സ്റ്റോറിൽ ഇപ്പോഴുള്ള സാധനങ്ങളുടെ പങ്ക് അവയുടെ മൂല്യത്തിൽ ചേരും, അങ്ങനെ ഓരോ യൂണിറ്റിന്റെയും ചെലവ് യഥാർത്ഥത്തിൽ നൽകിയതാകും; ഇതിനകം ഉപയോഗിച്ചതോ വിറ്റതോ ആയവയുടെ പങ്ക് വില വ്യത്യാസത്തിലേക്ക്. ഉദാഹരണം: ₹300-ന് 100 റാക്ക് ലഭിച്ചു, 40 ഉപയോഗിച്ചു, ബിൽ ₹310-ന്: ₹600 ഉള്ള 60 റാക്കിൽ, ₹400 വില വ്യത്യാസത്തിൽ.")
BATCH = ("Charges on goods kept by batch",
  "For an item kept by batch, a charge for a receipt goes onto the batch that receipt brought in, not onto every batch of the item held. If that batch is used up, its share goes to the expense, as for any goods no longer held.",
  "बैच से रखे माल पर शुल्क",
  "बैच से रखे आइटम के लिए, किसी प्राप्ति का शुल्क उसी बैच पर जाता है जो उस प्राप्ति से आया, आइटम के हर रखे बैच पर नहीं। यदि वह बैच खत्म हो चुका है, तो उसका हिस्सा खर्च में जाता है, जैसे किसी भी अब न रखे माल के लिए।",
  "ബാച്ചായി സൂക്ഷിക്കുന്ന സാധനങ്ങളിലെ ചാർജുകൾ",
  "ബാച്ചായി സൂക്ഷിക്കുന്ന ഇനത്തിന്, ഒരു രസീതിനുള്ള ചാർജ് ആ രസീത് കൊണ്ടുവന്ന ബാച്ചിലേക്കാണ് പോകുന്നത്, ഇനത്തിന്റെ എല്ലാ ബാച്ചുകളിലേക്കുമല്ല. ആ ബാച്ച് തീർന്നുപോയെങ്കിൽ, അതിന്റെ പങ്ക് ചെലവിലേക്ക് പോകും, ഇനി കൈവശമില്ലാത്ത ഏത് സാധനത്തിനും എന്നപോലെ.")
IFS = {'supplier_bill': [RATE + ([],)], 'landed': [BATCH + ([],)], 'freight': [BATCH + ([],)]}
