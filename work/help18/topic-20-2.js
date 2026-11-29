// Drop 20.2 Help topic: performance reviews and rewards.
module.exports = [{
  id: 'reviews', g: 'mywork', tiles: ['reviews'], icon: 'military_tech', pages: ['reviews', 'reviewView'], by: ['hr.review_cycle.open', 'hr.review.finalise'], rel: ['my_profile', 'org_chart', 'employees'],
  en: { t: 'Performance reviews', kw: 'review appraisal performance rating score kra kpi band increment bonus promotion reward self manager',
    sum: 'Reviews in cycles: you rate yourself, your manager rates you, their manager agrees, HR decides the band and the reward.',
    steps: [
      ['HR opens a cycle', 'Under Review cycles, HR makes a cycle (name, period, departments, due dates) and taps Open: make the reviews. Everyone in it gets a review and is told.'],
      ['Rate yourself', 'Open your review under Waiting for me. For each line tap 1 to 5 (5 is best), fill in what you achieved against each KPI and a comment, then Send it on.'],
      ['The manager rates', 'Your line manager sees your ratings, gives their own, writes strengths and what to improve, and sends it on. The score is worked out as they rate.'],
      ['The second review', 'Their own manager agrees, or changes a rating, and sends it on.'],
      ['HR finalises', 'HR picks the final band, the increment and the reward (increment, bonus, promotion or a letter) and finalises. Payroll is told of an increment or bonus.'],
      ['See your result', 'Open it under My reviews: the score, the band, the reward and the comments. Tap I have seen my review.']
    ],
    ifs: [
      ['How the score is worked out', 'Each line\'s rating times its weight, added up and divided by 100: 0.7 × 4 + 0.3 × 3 = 3.7. The second review\'s rating counts where given. The band comes from the score (Settings › Reviews), and the band suggests an increment.'],
      ['One overall rating or a scorecard', 'Settings › Reviews › method. With one overall rating, or for a designation without KRAs, the review has a single line, Overall. With the scorecard, the lines are the designation\'s KRAs.'],
      ['I cannot see my manager\'s ratings', 'They show once HR has finalised the review.'],
      ['There is no review for me', 'HR opens the cycle for some departments only, and only for people in a position. Ask HR.'],
      ['A button is missing', 'New review cycle, Change the cycle, Open and Close show to HR. Save for later and Send it on show to whoever the review waits for; Finalise to HR; Send back to the second reviewer and HR; I have seen my review to you once it is finished.', []],
      ['HR changed my band', 'HR may change the band worked out, with a reason that is shown to you.']
    ],
    tips: ['Fill in the actuals of each KPI: they are what the manager rates.', 'A salary increase from a review is made by HR on Salary set-up, with its usual approval.'] },
  hi: { t: 'प्रदर्शन समीक्षा', kw: 'समीक्षा मूल्यांकन प्रदर्शन रेटिंग स्कोर KRA KPI बैंड वेतन वृद्धि बोनस पदोन्नति पुरस्कार',
    sum: 'चक्रों में समीक्षा: आप ख़ुद को रेट करते हैं, प्रबंधक आपको रेट करता है, उसका प्रबंधक सहमत होता है, HR बैंड और पुरस्कार तय करता है।',
    steps: [
      ['HR चक्र खोलता है', 'समीक्षा चक्र में HR चक्र बनाता है (नाम, अवधि, विभाग, नियत तारीखें) और खोलें: समीक्षाएँ बनाएँ दबाता है। इसमें हर व्यक्ति को समीक्षा मिलती है और उन्हें बताया जाता है।'],
      ['ख़ुद को रेट करें', 'मेरे लिए रुके में अपनी समीक्षा खोलें। हर पंक्ति पर 1 से 5 दबाएँ (5 सबसे अच्छा), हर KPI के सामने जो हासिल किया वह और टिप्पणी भरें, फिर आगे भेजें।'],
      ['प्रबंधक रेट करता है', 'आपका प्रबंधक आपकी रेटिंग देखता है, अपनी देता है, ताक़त और सुधार लिखता है, और आगे भेजता है। रेट करते समय स्कोर निकलता जाता है।'],
      ['दूसरी समीक्षा', 'उनका अपना प्रबंधक सहमत होता है, या कोई रेटिंग बदलता है, और आगे भेजता है।'],
      ['HR अंतिम करता है', 'HR अंतिम बैंड, वेतन वृद्धि और पुरस्कार (वृद्धि, बोनस, पदोन्नति या पत्र) चुनकर अंतिम करता है। वृद्धि या बोनस की सूचना पेरोल को जाती है।'],
      ['अपना परिणाम देखें', 'मेरी समीक्षाएँ में इसे खोलें: स्कोर, बैंड, पुरस्कार और टिप्पणियाँ। मैंने अपनी समीक्षा देख ली दबाएँ।']
    ],
    ifs: [
      ['स्कोर कैसे निकलता है', 'हर पंक्ति की रेटिंग उसके भार से गुणा, जोड़कर 100 से भाग: 0.7 × 4 + 0.3 × 3 = 3.7। जहाँ दी गई हो वहाँ दूसरी समीक्षा की रेटिंग गिनी जाती है। बैंड स्कोर से आता है (सेटिंग › समीक्षा), और बैंड वेतन वृद्धि सुझाता है।'],
      ['एक कुल रेटिंग या स्कोरकार्ड', 'सेटिंग › समीक्षा › तरीक़ा। एक कुल रेटिंग में, या बिना KRA वाले पदनाम के लिए, समीक्षा में एक ही पंक्ति होती है, कुल मिलाकर। स्कोरकार्ड में पंक्तियाँ पदनाम के KRA होती हैं।'],
      ['मुझे प्रबंधक की रेटिंग नहीं दिखती', 'HR के समीक्षा अंतिम करने के बाद दिखती है।'],
      ['मेरी कोई समीक्षा नहीं है', 'HR कुछ विभागों के लिए ही चक्र खोलता है, और केवल पद वाले लोगों के लिए। HR से पूछें।'],
      ['कोई बटन नहीं दिख रहा', 'नया समीक्षा चक्र, चक्र बदलें, खोलें और बंद करें HR को दिखते हैं। बाद के लिए सहेजें और आगे भेजें उसे दिखते हैं जिसके लिए समीक्षा रुकी है; अंतिम करें HR को; समीक्षक को वापस भेजें दूसरे समीक्षक और HR को; मैंने अपनी समीक्षा देख ली आपको, पूरी होने पर।'],
      ['HR ने मेरा बैंड बदला', 'HR निकला हुआ बैंड बदल सकता है, कारण के साथ जो आपको दिखता है।']
    ],
    tips: ['हर KPI का वास्तविक भरें: प्रबंधक इन्हीं को रेट करता है।', 'समीक्षा से वेतन वृद्धि HR वेतन सेटअप में सामान्य मंज़ूरी के साथ करता है।'] },
  ml: { t: 'പ്രകടന വിലയിരുത്തലുകൾ', kw: 'വിലയിരുത്തൽ അപ്രൈസൽ പ്രകടനം റേറ്റിംഗ് സ്കോർ KRA KPI ബാൻഡ് ശമ്പള വർധന ബോണസ് സ്ഥാനക്കയറ്റം',
    sum: 'ചക്രങ്ങളായി വിലയിരുത്തൽ: നിങ്ങൾ സ്വയം റേറ്റ് ചെയ്യുന്നു, മാനേജർ നിങ്ങളെ റേറ്റ് ചെയ്യുന്നു, അവരുടെ മാനേജർ യോജിക്കുന്നു, HR ബാൻഡും പ്രതിഫലവും തീരുമാനിക്കുന്നു.',
    steps: [
      ['HR ഒരു ചക്രം തുറക്കുന്നു', 'വിലയിരുത്തൽ ചക്രങ്ങൾ എന്നതിൽ HR ഒരു ചക്രം ഉണ്ടാക്കി (പേര്, കാലയളവ്, വകുപ്പുകൾ, അവസാന തീയതികൾ) തുറക്കുക: വിലയിരുത്തലുകൾ ഉണ്ടാക്കുക അമർത്തുന്നു. അതിലെ ഓരോരുത്തർക്കും വിലയിരുത്തൽ ലഭിക്കും, അറിയിക്കും.'],
      ['സ്വയം റേറ്റ് ചെയ്യുക', 'എനിക്കായി കാത്തിരിക്കുന്നവ എന്നതിൽ നിങ്ങളുടെ വിലയിരുത്തൽ തുറക്കുക. ഓരോ വരിയിലും 1 മുതൽ 5 വരെ അമർത്തുക (5 ഏറ്റവും നല്ലത്), ഓരോ KPI-ക്കും നേടിയതും അഭിപ്രായവും നൽകി മുന്നോട്ട് അയയ്ക്കുക.'],
      ['മാനേജർ റേറ്റ് ചെയ്യുന്നു', 'നിങ്ങളുടെ മാനേജർ നിങ്ങളുടെ റേറ്റിംഗുകൾ കണ്ട്, സ്വന്തം റേറ്റിംഗ് നൽകി, ശക്തികളും മെച്ചപ്പെടുത്തേണ്ടതും എഴുതി മുന്നോട്ട് അയയ്ക്കുന്നു. റേറ്റ് ചെയ്യുമ്പോൾ സ്കോർ കണക്കാക്കും.'],
      ['രണ്ടാം വിലയിരുത്തൽ', 'അവരുടെ മാനേജർ യോജിക്കുകയോ ഒരു റേറ്റിംഗ് മാറ്റുകയോ ചെയ്ത് മുന്നോട്ട് അയയ്ക്കുന്നു.'],
      ['HR അന്തിമമാക്കുന്നു', 'HR അന്തിമ ബാൻഡ്, ശമ്പള വർധന, പ്രതിഫലം (വർധന, ബോണസ്, സ്ഥാനക്കയറ്റം അല്ലെങ്കിൽ കത്ത്) തിരഞ്ഞെടുത്ത് അന്തിമമാക്കുന്നു. വർധനയോ ബോണസോ പേറോളിനെ അറിയിക്കും.'],
      ['നിങ്ങളുടെ ഫലം കാണുക', 'എന്റെ വിലയിരുത്തലുകൾ എന്നതിൽ തുറക്കുക: സ്കോർ, ബാൻഡ്, പ്രതിഫലം, അഭിപ്രായങ്ങൾ. ഞാൻ എന്റെ വിലയിരുത്തൽ കണ്ടു അമർത്തുക.']
    ],
    ifs: [
      ['സ്കോർ എങ്ങനെ കണക്കാക്കുന്നു', 'ഓരോ വരിയുടെയും റേറ്റിംഗ് അതിന്റെ ഭാരം കൊണ്ട് ഗുണിച്ച്, കൂട്ടി 100 കൊണ്ട് ഹരിക്കും: 0.7 × 4 + 0.3 × 3 = 3.7. നൽകിയിടത്ത് രണ്ടാം വിലയിരുത്തലിന്റെ റേറ്റിംഗ് കണക്കാക്കും. ബാൻഡ് സ്കോറിൽ നിന്ന് (ക്രമീകരണങ്ങൾ › വിലയിരുത്തലുകൾ), ബാൻഡ് ശമ്പള വർധന നിർദ്ദേശിക്കും.'],
      ['ഒരു മൊത്തം റേറ്റിംഗ് അല്ലെങ്കിൽ സ്കോർകാർഡ്', 'ക്രമീകരണങ്ങൾ › വിലയിരുത്തലുകൾ › രീതി. മൊത്തം റേറ്റിംഗിൽ, അല്ലെങ്കിൽ KRA ഇല്ലാത്ത ഡെസിഗ്നേഷന്, വിലയിരുത്തലിൽ മൊത്തത്തിൽ എന്ന ഒറ്റ വരി. സ്കോർകാർഡിൽ വരികൾ ഡെസിഗ്നേഷന്റെ KRA-കൾ.'],
      ['മാനേജറുടെ റേറ്റിംഗ് എനിക്ക് കാണുന്നില്ല', 'HR വിലയിരുത്തൽ അന്തിമമാക്കിയ ശേഷം കാണും.'],
      ['എനിക്ക് വിലയിരുത്തലില്ല', 'HR ചില വകുപ്പുകൾക്ക് മാത്രവും തസ്തികയിലുള്ളവർക്ക് മാത്രവുമാണ് ചക്രം തുറക്കുന്നത്. HR-നോട് ചോദിക്കുക.'],
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'പുതിയ വിലയിരുത്തൽ ചക്രം, ചക്രം മാറ്റുക, തുറക്കുക, അടയ്ക്കുക HR-ന് കാണും. പിന്നീടേക്ക് സേവ് ചെയ്യുക, മുന്നോട്ട് അയയ്ക്കുക എന്നിവ വിലയിരുത്തൽ ആർക്കായി കാത്തിരിക്കുന്നുവോ അവർക്ക്; അന്തിമമാക്കുക HR-ന്; തിരിച്ചയയ്ക്കുക രണ്ടാം വിലയിരുത്തുന്നയാൾക്കും HR-നും; ഞാൻ എന്റെ വിലയിരുത്തൽ കണ്ടു പൂർത്തിയായ ശേഷം നിങ്ങൾക്ക്.'],
      ['HR എന്റെ ബാൻഡ് മാറ്റി', 'കണക്കാക്കിയ ബാൻഡ് HR-ന് മാറ്റാം, നിങ്ങൾക്ക് കാണാവുന്ന കാരണത്തോടെ.']
    ],
    tips: ['ഓരോ KPI-യുടെയും യഥാർത്ഥ നേട്ടം നൽകുക: മാനേജർ റേറ്റ് ചെയ്യുന്നത് ഇവയാണ്.', 'വിലയിരുത്തലിൽ നിന്നുള്ള ശമ്പള വർധന HR ശമ്പള ക്രമീകരണത്തിൽ സാധാരണ അംഗീകാരത്തോടെ ചെയ്യും.'] }
}];
