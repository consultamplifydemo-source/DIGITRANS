// Drop 20.4 Help topic: training and development.
module.exports = [{
  id: 'training', g: 'mywork', tiles: ['training'], icon: 'school', pages: ['training', 'trainingSession'], by: ['hr.training_session.create', 'hr.training_program.create'], rel: ['reviews', 'employees', 'my_profile'],
  en: { t: 'Training', kw: 'training course session programme induction safety skill calendar attendance certificate due refresher',
    sum: 'The year\'s training calendar, who goes to which session, attendance and results, what each job must have, and everyone\'s history.',
    steps: [
      ['Set up programmes', 'HR (or the training coordinator) adds the programmes under Programmes: title, kind, how it is given, hours, and the designations that must have it, with a refresher after so many months.'],
      ['Plan a session', 'On the Calendar, tap Plan a session: the programme (or a one-off title), the days, time, place, trainer and places.'],
      ['Put people in', 'Open the session and tick people under Put people in it. Managers may put in their own team. Each person is told.'],
      ['Mark attendance', 'After the session, mark each person attended or absent, with a score and passed. Tap The session is done.'],
      ['Rate it', 'People who attended rate the session 1 to 5 under My training.'],
      ['What is due', 'Training due lists who has not had a programme their designation must have, or whose refresher is due.']
    ],
    ifs: [
      ['A button is missing', 'Plan a session, Programmes, Save attendance, The session is done, Change and Cancel the session show to HR and the training coordinator. Put people in it shows to them and to managers, for their own team, while the session is planned. How was it? shows once you attended a finished session.', []],
      ['Someone failed', 'Untick Passed: the programme stays due for them.'],
      ['The session is full', 'Only as many people as its places can be put in. Change the session to add places.']
    ],
    tips: ['Training history shows on each employee\'s page.', 'Reviews and training go together: what to improve in a review is a good reason to nominate someone.'] },
  hi: { t: 'प्रशिक्षण', kw: 'प्रशिक्षण कोर्स सत्र कार्यक्रम परिचय सुरक्षा कौशल कैलेंडर उपस्थिति प्रमाणपत्र',
    sum: 'वर्ष का प्रशिक्षण कैलेंडर, कौन किस सत्र में जाता है, उपस्थिति और परिणाम, हर काम के लिए क्या ज़रूरी है, और सबका इतिहास।',
    steps: [
      ['कार्यक्रम बनाएँ', 'HR (या प्रशिक्षण समन्वयक) कार्यक्रम में कार्यक्रम जोड़ता है: शीर्षक, प्रकार, कैसे दिया जाता है, घंटे, और वे पदनाम जिनके लिए ज़रूरी है, और कितने महीनों बाद फिर।'],
      ['सत्र की योजना', 'कैलेंडर में सत्र की योजना बनाएँ दबाएँ: कार्यक्रम (या एक बार का शीर्षक), दिन, समय, जगह, प्रशिक्षक और स्थान।'],
      ['लोगों को शामिल करें', 'सत्र खोलें और लोगों को शामिल करें में लोग चुनें। प्रबंधक अपनी टीम को शामिल कर सकते हैं। हर व्यक्ति को बताया जाता है।'],
      ['उपस्थिति', 'सत्र के बाद हर व्यक्ति को उपस्थित या अनुपस्थित, अंक और उत्तीर्ण के साथ चिह्नित करें। सत्र पूरा हुआ दबाएँ।'],
      ['रेटिंग दें', 'उपस्थित लोग मेरा प्रशिक्षण में सत्र को 1 से 5 रेट करते हैं।'],
      ['क्या बाकी है', 'बाकी प्रशिक्षण में दिखता है कि किसने अपने पदनाम का ज़रूरी कार्यक्रम नहीं किया, या किसका दोबारा करना बाकी है।']
    ],
    ifs: [
      ['कोई बटन नहीं दिख रहा', 'सत्र की योजना, कार्यक्रम, उपस्थिति सहेजें, सत्र पूरा हुआ, सत्र बदलें और रद्द करें HR और प्रशिक्षण समन्वयक को दिखते हैं। लोगों को शामिल करें उन्हें और प्रबंधकों को, अपनी टीम के लिए, जब तक सत्र नियोजित है। कैसा रहा? तब दिखता है जब आप किसी पूरे हुए सत्र में उपस्थित रहे।'],
      ['कोई उत्तीर्ण नहीं हुआ', 'उत्तीर्ण का टिक हटाएँ: उनके लिए कार्यक्रम बाकी रहता है।'],
      ['सत्र भर गया', 'जितने स्थान हैं उतने ही लोग शामिल हो सकते हैं। स्थान बढ़ाने के लिए सत्र बदलें।']
    ],
    tips: ['प्रशिक्षण इतिहास हर कर्मचारी के पन्ने पर दिखता है।', 'समीक्षा और प्रशिक्षण साथ चलते हैं: समीक्षा में सुधारने की बात किसी को शामिल करने का अच्छा कारण है।'] },
  ml: { t: 'പരിശീലനം', kw: 'പരിശീലനം കോഴ്സ് സെഷൻ പരിപാടി സുരക്ഷ കഴിവ് കലണ്ടർ ഹാജർ സർട്ടിഫിക്കറ്റ്',
    sum: 'വർഷത്തെ പരിശീലന കലണ്ടർ, ആര് ഏത് സെഷനിൽ, ഹാജരും ഫലവും, ഓരോ ജോലിക്കും നിർബന്ധമായത്, എല്ലാവരുടെയും ചരിത്രം.',
    steps: [
      ['പരിപാടികൾ സജ്ജമാക്കുക', 'HR (അല്ലെങ്കിൽ പരിശീലന കോർഡിനേറ്റർ) പരിപാടികൾ എന്നതിൽ ചേർക്കുന്നു: തലക്കെട്ട്, തരം, എങ്ങനെ, മണിക്കൂർ, നിർബന്ധമായ ഡെസിഗ്നേഷനുകൾ, എത്ര മാസം കഴിഞ്ഞ് വീണ്ടും.'],
      ['ഒരു സെഷൻ ആസൂത്രണം ചെയ്യുക', 'കലണ്ടറിൽ ഒരു സെഷൻ ആസൂത്രണം ചെയ്യുക അമർത്തുക: പരിപാടി (അല്ലെങ്കിൽ ഒറ്റത്തവണ തലക്കെട്ട്), ദിവസങ്ങൾ, സമയം, സ്ഥലം, പരിശീലകൻ, സ്ഥലങ്ങൾ.'],
      ['ആളുകളെ ചേർക്കുക', 'സെഷൻ തുറന്ന് ആളുകളെ ചേർക്കുക എന്നതിൽ ആളുകളെ തിരഞ്ഞെടുക്കുക. മാനേജർമാർക്ക് സ്വന്തം ടീമിനെ ചേർക്കാം. ഓരോരുത്തരെയും അറിയിക്കും.'],
      ['ഹാജർ രേഖപ്പെടുത്തുക', 'സെഷന് ശേഷം ഓരോരുത്തരെയും പങ്കെടുത്തു അല്ലെങ്കിൽ ഹാജരില്ല, സ്കോറും വിജയവും സഹിതം രേഖപ്പെടുത്തുക. സെഷൻ കഴിഞ്ഞു അമർത്തുക.'],
      ['റേറ്റ് ചെയ്യുക', 'പങ്കെടുത്തവർ എന്റെ പരിശീലനം എന്നതിൽ സെഷൻ 1 മുതൽ 5 വരെ റേറ്റ് ചെയ്യുന്നു.'],
      ['ബാക്കിയുള്ളത്', 'ബാക്കിയുള്ള പരിശീലനം എന്നതിൽ ഡെസിഗ്നേഷന് നിർബന്ധമായ പരിപാടി ചെയ്യാത്തവരെയും വീണ്ടും ചെയ്യേണ്ടവരെയും കാണാം.']
    ],
    ifs: [
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'സെഷൻ ആസൂത്രണം, പരിപാടികൾ, ഹാജർ സേവ് ചെയ്യുക, സെഷൻ കഴിഞ്ഞു, സെഷൻ മാറ്റുക, റദ്ദാക്കുക എന്നിവ HR-നും പരിശീലന കോർഡിനേറ്റർക്കും കാണും. ആളുകളെ ചേർക്കുക അവർക്കും, സ്വന്തം ടീമിനായി മാനേജർമാർക്കും, സെഷൻ ആസൂത്രണത്തിലായിരിക്കുമ്പോൾ. എങ്ങനെയുണ്ടായിരുന്നു? കഴിഞ്ഞ സെഷനിൽ നിങ്ങൾ പങ്കെടുത്താൽ കാണും.'],
      ['ഒരാൾ വിജയിച്ചില്ല', 'വിജയിച്ചു എന്നതിലെ ടിക്ക് മാറ്റുക: അവർക്ക് പരിപാടി ബാക്കിയായി തുടരും.'],
      ['സെഷൻ നിറഞ്ഞു', 'സ്ഥലങ്ങൾ എത്രയോ അത്ര പേരെ മാത്രമേ ചേർക്കാനാവൂ. സ്ഥലങ്ങൾ കൂട്ടാൻ സെഷൻ മാറ്റുക.']
    ],
    tips: ['പരിശീലന ചരിത്രം ഓരോ ജീവനക്കാരന്റെയും പേജിൽ കാണും.', 'വിലയിരുത്തലും പരിശീലനവും ഒന്നിച്ച്: വിലയിരുത്തലിൽ മെച്ചപ്പെടുത്തേണ്ടത് ഒരാളെ ചേർക്കാൻ നല്ല കാരണമാണ്.'] }
}];
