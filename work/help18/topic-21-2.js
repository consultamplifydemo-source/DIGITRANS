// Drop 21.2 Help topic: staff at client sites.
module.exports = [{
  id: 'deployments', g: 'sales', tiles: ['deployments'], icon: 'badge', pages: ['deployments'], by: ['ops.deployment.create', 'ops.deployment_bill.create'], rel: ['order', 'team_attendance', 'employees'],
  en: { t: 'Staff at client sites', kw: 'manpower deployment security housekeeping guard client site bill rate staffing outsourcing',
    sum: 'Your people working at clients\' sites, and each site\'s monthly bill from the days they were there.',
    steps: [
      ['Add a client site', 'Under Client sites, add the client, the site, the service it is billed as and, to count days from attendance, the work site people check in at.'],
      ['Deploy someone', 'Under People on sites, tap Deploy someone: who, which site, as what, from and until, and the bill rate by the day or the month. A person is on one site at a time.'],
      ['Bill the month', 'Under Monthly bill, pick the site and the month: each person\'s days are worked out (attendance at the site\'s work site, half days as half; or the days deployed). Change a day count if needed and tap Make the order for this month.']
    ],
    ifs: [
      ['How the amount is worked out', 'By the day: the rate × days present at the site. By the month: the rate × the share of the month deployed (15 of 30 days = half).'],
      ['A button is missing', 'Adding sites and billing show to sales managers and the GM; deploying also to HR.', ['*right']]
    ],
    tips: ['Each site is billed once a month; the order is a draft to confirm and bill as usual.'] },
  hi: { t: 'क्लाइंट साइट पर स्टाफ', kw: 'मैनपावर तैनाती सुरक्षा हाउसकीपिंग गार्ड क्लाइंट साइट बिल दर',
    sum: 'क्लाइंट की साइटों पर काम कर रहे आपके लोग, और हर साइट का मासिक बिल उनके वहाँ के दिनों से।',
    steps: [
      ['क्लाइंट साइट जोड़ें', 'क्लाइंट साइटें में क्लाइंट, साइट, किस सेवा के रूप में बिल, और उपस्थिति से दिन गिनने के लिए वह कार्य स्थल जहाँ लोग चेक-इन करते हैं, जोड़ें।'],
      ['किसी को तैनात करें', 'साइट पर लोग में किसी को तैनात करें दबाएँ: कौन, कौन-सी साइट, किस रूप में, कब से कब तक, और दिन या महीने के हिसाब से बिल दर। एक व्यक्ति एक समय में एक ही साइट पर होता है।'],
      ['महीने का बिल', 'मासिक बिल में साइट और महीना चुनें: हर व्यक्ति के दिन निकलते हैं (साइट के कार्य स्थल पर उपस्थिति, आधा दिन आधा; या तैनाती के दिन)। ज़रूरत हो तो दिन बदलें और इस महीने का ऑर्डर बनाएँ दबाएँ।']
    ],
    ifs: [
      ['राशि कैसे निकलती है', 'दिन के हिसाब से: दर × साइट पर उपस्थित दिन। महीने के हिसाब से: दर × महीने का तैनात हिस्सा (30 में से 15 दिन = आधा)।'],
      ['कोई बटन नहीं दिख रहा', 'साइट जोड़ना और बिल करना बिक्री प्रबंधकों और GM को दिखता है; तैनात करना HR को भी।']
    ],
    tips: ['हर साइट का बिल महीने में एक बार बनता है; ऑर्डर ड्राफ़्ट है, सामान्य रूप से पक्का करके बिल करें।'] },
  ml: { t: 'ക്ലയന്റ് സൈറ്റുകളിലെ ജീവനക്കാർ', kw: 'മാൻപവർ നിയോഗം സെക്യൂരിറ്റി ഹൗസ്‌കീപ്പിംഗ് ഗാർഡ് ക്ലയന്റ് സൈറ്റ് ബിൽ നിരക്ക്',
    sum: 'ക്ലയന്റുകളുടെ സൈറ്റുകളിൽ ജോലി ചെയ്യുന്ന നിങ്ങളുടെ ആളുകളും, അവർ അവിടെയുണ്ടായിരുന്ന ദിവസങ്ങളിൽ നിന്ന് ഓരോ സൈറ്റിന്റെയും മാസ ബില്ലും.',
    steps: [
      ['ക്ലയന്റ് സൈറ്റ് ചേർക്കുക', 'ക്ലയന്റ് സൈറ്റുകൾ എന്നതിൽ ക്ലയന്റ്, സൈറ്റ്, ബിൽ ചെയ്യുന്ന സേവനം, ഹാജരിൽ നിന്ന് ദിവസം കണക്കാക്കാൻ ആളുകൾ ചെക്ക്-ഇൻ ചെയ്യുന്ന ജോലിസ്ഥലം എന്നിവ ചേർക്കുക.'],
      ['ഒരാളെ നിയോഗിക്കുക', 'സൈറ്റുകളിലെ ആളുകൾ എന്നതിൽ ഒരാളെ നിയോഗിക്കുക അമർത്തുക: ആര്, ഏത് സൈറ്റ്, ഏത് ജോലിയിൽ, എന്ന് മുതൽ എന്ന് വരെ, ദിവസ അല്ലെങ്കിൽ മാസ ബിൽ നിരക്ക്. ഒരാൾ ഒരു സമയം ഒരു സൈറ്റിൽ മാത്രം.'],
      ['മാസം ബിൽ ചെയ്യുക', 'മാസ ബിൽ എന്നതിൽ സൈറ്റും മാസവും തിരഞ്ഞെടുക്കുക: ഓരോരുത്തരുടെയും ദിവസങ്ങൾ കണക്കാക്കും (സൈറ്റിന്റെ ജോലിസ്ഥലത്തെ ഹാജർ, അർധദിനം പകുതി; അല്ലെങ്കിൽ നിയോഗിച്ച ദിവസങ്ങൾ). വേണമെങ്കിൽ ദിവസം മാറ്റി ഈ മാസത്തെ ഓർഡർ ഉണ്ടാക്കുക അമർത്തുക.']
    ],
    ifs: [
      ['തുക എങ്ങനെ കണക്കാക്കുന്നു', 'ദിവസ കണക്കിൽ: നിരക്ക് × സൈറ്റിൽ ഹാജരായ ദിവസങ്ങൾ. മാസ കണക്കിൽ: നിരക്ക് × നിയോഗിച്ച മാസ ഭാഗം (30-ൽ 15 ദിവസം = പകുതി).'],
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'സൈറ്റ് ചേർക്കലും ബിൽ ചെയ്യലും സെയിൽസ് മാനേജർമാർക്കും GM-നും; നിയോഗിക്കൽ HR-നും.']
    ],
    tips: ['ഓരോ സൈറ്റും മാസത്തിൽ ഒരിക്കൽ ബിൽ ചെയ്യും; ഓർഡർ ഡ്രാഫ്റ്റാണ്, സാധാരണ പോലെ ഉറപ്പിച്ച് ബിൽ ചെയ്യുക.'] }
}];
