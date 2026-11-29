// Drop 21.5 Help topic: kitchen orders.
module.exports = [{
  id: 'kitchen', g: 'sales', tiles: ['kitchen'], icon: 'restaurant', pages: ['kitchen', 'kotTable'], by: ['ops.kitchen_order.create', 'ops.kitchen_order_line.edit'], rel: ['pos', 'stock'],
  en: { t: 'Kitchen orders', kw: 'restaurant hotel cafe kot kitchen order ticket table waiter chef dish menu recipe ingredients serve bill table',
    sum: 'Orders taken at the tables go to the kitchen screen; once served, the table is billed at the counter and the ingredients leave the store by recipe.',
    steps: [
      ['Set up tables and recipes', 'Under Tables, tap Add a table. Under Recipes, tap Add a recipe: the dish, how many it makes, and each ingredient with its quantity in its stock unit.'],
      ['Take the order', 'Tap a table, then Order dishes: each dish, how many and a note for the kitchen, and Send to the kitchen. Order again for the same table as often as needed.'],
      ['Cook and serve', 'The Kitchen tab lists every dish waiting, oldest first. Tap Start cooking, Ready, then Served as each moves on.'],
      ['Bill the table', 'With the counter open (Counter sale), tap Bill the table once every dish is served: one counter bill for all its orders, paid by cash, UPI or card. The table is free again.']
    ],
    ifs: [
      ['Bill the table is missing', 'It shows once every dish of the table is served or cancelled, to people who sell at the counter; open the counter first.', ['kotTable:kot.bill', '*right']],
      ['A dish was ordered by mistake', 'On the table, cancel it with a reason while the kitchen has not started it.', ['kotTable:kot.cancel_dish']],
      ['The store did not hold enough', 'The bill is made anyway: what the store held leaves stock, and the store manager is told what ran short, to check the count or the recipe.'],
      ['A dish has no recipe', 'It is billed as usual and nothing leaves the store for it.'],
      ['Start cooking, Add a table or Add a recipe is missing', 'The kitchen steps show to kitchen staff and the floor; tables to sales managers and the GM; recipes to them and the store manager.', ['kitchen:kot.start', 'kitchen:kot.new_table', 'kitchen:kot.new_recipe']]
    ],
    tips: ['Keep dishes as service items with the restaurant SAC, so their GST follows the restaurant rate.'] },
  hi: { t: 'किचन ऑर्डर', kw: 'रेस्टोरेंट होटल कैफ़े KOT किचन ऑर्डर टेबल वेटर शेफ़ व्यंजन मेन्यू रेसिपी सामग्री परोसना बिल',
    sum: 'टेबल पर लिए ऑर्डर किचन स्क्रीन पर जाते हैं; परोसने के बाद काउंटर पर टेबल का बिल बनता है और सामग्री रेसिपी से स्टोर से निकलती है।',
    steps: [
      ['टेबल और रेसिपी', 'टेबल में टेबल जोड़ें दबाएँ। रेसिपी में रेसिपी जोड़ें दबाएँ: व्यंजन, कितने बनते हैं, और हर सामग्री की मात्रा उसकी स्टॉक इकाई में।'],
      ['ऑर्डर लें', 'टेबल दबाएँ, फिर व्यंजन ऑर्डर करें: हर व्यंजन, कितने और किचन के लिए नोट, फिर किचन भेजें। उसी टेबल के लिए जितनी बार चाहें ऑर्डर करें।'],
      ['बनाएँ और परोसें', 'किचन टैब हर बाकी व्यंजन, सबसे पुराना पहले, दिखाता है। बनाना शुरू, तैयार, फिर परोसा दबाएँ।'],
      ['टेबल का बिल', 'काउंटर (काउंटर बिक्री) खुला हो तो हर व्यंजन परोसने के बाद टेबल का बिल दबाएँ: सभी ऑर्डर का एक काउंटर बिल, नकद, UPI या कार्ड से। टेबल फिर खाली हो जाती है।']
    ],
    ifs: [
      ['टेबल का बिल नहीं दिख रहा', 'यह टेबल का हर व्यंजन परोसा या रद्द होने पर काउंटर पर बेचने वालों को दिखता है; पहले काउंटर खोलें।'],
      ['व्यंजन गलती से ऑर्डर हुआ', 'टेबल पर, किचन के शुरू करने से पहले, कारण के साथ रद्द करें।'],
      ['स्टोर में पूरा माल नहीं था', 'बिल फिर भी बनता है: जितना था वह स्टॉक से निकलता है, और स्टोर प्रबंधक को कमी बताई जाती है ताकि गिनती या रेसिपी जाँचें।'],
      ['किसी व्यंजन की रेसिपी नहीं', 'उसका बिल सामान्य बनता है और उसके लिए स्टोर से कुछ नहीं निकलता।'],
      ['बनाना शुरू, टेबल जोड़ें या रेसिपी जोड़ें नहीं दिख रहा', 'किचन के कदम किचन स्टाफ़ और फ़्लोर को; टेबल बिक्री प्रबंधकों और GM को; रेसिपी उन्हें और स्टोर प्रबंधक को दिखती हैं।']
    ],
    tips: ['व्यंजन रेस्टोरेंट SAC वाली सेवा वस्तु रखें, ताकि उनका GST रेस्टोरेंट दर से चले।'] },
  ml: { t: 'കിച്ചൻ ഓർഡറുകൾ', kw: 'റെസ്റ്റോറന്റ് ഹോട്ടൽ കഫേ KOT കിച്ചൻ ഓർഡർ ടേബിൾ വെയിറ്റർ ഷെഫ് വിഭവം മെനു പാചകക്കുറിപ്പ് ചേരുവ വിളമ്പൽ ബിൽ',
    sum: 'ടേബിളിൽ എടുക്കുന്ന ഓർഡറുകൾ കിച്ചൻ സ്ക്രീനിലേക്ക് പോകും; വിളമ്പിയ ശേഷം കൗണ്ടറിൽ ടേബിൾ ബിൽ ചെയ്യും, ചേരുവകൾ പാചകക്കുറിപ്പ് പ്രകാരം സ്റ്റോറിൽ നിന്ന് പോകും.',
    steps: [
      ['ടേബിളുകളും പാചകക്കുറിപ്പുകളും', 'ടേബിളുകൾ എന്നതിൽ ടേബിൾ ചേർക്കുക അമർത്തുക. പാചകക്കുറിപ്പുകൾ എന്നതിൽ പാചകക്കുറിപ്പ് ചേർക്കുക അമർത്തുക: വിഭവം, എത്ര ഉണ്ടാകും, ഓരോ ചേരുവയും അതിന്റെ സ്റ്റോക്ക് യൂണിറ്റിലെ അളവോടെ.'],
      ['ഓർഡർ എടുക്കുക', 'ഒരു ടേബിൾ അമർത്തി വിഭവങ്ങൾ ഓർഡർ ചെയ്യുക: ഓരോ വിഭവവും, എത്ര, അടുക്കളയ്ക്കുള്ള കുറിപ്പ്, പിന്നെ അടുക്കളയിലേക്ക് അയയ്ക്കുക. ഒരേ ടേബിളിന് വേണ്ടത്ര തവണ ഓർഡർ ചെയ്യാം.'],
      ['പാചകം ചെയ്ത് വിളമ്പുക', 'അടുക്കള ടാബ് കാത്തിരിക്കുന്ന ഓരോ വിഭവവും, പഴയത് ആദ്യം, കാണിക്കും. പാചകം തുടങ്ങുക, തയ്യാർ, പിന്നെ വിളമ്പി എന്ന് അമർത്തുക.'],
      ['ടേബിൾ ബിൽ ചെയ്യുക', 'കൗണ്ടർ (കൗണ്ടർ വിൽപ്പന) തുറന്നിരിക്കെ, എല്ലാ വിഭവവും വിളമ്പിയാൽ ടേബിൾ ബിൽ ചെയ്യുക അമർത്തുക: എല്ലാ ഓർഡറിനും ഒരു കൗണ്ടർ ബിൽ, പണം, UPI അല്ലെങ്കിൽ കാർഡ്. ടേബിൾ വീണ്ടും ഒഴിവാകും.']
    ],
    ifs: [
      ['ടേബിൾ ബിൽ ചെയ്യുക കാണുന്നില്ല', 'ടേബിളിലെ എല്ലാ വിഭവവും വിളമ്പുകയോ റദ്ദാക്കുകയോ ചെയ്താൽ കൗണ്ടറിൽ വിൽക്കുന്നവർക്ക് കാണും; ആദ്യം കൗണ്ടർ തുറക്കുക.'],
      ['ഒരു വിഭവം തെറ്റി ഓർഡർ ചെയ്തു', 'അടുക്കള തുടങ്ങുന്നതിന് മുമ്പ് ടേബിളിൽ നിന്ന് കാരണം പറഞ്ഞ് റദ്ദാക്കുക.'],
      ['സ്റ്റോറിൽ മതിയായത് ഇല്ലായിരുന്നു', 'ബിൽ എന്തായാലും ഉണ്ടാകും: ഉണ്ടായിരുന്നത് സ്റ്റോക്കിൽ നിന്ന് പോകും, കുറവ് സ്റ്റോർ മാനേജറെ അറിയിക്കും, എണ്ണലോ പാചകക്കുറിപ്പോ പരിശോധിക്കാൻ.'],
      ['ഒരു വിഭവത്തിന് പാചകക്കുറിപ്പില്ല', 'അത് സാധാരണ പോലെ ബിൽ ചെയ്യും, അതിനായി സ്റ്റോറിൽ നിന്ന് ഒന്നും പോകില്ല.'],
      ['പാചകം തുടങ്ങുക, ടേബിൾ ചേർക്കുക അല്ലെങ്കിൽ പാചകക്കുറിപ്പ് ചേർക്കുക കാണുന്നില്ല', 'അടുക്കളയുടെ പടികൾ കിച്ചൻ സ്റ്റാഫിനും ഫ്ലോറിനും; ടേബിളുകൾ സെയിൽസ് മാനേജർമാർക്കും GM-നും; പാചകക്കുറിപ്പുകൾ അവർക്കും സ്റ്റോർ മാനേജർക്കും.']
    ],
    tips: ['വിഭവങ്ങൾ റെസ്റ്റോറന്റ് SAC ഉള്ള സേവന ഇനങ്ങളായി വെക്കുക, അവയുടെ GST റെസ്റ്റോറന്റ് നിരക്ക് പിന്തുടരും.'] }
}];
