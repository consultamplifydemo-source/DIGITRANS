// Drop 20.6 Help topic: staff feedback and surveys.
module.exports = [{
  id: 'feedback', g: 'mywork', tiles: ['feedback'], icon: 'forum', pages: ['feedback', 'surveyForm', 'surveyView'], by: ['hr.survey.create', 'hr.feedback.view'], rel: ['workforce', 'reviews', 'announcements'],
  en: { t: 'Feedback and surveys', kw: 'feedback suggestion concern complaint praise idea anonymous survey questionnaire staff opinion department head',
    sum: 'Tell your department head, HR or management what you think, with or without your name, and answer staff surveys.',
    steps: [
      ['Give feedback', 'Under Give feedback, pick who it is for (your department head, HR or management) and what it is (a suggestion, a concern, praise or an idea), write it and tap Send.'],
      ['Without your name', 'Tick Send it without my name: nobody can see who sent it, not even in the edit log. You can still read the answer under What I sent.'],
      ['Answer it', 'Department heads, HR and management read what was sent to them under Sent to me, write an answer and send it, or close it.'],
      ['Answer a survey', 'Open surveys you are asked to answer are under Surveys. Answer each question (1 to 5, yes or no, or in words) and send your answers once.'],
      ['Run a survey', 'HR taps New survey: the questions, who answers, the days it is open, whether it is anonymous, and from how many answers the results show. Then Open it: tell everyone.'],
      ['See the results', 'Averages, yes %, and what people wrote, shown once enough people have answered; each department apart only when it has that many.']
    ],
    ifs: [
      ['My department head is not offered', 'Your department has no head on the org chart. Send it to HR or management.'],
      ['The results are hidden', 'They show once the least number of answers set for the survey is in, so that nobody can be picked out.'],
      ['A button is missing', 'New survey, Change the survey, Open it and Close the survey show to HR. Sent to me shows to department heads, HR and management. Give feedback shows to people with an employee record.', []]
    ],
    tips: ['In a small department, people may guess who sent something even without a name.', 'Department heads see the results of surveys of their department.'] },
  hi: { t: 'प्रतिक्रिया और सर्वेक्षण', kw: 'प्रतिक्रिया सुझाव चिंता शिकायत प्रशंसा विचार गुमनाम सर्वेक्षण प्रश्नावली राय',
    sum: 'अपने विभाग प्रमुख, HR या प्रबंधन को बताएँ कि आप क्या सोचते हैं, नाम के साथ या बिना, और कर्मचारी सर्वेक्षणों का उत्तर दें।',
    steps: [
      ['प्रतिक्रिया दें', 'प्रतिक्रिया दें में चुनें किसके लिए है (विभाग प्रमुख, HR या प्रबंधन) और क्या है (सुझाव, चिंता, प्रशंसा या विचार), लिखें और भेजें दबाएँ।'],
      ['बिना नाम के', 'मेरे नाम के बिना भेजें पर टिक करें: कोई नहीं देख सकता कि किसने भेजा, संपादन लॉग में भी नहीं। उत्तर आप मैंने क्या भेजा में पढ़ सकते हैं।'],
      ['उत्तर दें', 'विभाग प्रमुख, HR और प्रबंधन मुझे भेजी गई में अपने लिए भेजी बातें पढ़ते हैं, उत्तर लिखकर भेजते हैं, या बंद करते हैं।'],
      ['सर्वेक्षण का उत्तर', 'जिन सर्वेक्षणों का आपको उत्तर देना है वे सर्वेक्षण में हैं। हर प्रश्न का उत्तर दें (1 से 5, हाँ या नहीं, या शब्दों में) और एक बार भेजें।'],
      ['सर्वेक्षण चलाएँ', 'HR नया सर्वेक्षण दबाता है: प्रश्न, कौन उत्तर देगा, कितने दिन खुला, गुमनाम या नहीं, और कितने उत्तरों के बाद परिणाम दिखें। फिर खोलें: सबको बताएँ।'],
      ['परिणाम देखें', 'औसत, हाँ %, और लोगों ने क्या लिखा, तब दिखता है जब पर्याप्त लोग उत्तर दे दें; हर विभाग अलग तभी जब उसमें उतने हों।']
    ],
    ifs: [
      ['मेरे विभाग प्रमुख का विकल्प नहीं है', 'संगठन चार्ट पर आपके विभाग का कोई प्रमुख नहीं है। HR या प्रबंधन को भेजें।'],
      ['परिणाम छिपे हैं', 'सर्वेक्षण के लिए तय न्यूनतम उत्तर आने पर दिखते हैं, ताकि किसी को पहचाना न जा सके।'],
      ['कोई बटन नहीं दिख रहा', 'नया सर्वेक्षण, सर्वेक्षण बदलें, खोलें और बंद करें HR को दिखते हैं। मुझे भेजी गई विभाग प्रमुखों, HR और प्रबंधन को दिखती है। प्रतिक्रिया दें कर्मचारी रिकॉर्ड वाले लोगों को दिखता है।']
    ],
    tips: ['छोटे विभाग में बिना नाम के भी लोग अनुमान लगा सकते हैं कि किसने भेजा।', 'विभाग प्रमुख अपने विभाग के सर्वेक्षणों के परिणाम देखते हैं।'] },
  ml: { t: 'അഭിപ്രായവും സർവേകളും', kw: 'അഭിപ്രായം നിർദ്ദേശം ആശങ്ക പരാതി പ്രശംസ ആശയം പേരില്ലാതെ സർവേ ചോദ്യാവലി',
    sum: 'നിങ്ങളുടെ വകുപ്പ് മേധാവിയോടോ HR-നോടോ മാനേജ്മെന്റിനോടോ നിങ്ങൾ ചിന്തിക്കുന്നത് പേരോടെയോ പേരില്ലാതെയോ പറയുക, ജീവനക്കാരുടെ സർവേകൾക്ക് ഉത്തരം നൽകുക.',
    steps: [
      ['അഭിപ്രായം നൽകുക', 'അഭിപ്രായം നൽകുക എന്നതിൽ ആർക്ക് (വകുപ്പ് മേധാവി, HR അല്ലെങ്കിൽ മാനേജ്മെന്റ്), എന്ത് (നിർദ്ദേശം, ആശങ്ക, പ്രശംസ അല്ലെങ്കിൽ ആശയം) എന്ന് തിരഞ്ഞെടുത്ത് എഴുതി അയയ്ക്കുക അമർത്തുക.'],
      ['പേരില്ലാതെ', 'എന്റെ പേരില്ലാതെ അയയ്ക്കുക ടിക്ക് ചെയ്യുക: ആര് അയച്ചുവെന്ന് ആർക്കും കാണാനാവില്ല, എഡിറ്റ് ലോഗിൽ പോലും. മറുപടി ഞാൻ അയച്ചത് എന്നതിൽ വായിക്കാം.'],
      ['മറുപടി നൽകുക', 'വകുപ്പ് മേധാവികളും HR-ഉം മാനേജ്മെന്റും എനിക്ക് അയച്ചത് എന്നതിൽ വായിച്ച്, മറുപടി എഴുതി അയയ്ക്കുകയോ അടയ്ക്കുകയോ ചെയ്യുന്നു.'],
      ['സർവേയ്ക്ക് ഉത്തരം', 'നിങ്ങൾ ഉത്തരം നൽകേണ്ട സർവേകൾ സർവേകൾ എന്നതിലുണ്ട്. ഓരോ ചോദ്യത്തിനും ഉത്തരം നൽകി (1 മുതൽ 5, അതെ അല്ലെങ്കിൽ ഇല്ല, അല്ലെങ്കിൽ വാക്കുകളിൽ) ഒരിക്കൽ അയയ്ക്കുക.'],
      ['സർവേ നടത്തുക', 'HR പുതിയ സർവേ അമർത്തുന്നു: ചോദ്യങ്ങൾ, ആര് ഉത്തരം നൽകുന്നു, തുറന്നിരിക്കുന്ന ദിവസങ്ങൾ, പേരില്ലാത്തതോ എന്ന്, എത്ര ഉത്തരം മുതൽ ഫലം കാണുമെന്ന്. പിന്നെ തുറക്കുക: എല്ലാവരെയും അറിയിക്കുക.'],
      ['ഫലം കാണുക', 'ശരാശരി, അതെ %, ആളുകൾ എഴുതിയത്, ആവശ്യത്തിന് പേർ ഉത്തരം നൽകിയാൽ കാണും; ഓരോ വകുപ്പും വെവ്വേറെ, അത്രയും പേരുള്ളപ്പോൾ മാത്രം.']
    ],
    ifs: [
      ['എന്റെ വകുപ്പ് മേധാവിയെ കാണിക്കുന്നില്ല', 'ഓർഗ് ചാർട്ടിൽ നിങ്ങളുടെ വകുപ്പിന് മേധാവിയില്ല. HR-നോ മാനേജ്മെന്റിനോ അയയ്ക്കുക.'],
      ['ഫലം മറച്ചിരിക്കുന്നു', 'സർവേയ്ക്ക് നിശ്ചയിച്ച കുറഞ്ഞ ഉത്തരങ്ങൾ വന്നാൽ കാണും, ആരെയും തിരിച്ചറിയാതിരിക്കാൻ.'],
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'പുതിയ സർവേ, സർവേ മാറ്റുക, തുറക്കുക, സർവേ അടയ്ക്കുക HR-ന് കാണും. എനിക്ക് അയച്ചത് വകുപ്പ് മേധാവികൾക്കും HR-നും മാനേജ്മെന്റിനും. അഭിപ്രായം നൽകുക ജീവനക്കാരുടെ രേഖയുള്ളവർക്ക്.']
    ],
    tips: ['ചെറിയ വകുപ്പിൽ പേരില്ലാതെയും ആര് അയച്ചുവെന്ന് ആളുകൾ ഊഹിച്ചേക്കാം.', 'വകുപ്പ് മേധാവികൾക്ക് അവരുടെ വകുപ്പിലെ സർവേകളുടെ ഫലം കാണാം.'] }
}];
