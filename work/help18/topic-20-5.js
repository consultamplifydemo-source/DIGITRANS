// Drop 20.5 Help topic: the workforce plan and the department page.
module.exports = [{
  id: 'workforce', g: 'hr', tiles: ['workforce'], icon: 'groups_3', pages: ['workforce'], by: ['hr.workforce_plan.approve'], rel: ['recruitment', 'org_chart', 'team_attendance'],
  en: { t: 'Workforce plan', kw: 'workforce headcount plan forecast attrition vacancy hiring department head manpower budget cost',
    sum: 'For each department head: how the department stands today, and how many people it needs next year, with what it will cost.',
    steps: [
      ['My department', 'See today\'s people, vacant places, who is leaving this year (notice or a fixed term ending), how many left in the last 12 months, attendance, leave and overtime this month, and the hiring asked.'],
      ['Plan for the year', 'Pick the year. For each designation the plan starts from today; change At the end of the year, the month it starts and the cost a month per person, and say why.'],
      ['Read the forecast', 'Hires needed = planned − today + people leaving + those expected to leave at last year\'s rate. The cost for the year adds up as you type.'],
      ['Send for approval', 'Tap Send for approval. The owner or the General Manager approves it or sends it back with a reason.'],
      ['Hire', 'Once approved, ask to hire under Recruitment for the positions you planned.']
    ],
    ifs: [
      ['I cannot see the Workforce plan tile', 'It shows to department heads (for their own department), HR and management, once DigiTrans has switched workforce planning on.'],
      ['The cost is blank', 'The cost a month comes from the middle of the designation\'s salary band, for people who may see salary bands. Type it in otherwise.'],
      ['A button is missing', 'Save the plan and Send for approval show to the department head and HR while the plan is a draft or sent back. Approve and Send back show to the owner and the General Manager while it waits, never to the person who prepared it.', []]
    ],
    tips: ['A high number left in 12 months is worth asking about: staff feedback and exit interviews say why.'] },
  hi: { t: 'कार्यबल योजना', kw: 'कार्यबल संख्या योजना पूर्वानुमान छोड़ने की दर रिक्ति भर्ती विभाग प्रमुख लागत',
    sum: 'हर विभाग प्रमुख के लिए: विभाग आज कैसा है, और अगले वर्ष कितने लोग चाहिए, कितनी लागत पर।',
    steps: [
      ['मेरा विभाग', 'आज के लोग, खाली स्थान, इस वर्ष कौन जा रहा है (नोटिस या निश्चित अवधि का अंत), पिछले 12 महीनों में कितने गए, इस महीने की उपस्थिति, छुट्टी और ओवरटाइम, और भर्ती के अनुरोध देखें।'],
      ['वर्ष की योजना', 'वर्ष चुनें। हर पदनाम के लिए योजना आज से शुरू होती है; वर्ष के अंत में, शुरू होने का महीना और प्रति व्यक्ति मासिक लागत बदलें, और कारण बताएँ।'],
      ['पूर्वानुमान पढ़ें', 'भर्ती ज़रूरी = नियोजित − आज + जाने वाले + पिछले वर्ष की दर से जाने की संभावना वाले। लिखते समय वर्ष की लागत जुड़ती जाती है।'],
      ['मंज़ूरी के लिए भेजें', 'मंज़ूरी के लिए भेजें दबाएँ। मालिक या महाप्रबंधक इसे मंज़ूर करते हैं या कारण के साथ वापस भेजते हैं।'],
      ['भर्ती', 'मंज़ूर होने पर, भर्ती में नियोजित पदों के लिए भर्ती का अनुरोध करें।']
    ],
    ifs: [
      ['मुझे कार्यबल योजना टाइल नहीं दिखती', 'यह विभाग प्रमुखों (अपने विभाग के लिए), HR और प्रबंधन को दिखती है, जब DigiTrans कार्यबल योजना चालू कर दे।'],
      ['लागत खाली है', 'मासिक लागत पदनाम के वेतन बैंड के बीच से आती है, उन लोगों के लिए जो वेतन बैंड देख सकते हैं। नहीं तो लिख दें।'],
      ['कोई बटन नहीं दिख रहा', 'योजना सहेजें और मंज़ूरी के लिए भेजें विभाग प्रमुख और HR को दिखते हैं जब योजना ड्राफ़्ट हो या वापस भेजी गई हो। मंज़ूर करें और वापस भेजें मालिक और महाप्रबंधक को दिखते हैं जब यह रुकी हो, बनाने वाले को कभी नहीं।']
    ],
    tips: ['12 महीनों में ज़्यादा लोगों का जाना पूछने लायक है: कर्मचारी प्रतिक्रिया और बाहर जाते समय की बातचीत कारण बताती है।'] },
  ml: { t: 'തൊഴിൽശക്തി പദ്ധതി', kw: 'തൊഴിൽശക്തി എണ്ണം പദ്ധതി പ്രവചനം കൊഴിഞ്ഞുപോക്ക് ഒഴിവ് നിയമനം വകുപ്പ് മേധാവി ചെലവ്',
    sum: 'ഓരോ വകുപ്പ് മേധാവിക്കും: വകുപ്പ് ഇന്ന് എങ്ങനെ, അടുത്ത വർഷം എത്ര പേർ വേണം, എത്ര ചെലവിൽ.',
    steps: [
      ['എന്റെ വകുപ്പ്', 'ഇന്നത്തെ ആളുകൾ, ഒഴിവുകൾ, ഈ വർഷം പോകുന്നവർ (നോട്ടീസ് അല്ലെങ്കിൽ നിശ്ചിത കാലാവധി അവസാനം), കഴിഞ്ഞ 12 മാസത്തിൽ പോയവർ, ഈ മാസത്തെ ഹാജർ, അവധി, ഓവർടൈം, നിയമന അഭ്യർത്ഥനകൾ എന്നിവ കാണുക.'],
      ['വർഷത്തെ പദ്ധതി', 'വർഷം തിരഞ്ഞെടുക്കുക. ഓരോ ഡെസിഗ്നേഷനും പദ്ധതി ഇന്നത്തേതിൽ നിന്ന് തുടങ്ങും; വർഷാവസാനം, തുടങ്ങുന്ന മാസം, ഒരാൾക്ക് പ്രതിമാസ ചെലവ് എന്നിവ മാറ്റി കാരണം പറയുക.'],
      ['പ്രവചനം വായിക്കുക', 'വേണ്ട നിയമനങ്ങൾ = ആസൂത്രിതം − ഇന്ന് + പോകുന്നവർ + കഴിഞ്ഞ വർഷത്തെ നിരക്കിൽ പോകാൻ സാധ്യതയുള്ളവർ. ടൈപ്പ് ചെയ്യുമ്പോൾ വർഷത്തെ ചെലവ് കൂട്ടിക്കാണിക്കും.'],
      ['അംഗീകാരത്തിന് അയയ്ക്കുക', 'അംഗീകാരത്തിന് അയയ്ക്കുക അമർത്തുക. ഉടമയോ ജനറൽ മാനേജറോ അംഗീകരിക്കുകയോ കാരണത്തോടെ തിരിച്ചയയ്ക്കുകയോ ചെയ്യും.'],
      ['നിയമിക്കുക', 'അംഗീകരിച്ച ശേഷം, ആസൂത്രണം ചെയ്ത തസ്തികകൾക്കായി റിക്രൂട്ട്മെന്റിൽ നിയമനം ആവശ്യപ്പെടുക.']
    ],
    ifs: [
      ['തൊഴിൽശക്തി പദ്ധതി ടൈൽ കാണുന്നില്ല', 'DigiTrans തൊഴിൽശക്തി ആസൂത്രണം ഓണാക്കിയാൽ, വകുപ്പ് മേധാവികൾക്ക് (സ്വന്തം വകുപ്പിന്), HR-നും മാനേജ്മെന്റിനും കാണും.'],
      ['ചെലവ് ഒഴിഞ്ഞിരിക്കുന്നു', 'പ്രതിമാസ ചെലവ് ഡെസിഗ്നേഷന്റെ ശമ്പള ബാൻഡിന്റെ മധ്യത്തിൽ നിന്ന്, ശമ്പള ബാൻഡ് കാണാവുന്നവർക്ക്. അല്ലെങ്കിൽ ടൈപ്പ് ചെയ്യുക.'],
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'പദ്ധതി സേവ് ചെയ്യുക, അംഗീകാരത്തിന് അയയ്ക്കുക എന്നിവ പദ്ധതി ഡ്രാഫ്റ്റോ തിരിച്ചയച്ചതോ ആയിരിക്കുമ്പോൾ വകുപ്പ് മേധാവിക്കും HR-നും. അംഗീകരിക്കുക, തിരിച്ചയയ്ക്കുക കാത്തിരിക്കുമ്പോൾ ഉടമയ്ക്കും ജനറൽ മാനേജർക്കും, തയ്യാറാക്കിയയാൾക്ക് ഒരിക്കലുമില്ല.']
    ],
    tips: ['12 മാസത്തിൽ പോയവരുടെ എണ്ണം കൂടുതലാണെങ്കിൽ ചോദിക്കേണ്ടതാണ്: ജീവനക്കാരുടെ അഭിപ്രായവും പോകുമ്പോഴുള്ള സംഭാഷണവും കാരണം പറയും.'] }
}];
