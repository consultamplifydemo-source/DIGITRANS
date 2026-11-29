// Drop 21.19 Help topic: crops and livestock.
module.exports = [{
  id: 'farm', g: 'stores', tiles: ['farm'], icon: 'agriculture', pages: ['farm', 'cycleView'], by: ['ops.crop_cycle.create', 'ops.cycle_entry.create'], rel: ['stock', 'production'],
  en: { t: 'Crops and livestock', kw: 'farm agriculture crop paddy season sowing harvest field plot fertiliser seed livestock poultry dairy broiler shed feed mortality yield cost per acre',
    sum: 'Plots and the cycles on them: a crop or a batch of animals, what goes into it, what it yields, and the harvest into stock at its cost.',
    steps: [
      ['Add the plots', 'Under Plots, tap Add a plot: a field, shed, pond or greenhouse, with its area.'],
      ['Start a cycle', 'Under Cycles, tap Start a cycle: a crop or animals, the plot, the name and season, when it was sown or placed (and how many animals), what is harvested and the store.'],
      ['Record what goes in', 'On the cycle, tap Input from stock for seed, fertiliser or feed (taken from the store at its cost), Labour and Other cost for the rest; for animals, Deaths and Yield too.'],
      ['Harvest', 'Tap Harvest into stock with the quantity: it goes into stock at the cycle\'s cost so far, and the cycle ends. The cost an acre and a unit are shown.']
    ],
    ifs: [
      ['How the cost is booked', 'Inputs move from stock to work in progress; at the harvest the stock is valued at the whole cost, taking the inputs out of work in progress and the labour and other costs (paid through payroll or vouchers) into production costs absorbed.'],
      ['A cycle ends without a harvest', 'Tap End without a harvest with a reason; Accounts is told to write off what is left in work in progress.', ['cycleView:crp.close']],
      ['A button is missing', 'Cycles are run by the GM, the production supervisor and the store; entries are added while a cycle runs.', ['*right', 'farm:crp.start', 'farm:crp.new_plot']]
    ],
    tips: ['One cycle a plot at a time: harvest or end it before starting the next season.'] },
  hi: { t: 'फ़सल और पशु', kw: 'खेत कृषि फ़सल धान मौसम बुवाई कटाई प्लॉट खाद बीज पशु मुर्गी डेयरी ब्रॉयलर शेड चारा मृत्यु उपज प्रति एकड़ लागत',
    sum: 'प्लॉट और उन पर चक्र: फ़सल या पशुओं का बैच, उसमें क्या लगा, क्या मिला, और कटाई लागत पर स्टॉक में।',
    steps: [
      ['प्लॉट जोड़ें', 'प्लॉट में प्लॉट जोड़ें दबाएँ: खेत, शेड, तालाब या ग्रीनहाउस, क्षेत्रफल के साथ।'],
      ['चक्र शुरू करें', 'चक्र में चक्र शुरू करें दबाएँ: फ़सल या पशु, प्लॉट, नाम और मौसम, कब बोया या रखा (और कितने पशु), कटाई किस वस्तु में और स्टोर।'],
      ['क्या लगा दर्ज करें', 'चक्र पर बीज, खाद या चारे के लिए स्टॉक से सामग्री (स्टोर से लागत पर), बाकी के लिए मज़दूरी और अन्य खर्च; पशुओं के लिए मृत्यु और उपज भी।'],
      ['कटाई', 'मात्रा के साथ कटाई स्टॉक में दबाएँ: अब तक की लागत पर स्टॉक में जाती है, और चक्र खत्म होता है। प्रति एकड़ और प्रति इकाई लागत दिखती है।']
    ],
    ifs: [
      ['लागत कैसे दर्ज होती है', 'सामग्री स्टॉक से काम जारी (WIP) में जाती है; कटाई पर स्टॉक पूरी लागत पर, WIP से सामग्री निकालकर और मज़दूरी व अन्य खर्च (पेरोल या वाउचर से चुकाए) उत्पादन लागत समाहित में।'],
      ['चक्र बिना कटाई खत्म', 'कारण के साथ बिना कटाई बंद करें दबाएँ; लेखा विभाग को WIP में बचा राइट-ऑफ़ करने को बताया जाता है।'],
      ['कोई बटन नहीं दिख रहा', 'चक्र GM, उत्पादन पर्यवेक्षक और स्टोर चलाते हैं; प्रविष्टियाँ चक्र चलते समय जुड़ती हैं।']
    ],
    tips: ['एक प्लॉट पर एक समय में एक चक्र: अगला मौसम शुरू करने से पहले कटाई करें या बंद करें।'] },
  ml: { t: 'വിളകളും കന്നുകാലികളും', kw: 'കൃഷി വിള നെല്ല് സീസൺ വിത വിളവെടുപ്പ് വയൽ പ്ലോട്ട് വളം വിത്ത് കന്നുകാലി കോഴി ഡെയറി ബ്രോയിലർ ഷെഡ് തീറ്റ മരണം വിളവ് ഏക്കറിന് ചെലവ്',
    sum: 'പ്ലോട്ടുകളും അവയിലെ സൈക്കിളുകളും: ഒരു വിള അല്ലെങ്കിൽ മൃഗങ്ങളുടെ ബാച്ച്, അതിൽ ചെലവായത്, കിട്ടിയത്, ചെലവിൽ സ്റ്റോക്കിലേക്ക് വിളവ്.',
    steps: [
      ['പ്ലോട്ടുകൾ ചേർക്കുക', 'പ്ലോട്ടുകൾ എന്നതിൽ പ്ലോട്ട് ചേർക്കുക അമർത്തുക: വയൽ, ഷെഡ്, കുളം അല്ലെങ്കിൽ ഗ്രീൻഹൗസ്, വിസ്തീർണത്തോടെ.'],
      ['സൈക്കിൾ തുടങ്ങുക', 'സൈക്കിളുകൾ എന്നതിൽ സൈക്കിൾ തുടങ്ങുക അമർത്തുക: വിളയോ മൃഗങ്ങളോ, പ്ലോട്ട്, പേരും സീസണും, എന്ന് വിതച്ചു അല്ലെങ്കിൽ ഇട്ടു (എത്ര മൃഗങ്ങൾ), വിളവ് ഏത് ഇനം, സ്റ്റോർ.'],
      ['ചെലവായത് രേഖപ്പെടുത്തുക', 'സൈക്കിളിൽ വിത്ത്, വളം, തീറ്റ എന്നിവയ്ക്ക് സ്റ്റോക്കിൽ നിന്ന് ഇൻപുട്ട് (സ്റ്റോറിൽ നിന്ന് ചെലവിൽ), ബാക്കിക്ക് കൂലിയും മറ്റ് ചെലവും; മൃഗങ്ങൾക്ക് മരണവും വിളവും.'],
      ['വിളവെടുപ്പ്', 'അളവോടെ വിളവ് സ്റ്റോക്കിലേക്ക് അമർത്തുക: ഇതുവരെയുള്ള ചെലവിൽ സ്റ്റോക്കിലേക്ക് പോകും, സൈക്കിൾ അവസാനിക്കും. ഏക്കറിനും യൂണിറ്റിനുമുള്ള ചെലവ് കാണിക്കും.']
    ],
    ifs: [
      ['ചെലവ് എങ്ങനെ കണക്കിൽ', 'ഇൻപുട്ടുകൾ സ്റ്റോക്കിൽ നിന്ന് നടന്നുകൊണ്ടിരിക്കുന്ന പണിയിലേക്ക് (WIP); വിളവെടുപ്പിൽ സ്റ്റോക്ക് മുഴുവൻ ചെലവിൽ, WIP-ൽ നിന്ന് ഇൻപുട്ടുകൾ എടുത്ത്, കൂലിയും മറ്റ് ചെലവും (ശമ്പളം അല്ലെങ്കിൽ വൗച്ചർ വഴി നൽകിയത്) ഉൽപ്പാദന ചെലവ് ഉൾക്കൊണ്ടതിലേക്ക്.'],
      ['വിളവില്ലാതെ സൈക്കിൾ അവസാനിക്കുന്നു', 'കാരണം പറഞ്ഞ് വിളവില്ലാതെ അവസാനിപ്പിക്കുക അമർത്തുക; WIP-ൽ ബാക്കിയുള്ളത് എഴുതിത്തള്ളാൻ അക്കൗണ്ട്സിനെ അറിയിക്കും.'],
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'സൈക്കിളുകൾ GM-ഉം പ്രൊഡക്ഷൻ സൂപ്പർവൈസറും സ്റ്റോറും നടത്തും; സൈക്കിൾ നടക്കുമ്പോൾ എൻട്രികൾ ചേർക്കാം.']
    ],
    tips: ['ഒരു പ്ലോട്ടിൽ ഒരു സമയം ഒരു സൈക്കിൾ: അടുത്ത സീസൺ തുടങ്ങും മുമ്പ് വിളവെടുക്കുകയോ അവസാനിപ്പിക്കുകയോ ചെയ്യുക.'] }
}];
