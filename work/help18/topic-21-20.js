// Drop 21.20 Help topic: collection and weighing.
module.exports = [{
  id: 'weighing', g: 'stores', tiles: ['weighing'], icon: 'scale', pages: ['weighing'], by: ['ops.weighing.create'], rel: ['buy', 'receive', 'order', 'stock'],
  en: { t: 'Collection and weighing', kw: 'waste recycling scrap collection route round vehicle weighbridge weighing ticket gross tare net kg material grade pet cardboard',
    sum: 'Collection points on routes, rounds out with a vehicle, and weighing tickets that buy the material or bill for collecting it.',
    steps: [
      ['Add the collection points', 'Under Collection points, tap Add a collection point: its name and route, who it is, and whether we buy the material (a vendor) or bill for collecting it (a customer, with ₹ a kg).'],
      ['Send out a round', 'Under Weighing, tap Send out a round: the route, vehicle and driver. Tap Back when it returns.'],
      ['Weigh each load', 'Tap Weigh a load: the point, the material and grade, gross and tare (the net is worked out), the rate when buying, and the store.'],
      ['What follows', 'A bought load becomes a draft purchase order at that rate: purchase sends it and the store receives the goods as usual. A collected load becomes a draft order for the collection, and the material goes into stock at no cost.']
    ],
    ifs: [
      ['Stock by grade', 'Each grade is an item counted in kg; Stock by grade shows what is held of each.'],
      ['A point is refused', 'A buying point must be a vendor, a billing point a customer with a service and a rate a kg.'],
      ['A button is missing', 'Points are set up by the store manager, sales managers and the GM; rounds and weighing by the store.', ['*right', 'weighing:wst.new_point', 'weighing:wst.weigh', 'weighing:wst.new_round', 'weighing:wst.back', 'weighing:wst.round']]
    ],
    tips: ['Weigh the empty vehicle once each day and use it as the tare.'] },
  hi: { t: 'संग्रह और तौल', kw: 'कचरा रीसाइक्लिंग कबाड़ संग्रह रूट राउंड वाहन धर्मकांटा तौल टिकट कुल खाली शुद्ध किलो माल ग्रेड pet गत्ता',
    sum: 'रूट पर संग्रह स्थल, वाहन के साथ राउंड, और तौल टिकट जो माल खरीदते हैं या संग्रह का बिल बनाते हैं।',
    steps: [
      ['संग्रह स्थल जोड़ें', 'संग्रह स्थल में संग्रह स्थल जोड़ें दबाएँ: नाम और रूट, कौन है, और हम माल खरीदते हैं (विक्रेता) या संग्रह का बिल बनाते हैं (ग्राहक, ₹ प्रति किलो)।'],
      ['राउंड भेजें', 'तौल में राउंड भेजें दबाएँ: रूट, वाहन और ड्राइवर। लौटने पर वापस दबाएँ।'],
      ['हर माल तौलें', 'माल तौलें दबाएँ: स्थल, माल और ग्रेड, कुल और खाली (शुद्ध निकलता है), खरीद में दर, और स्टोर।'],
      ['आगे क्या', 'खरीदा माल उस दर पर ड्राफ़्ट खरीद ऑर्डर बनता है: खरीद विभाग भेजता है और स्टोर सामान्य रूप से माल लेता है। संग्रहित माल संग्रह का ड्राफ़्ट ऑर्डर बनता है, और माल बिना लागत स्टॉक में जाता है।']
    ],
    ifs: [
      ['ग्रेड अनुसार स्टॉक', 'हर ग्रेड किलो में गिनी एक वस्तु है; ग्रेड अनुसार स्टॉक हर एक का रखा माल दिखाता है।'],
      ['स्थल नहीं माना गया', 'खरीद स्थल विक्रेता हो, बिल वाला स्थल सेवा और प्रति किलो दर वाला ग्राहक।'],
      ['कोई बटन नहीं दिख रहा', 'स्थल स्टोर प्रबंधक, बिक्री प्रबंधक और GM बनाते हैं; राउंड और तौल स्टोर।']
    ],
    tips: ['हर दिन एक बार खाली वाहन तौलें और उसे खाली वज़न मानें।'] },
  ml: { t: 'ശേഖരണവും തൂക്കവും', kw: 'മാലിന്യം റീസൈക്ലിംഗ് ആക്രി ശേഖരണം റൂട്ട് റൗണ്ട് വാഹനം വെയ്ബ്രിഡ്ജ് തൂക്ക ടിക്കറ്റ് ആകെ ടെയർ നെറ്റ് കിലോ സാധനം ഗ്രേഡ് pet കാർഡ്ബോർഡ്',
    sum: 'റൂട്ടുകളിലെ ശേഖരണ സ്ഥലങ്ങൾ, വാഹനവുമായി റൗണ്ടുകൾ, സാധനം വാങ്ങുകയോ ശേഖരണത്തിന് ബിൽ ചെയ്യുകയോ ചെയ്യുന്ന തൂക്ക ടിക്കറ്റുകൾ.',
    steps: [
      ['ശേഖരണ സ്ഥലങ്ങൾ ചേർക്കുക', 'ശേഖരണ സ്ഥലങ്ങൾ എന്നതിൽ ശേഖരണ സ്ഥലം ചേർക്കുക അമർത്തുക: പേരും റൂട്ടും, ആര്, നമ്മൾ സാധനം വാങ്ങുന്നോ (വെണ്ടർ) ശേഖരണത്തിന് ബിൽ ചെയ്യുന്നോ (ഉപഭോക്താവ്, കിലോയ്ക്ക് ₹).'],
      ['റൗണ്ട് അയയ്ക്കുക', 'തൂക്കം എന്നതിൽ റൗണ്ട് അയയ്ക്കുക അമർത്തുക: റൂട്ട്, വാഹനം, ഡ്രൈവർ. തിരിച്ചെത്തുമ്പോൾ തിരിച്ചെത്തി അമർത്തുക.'],
      ['ഓരോ ലോഡും തൂക്കുക', 'ലോഡ് തൂക്കുക അമർത്തുക: സ്ഥലം, സാധനവും ഗ്രേഡും, ആകെയും ടെയറും (നെറ്റ് കണക്കാക്കും), വാങ്ങുമ്പോൾ നിരക്ക്, സ്റ്റോർ.'],
      ['പിന്നെ', 'വാങ്ങിയ ലോഡ് ആ നിരക്കിൽ ഡ്രാഫ്റ്റ് പർച്ചേസ് ഓർഡറാകും: പർച്ചേസ് അയയ്ക്കും, സ്റ്റോർ സാധാരണ പോലെ സാധനം സ്വീകരിക്കും. ശേഖരിച്ച ലോഡ് ശേഖരണത്തിനുള്ള ഡ്രാഫ്റ്റ് ഓർഡറാകും, സാധനം ചെലവില്ലാതെ സ്റ്റോക്കിലേക്ക്.']
    ],
    ifs: [
      ['ഗ്രേഡ് തിരിച്ച് സ്റ്റോക്ക്', 'ഓരോ ഗ്രേഡും കിലോയിൽ എണ്ണുന്ന ഒരു ഇനമാണ്; ഗ്രേഡ് തിരിച്ച് സ്റ്റോക്ക് ഓരോന്നിന്റെയും ഉള്ളത് കാണിക്കും.'],
      ['ഒരു സ്ഥലം സ്വീകരിച്ചില്ല', 'വാങ്ങുന്ന സ്ഥലം വെണ്ടറാകണം, ബിൽ ചെയ്യുന്ന സ്ഥലം സേവനവും കിലോ നിരക്കുമുള്ള ഉപഭോക്താവ്.'],
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'സ്ഥലങ്ങൾ സ്റ്റോർ മാനേജറും സെയിൽസ് മാനേജർമാരും GM-ഉം ഉണ്ടാക്കും; റൗണ്ടുകളും തൂക്കവും സ്റ്റോർ.']
    ],
    tips: ['ദിവസവും ഒരിക്കൽ ഒഴിഞ്ഞ വാഹനം തൂക്കി ടെയറായി ഉപയോഗിക്കുക.'] }
}];
