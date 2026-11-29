// Drop 21.21 Help topic: formulas and batches.
module.exports = [{
  id: 'formulas', g: 'stores', tiles: ['formulas'], icon: 'science', pages: ['formulas', 'formulaView', 'batchRecord'], by: ['ops.formula.create', 'ops.batch_record.edit'], rel: ['production', 'mrp'],
  en: { t: 'Formulas and batches', kw: 'formula recipe percentage batch size scale chemical paint food pharma version batch record step reading ph work order',
    sum: 'A product\'s formula by percentage of a standard batch, with versions; scaled to any batch size into a work order, with a batch record of each step.',
    steps: [
      ['Write the formula', 'Tap Add a formula: the product, the standard batch, each ingredient\'s % (they add up to 100) and the steps of the batch record, with the reading each step needs, if any.'],
      ['Approve it', 'Someone other than who prepared it taps Approve this version: the product\'s bill of material is made from it and the version before is retired. To change it later, Make a new version.'],
      ['Work out any size', 'On the formula, type a batch size to see each ingredient\'s quantity for it.'],
      ['Make a batch', 'Tap Make a batch with its size, the day and the stores: a planned work order (release it and give material under Production) and its batch record.'],
      ['Keep the batch record', 'Under Batch records, tap Done on each step in order, typing the reading where asked; who and when are kept. The record closes with its last step.']
    ],
    ifs: [
      ['Approve is refused', 'The person who prepared a version cannot approve it.', ['formulaView:bat.approve', 'formulaView:bat.edit']],
      ['Make a batch is missing', 'It shows on an approved version, to people who make work orders. Production must be on.', ['formulaView:bat.make', 'formulaView:bat.new_version', '*right']],
      ['A step will not tick', 'Steps are done in order, and a step with a reading needs it typed first.', ['batchRecord:bat.done', 'batchRecord:bat.open_wo']]
    ],
    tips: ['Keep the standard batch to the size you usually make, so the bill of material reads naturally.'] },
  hi: { t: 'फ़ॉर्मूला और बैच', kw: 'फ़ॉर्मूला नुस्खा प्रतिशत बैच आकार अनुपात रसायन पेंट खाद्य फ़ार्मा संस्करण बैच रिकॉर्ड चरण रीडिंग ph वर्क ऑर्डर',
    sum: 'मानक बैच के प्रतिशत में उत्पाद का फ़ॉर्मूला, संस्करणों के साथ; किसी भी आकार के वर्क ऑर्डर में, हर चरण के बैच रिकॉर्ड के साथ।',
    steps: [
      ['फ़ॉर्मूला लिखें', 'फ़ॉर्मूला जोड़ें दबाएँ: उत्पाद, मानक बैच, हर सामग्री का % (जोड़ 100) और बैच रिकॉर्ड के चरण, जहाँ ज़रूरी हो रीडिंग के साथ।'],
      ['मंज़ूर करें', 'बनाने वाले के अलावा कोई यह संस्करण मंज़ूर करें दबाता है: इससे उत्पाद की सामग्री सूची बनती है और पिछला संस्करण हटता है। बाद में बदलने के लिए नया संस्करण बनाएँ।'],
      ['कोई भी आकार', 'फ़ॉर्मूले पर बैच आकार लिखें, हर सामग्री की मात्रा दिखेगी।'],
      ['बैच बनाएँ', 'आकार, दिन और स्टोर के साथ बैच बनाएँ दबाएँ: एक योजना वाला वर्क ऑर्डर (उत्पादन में जारी करें और माल दें) और उसका बैच रिकॉर्ड।'],
      ['बैच रिकॉर्ड रखें', 'बैच रिकॉर्ड में हर चरण पर क्रम से हो गया दबाएँ, जहाँ माँगा जाए रीडिंग लिखें; कौन और कब रहता है। आखिरी चरण से रिकॉर्ड बंद होता है।']
    ],
    ifs: [
      ['मंज़ूरी नहीं हुई', 'संस्करण बनाने वाला उसे मंज़ूर नहीं कर सकता।'],
      ['बैच बनाएँ नहीं दिख रहा', 'यह मंज़ूर संस्करण पर वर्क ऑर्डर बनाने वालों को दिखता है। उत्पादन चालू होना चाहिए।'],
      ['चरण टिक नहीं होता', 'चरण क्रम से होते हैं, और रीडिंग वाले चरण में पहले रीडिंग लिखें।']
    ],
    tips: ['मानक बैच वही रखें जो आप आमतौर पर बनाते हैं, ताकि सामग्री सूची स्वाभाविक लगे।'] },
  ml: { t: 'ഫോർമുലകളും ബാച്ചുകളും', kw: 'ഫോർമുല പാചകക്കുറിപ്പ് ശതമാനം ബാച്ച് വലുപ്പം അനുപാതം രാസവസ്തു പെയിന്റ് ഭക്ഷണം ഫാർമ പതിപ്പ് ബാച്ച് രേഖ ഘട്ടം റീഡിംഗ് ph വർക്ക് ഓർഡർ',
    sum: 'ഒരു സ്റ്റാൻഡേർഡ് ബാച്ചിന്റെ ശതമാനത്തിൽ ഉൽപ്പന്നത്തിന്റെ ഫോർമുല, പതിപ്പുകളോടെ; ഏത് വലുപ്പത്തിലും വർക്ക് ഓർഡറായി, ഓരോ ഘട്ടത്തിന്റെയും ബാച്ച് രേഖയോടെ.',
    steps: [
      ['ഫോർമുല എഴുതുക', 'ഫോർമുല ചേർക്കുക അമർത്തുക: ഉൽപ്പന്നം, സ്റ്റാൻഡേർഡ് ബാച്ച്, ഓരോ ചേരുവയുടെയും % (ആകെ 100), ബാച്ച് രേഖയുടെ ഘട്ടങ്ങൾ, വേണ്ടിടത്ത് റീഡിംഗോടെ.'],
      ['അംഗീകരിക്കുക', 'തയ്യാറാക്കിയ ആളല്ലാത്ത ഒരാൾ ഈ പതിപ്പ് അംഗീകരിക്കുക അമർത്തും: ഉൽപ്പന്നത്തിന്റെ ബിൽ ഓഫ് മെറ്റീരിയൽ ഉണ്ടാകും, പഴയ പതിപ്പ് മാറും. പിന്നീട് മാറ്റാൻ പുതിയ പതിപ്പ് ഉണ്ടാക്കുക.'],
      ['ഏത് വലുപ്പവും', 'ഫോർമുലയിൽ ബാച്ച് വലുപ്പം നൽകിയാൽ ഓരോ ചേരുവയുടെയും അളവ് കാണാം.'],
      ['ബാച്ച് ഉണ്ടാക്കുക', 'വലുപ്പവും ദിവസവും സ്റ്റോറുകളുമായി ബാച്ച് ഉണ്ടാക്കുക അമർത്തുക: ഒരു പ്ലാൻ ചെയ്ത വർക്ക് ഓർഡർ (പ്രൊഡക്ഷനിൽ റിലീസ് ചെയ്ത് സാധനം നൽകുക), അതിന്റെ ബാച്ച് രേഖ.'],
      ['ബാച്ച് രേഖ സൂക്ഷിക്കുക', 'ബാച്ച് രേഖകളിൽ ഓരോ ഘട്ടത്തിലും ക്രമത്തിൽ കഴിഞ്ഞു അമർത്തുക, ചോദിക്കുന്നിടത്ത് റീഡിംഗ് നൽകുക; ആര്, എപ്പോൾ എന്നിവ സൂക്ഷിക്കും. അവസാന ഘട്ടത്തോടെ രേഖ അടയും.']
    ],
    ifs: [
      ['അംഗീകാരം നിരസിച്ചു', 'പതിപ്പ് തയ്യാറാക്കിയ ആൾക്ക് അത് അംഗീകരിക്കാനാകില്ല.'],
      ['ബാച്ച് ഉണ്ടാക്കുക കാണുന്നില്ല', 'അംഗീകരിച്ച പതിപ്പിൽ വർക്ക് ഓർഡർ ഉണ്ടാക്കുന്നവർക്ക് കാണും. പ്രൊഡക്ഷൻ ഓണായിരിക്കണം.'],
      ['ഒരു ഘട്ടം ടിക്ക് ആകുന്നില്ല', 'ഘട്ടങ്ങൾ ക്രമത്തിൽ, റീഡിംഗ് വേണ്ട ഘട്ടത്തിൽ ആദ്യം റീഡിംഗ് നൽകുക.']
    ],
    tips: ['സാധാരണ ഉണ്ടാക്കുന്ന വലുപ്പം സ്റ്റാൻഡേർഡ് ബാച്ചായി വെക്കുക, ബിൽ ഓഫ് മെറ്റീരിയൽ സ്വാഭാവികമായി വായിക്കാം.'] }
}];
