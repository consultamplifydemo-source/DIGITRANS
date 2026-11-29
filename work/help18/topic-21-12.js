// Drop 21.12 Help topic: beats and schemes.
module.exports = [{
  id: 'beats', g: 'sales', tiles: ['beats'], icon: 'route', pages: ['beats'], by: ['ops.beat_visit.create', 'mdm.scheme.create'], rel: ['order', 'leads'],
  en: { t: 'Beats and schemes', kw: 'beat route salesman distributor retailer visit check in scheme free goods buy get free percent off trade promotion',
    sum: 'The customers each salesperson visits on each day, check-in at every one, and schemes put on orders.',
    steps: [
      ['Make the beats', 'Under Beats, tap Add a beat: a name, the salesperson, the weekday and the customers in the order they are visited.'],
      ['Visit the beat', 'Today lists your beat. Take any order under Orders first, then tap Check in at the customer and say what came of it: an order taken (it is linked), no order, or shop closed. The phone\'s place is kept when it allows.'],
      ['Set up schemes', 'Under Schemes, tap Add a scheme: buy so many and get some free, or a % off from a quantity, for one item and dates.'],
      ['Put them on an order', 'Open a saved draft order and tap Apply the schemes: each line takes its best scheme; free pieces go on the line at no charge.']
    ],
    ifs: [
      ['Apply the schemes is missing', 'It shows on a saved draft order with prices before tax that has no schemes yet.', ['*right']],
      ['The order then asks for approval', 'A scheme counts as a discount; above your limit the order goes for approval when confirmed, as any discount.'],
      ['Check in as ordered is refused', 'Make the order for that customer today first; it is linked to the visit.'],
      ['Beats tab is missing', 'Beats are made by sales managers and the GM; salespeople see only today\'s beat and the schemes.']
    ],
    tips: ['Put the customers in walking order: Today lists them as numbered.'] },
  hi: { t: 'बीट और स्कीम', kw: 'बीट रूट सेल्समैन वितरक रिटेलर विज़िट चेक-इन स्कीम मुफ़्त माल खरीदें पाएँ प्रतिशत छूट ट्रेड प्रमोशन',
    sum: 'हर सेल्सपर्सन हर दिन किन ग्राहकों के पास जाता है, हर एक पर चेक-इन, और ऑर्डर पर लगने वाली स्कीम।',
    steps: [
      ['बीट बनाएँ', 'बीट में बीट जोड़ें दबाएँ: नाम, सेल्सपर्सन, दिन और जाने के क्रम में ग्राहक।'],
      ['बीट पर जाएँ', 'आज आपकी बीट दिखाता है। पहले ऑर्डर में ऑर्डर लें, फिर ग्राहक पर चेक-इन दबाएँ और बताएँ क्या हुआ: ऑर्डर मिला (जुड़ जाता है), ऑर्डर नहीं, या दुकान बंद। फ़ोन अनुमति दे तो जगह रखी जाती है।'],
      ['स्कीम बनाएँ', 'स्कीम में स्कीम जोड़ें दबाएँ: इतने खरीदें कुछ मुफ़्त, या एक मात्रा से % छूट, एक वस्तु और तारीखों के लिए।'],
      ['ऑर्डर पर लगाएँ', 'सहेजा ड्राफ़्ट ऑर्डर खोलें और स्कीम लगाएँ दबाएँ: हर लाइन पर उसकी सबसे अच्छी स्कीम लगती है; मुफ़्त नग बिना कीमत लाइन में जुड़ते हैं।']
    ],
    ifs: [
      ['स्कीम लगाएँ नहीं दिख रहा', 'यह GST से पहले के दाम वाले सहेजे ड्राफ़्ट ऑर्डर पर, जिस पर स्कीम न लगी हो, दिखता है।'],
      ['फिर ऑर्डर मंज़ूरी माँगता है', 'स्कीम छूट गिनी जाती है; आपकी सीमा से ऊपर हो तो पक्का करते समय मंज़ूरी जाती है।'],
      ['ऑर्डर मिला के साथ चेक-इन नहीं माना', 'पहले आज उस ग्राहक का ऑर्डर बनाएँ; वह विज़िट से जुड़ता है।'],
      ['बीट टैब नहीं दिख रहा', 'बीट बिक्री प्रबंधक और GM बनाते हैं; सेल्सपर्सन सिर्फ़ आज की बीट और स्कीम देखते हैं।']
    ],
    tips: ['ग्राहकों को चलने के क्रम में रखें: आज उन्हें क्रम संख्या से दिखाता है।'] },
  ml: { t: 'ബീറ്റുകളും സ്കീമുകളും', kw: 'ബീറ്റ് റൂട്ട് സെയിൽസ്മാൻ വിതരണക്കാരൻ റീട്ടെയിലർ സന്ദർശനം ചെക്ക്-ഇൻ സ്കീം സൗജന്യ സാധനം വാങ്ങുക നേടുക ശതമാനം കിഴിവ് ട്രേഡ് പ്രൊമോഷൻ',
    sum: 'ഓരോ സെയിൽസ്‌പേഴ്സണും ഓരോ ദിവസവും സന്ദർശിക്കുന്ന ഉപഭോക്താക്കൾ, ഓരോരുത്തരിലും ചെക്ക്-ഇൻ, ഓർഡറുകളിൽ ചേർക്കുന്ന സ്കീമുകൾ.',
    steps: [
      ['ബീറ്റുകൾ ഉണ്ടാക്കുക', 'ബീറ്റുകൾ എന്നതിൽ ബീറ്റ് ചേർക്കുക അമർത്തുക: പേര്, സെയിൽസ്‌പേഴ്സൺ, ദിവസം, സന്ദർശന ക്രമത്തിൽ ഉപഭോക്താക്കൾ.'],
      ['ബീറ്റ് സന്ദർശിക്കുക', 'ഇന്ന് നിങ്ങളുടെ ബീറ്റ് കാണിക്കും. ആദ്യം ഓർഡറുകളിൽ ഓർഡർ എടുക്കുക, പിന്നെ ഉപഭോക്താവിൽ ചെക്ക്-ഇൻ അമർത്തി എന്തുണ്ടായി എന്ന് പറയുക: ഓർഡർ കിട്ടി (ബന്ധിപ്പിക്കും), ഓർഡറില്ല, അല്ലെങ്കിൽ കട അടച്ചിരുന്നു. ഫോൺ അനുവദിച്ചാൽ സ്ഥലം സൂക്ഷിക്കും.'],
      ['സ്കീമുകൾ ഉണ്ടാക്കുക', 'സ്കീമുകൾ എന്നതിൽ സ്കീം ചേർക്കുക അമർത്തുക: ഇത്ര വാങ്ങിയാൽ കുറച്ച് സൗജന്യം, അല്ലെങ്കിൽ ഒരു അളവ് മുതൽ % കിഴിവ്, ഒരു ഇനത്തിനും തീയതികൾക്കും.'],
      ['ഓർഡറിൽ ചേർക്കുക', 'സേവ് ചെയ്ത ഡ്രാഫ്റ്റ് ഓർഡർ തുറന്ന് സ്കീമുകൾ ചേർക്കുക അമർത്തുക: ഓരോ വരിക്കും അതിന്റെ മികച്ച സ്കീം; സൗജന്യ എണ്ണം വിലയില്ലാതെ വരിയിൽ ചേരും.']
    ],
    ifs: [
      ['സ്കീമുകൾ ചേർക്കുക കാണുന്നില്ല', 'GST-ക്ക് മുമ്പുള്ള വിലയുള്ള, സ്കീം ചേർക്കാത്ത, സേവ് ചെയ്ത ഡ്രാഫ്റ്റ് ഓർഡറിൽ കാണും.'],
      ['പിന്നെ ഓർഡർ അംഗീകാരം ചോദിക്കുന്നു', 'സ്കീം കിഴിവായി എണ്ണും; നിങ്ങളുടെ പരിധിക്ക് മുകളിലായാൽ ഉറപ്പിക്കുമ്പോൾ അംഗീകാരത്തിന് പോകും.'],
      ['ഓർഡർ കിട്ടി എന്ന് ചെക്ക്-ഇൻ സ്വീകരിച്ചില്ല', 'ആദ്യം ഇന്ന് ആ ഉപഭോക്താവിന് ഓർഡർ ഉണ്ടാക്കുക; അത് സന്ദർശനവുമായി ബന്ധിപ്പിക്കും.'],
      ['ബീറ്റുകൾ ടാബ് കാണുന്നില്ല', 'ബീറ്റുകൾ സെയിൽസ് മാനേജർമാരും GM-ഉം ഉണ്ടാക്കും; സെയിൽസ്‌പേഴ്സൺമാർ ഇന്നത്തെ ബീറ്റും സ്കീമുകളും മാത്രം കാണും.']
    ],
    tips: ['ഉപഭോക്താക്കളെ നടക്കുന്ന ക്രമത്തിൽ വെക്കുക: ഇന്ന് അവരെ നമ്പറിട്ട് കാണിക്കും.'] }
}];
