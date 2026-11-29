// Drop 21.1 Help topic: rentals.
module.exports = [{
  id: 'rentals', g: 'sales', tiles: ['rentals'], icon: 'handshake', pages: ['rentals', 'rentalForm', 'rentalView'], by: ['ops.rental.create', 'ops.rental.handover'], rel: ['order', 'bill', 'stock'],
  en: { t: 'Rentals', kw: 'rent rental hire lease equipment scaffolding deposit return damage day week month',
    sum: 'Goods you rent out: a rate a day, a week or a month, handed over to the customer, billed for the days so far, taken back with any damage.',
    steps: [
      ['Set up an item for rent', 'Under Items for rent, pick the goods, the service the rent is billed as (with its SAC and GST), the rates and the deposit for each.'],
      ['Make a rental', 'Tap New rental: the customer, the day it starts and is expected back, the store, and the items with how many and whether by the day, week or month.'],
      ['Hand it over', 'The store taps Hand it over: the goods leave the store for the customer\'s site, and stay in your stock there.'],
      ['Bill', 'Tap Bill up to today: a draft order for the rent since the last bill. A week or month begun counts whole. Confirm and bill it as usual.'],
      ['Take it back', 'When goods come back, enter how many and any damage with what was damaged, and tap Take it back: the days up to then and the damage are billed, and the goods go back to the store.']
    ],
    ifs: [
      ['A button is missing', 'Hand it over and Take it back show to the store; New rental, Bill up to today and changing the rental to sales; Set up an item for rent to the sales manager.', ['*right']],
      ['The deposit', 'The deposit is noted on the rental. Take it under Collect as an advance from the customer, and give it back as a refund.']
    ],
    tips: ['Not back yet in red means the expected day has passed.'] },
  hi: { t: 'किराया', kw: 'किराया उपकरण जमा वापसी नुकसान दिन सप्ताह महीना',
    sum: 'किराये पर दी जाने वाली वस्तुएँ: प्रतिदिन, प्रति सप्ताह या प्रति माह दर, ग्राहक को सौंपना, अब तक के दिनों का बिल, नुकसान सहित वापसी।',
    steps: [
      ['किराये के लिए वस्तु जोड़ें', 'किराये की वस्तुएँ में वस्तु, किराया किस सेवा के रूप में बिल हो (उसका SAC और GST), दरें और हर एक की जमा चुनें।'],
      ['किराया बनाएँ', 'नया किराया दबाएँ: ग्राहक, शुरू होने और वापसी का दिन, स्टोर, और वस्तुएँ — कितनी और दिन, सप्ताह या महीने के हिसाब से।'],
      ['सौंपें', 'स्टोर सौंपें दबाता है: वस्तुएँ स्टोर से ग्राहक की जगह जाती हैं, और वहाँ आपके स्टॉक में रहती हैं।'],
      ['बिल', 'आज तक का बिल दबाएँ: पिछले बिल से अब तक के किराये का ड्राफ़्ट ऑर्डर। शुरू हुआ सप्ताह या महीना पूरा गिना जाता है। सामान्य रूप से पक्का करके बिल करें।'],
      ['वापस लें', 'वस्तुएँ लौटने पर कितनी और कोई नुकसान, क्या ख़राब हुआ के साथ, लिखें और वापस लें दबाएँ: तब तक के दिन और नुकसान का बिल बनता है, और वस्तुएँ स्टोर में लौटती हैं।']
    ],
    ifs: [
      ['कोई बटन नहीं दिख रहा', 'सौंपें और वापस लें स्टोर को दिखते हैं; नया किराया, आज तक का बिल और किराया बदलना बिक्री को; किराये के लिए वस्तु जोड़ें बिक्री प्रबंधक को।'],
      ['जमा', 'जमा किराये पर लिखी जाती है। इसे वसूली में ग्राहक से अग्रिम के रूप में लें, और वापसी के रूप में लौटाएँ।']
    ],
    tips: ['लाल में अभी वापस नहीं का अर्थ है कि वापसी का दिन निकल गया।'] },
  ml: { t: 'വാടക', kw: 'വാടക ഉപകരണം നിക്ഷേപം തിരിച്ചുവരവ് കേടുപാട് ദിവസം ആഴ്ച മാസം',
    sum: 'നിങ്ങൾ വാടകയ്ക്ക് നൽകുന്ന സാധനങ്ങൾ: ദിവസം, ആഴ്ച അല്ലെങ്കിൽ മാസ നിരക്ക്, ഉപഭോക്താവിന് കൈമാറൽ, ഇതുവരെയുള്ള ദിവസങ്ങളുടെ ബിൽ, കേടുപാടോടെ തിരിച്ചെടുക്കൽ.',
    steps: [
      ['വാടകയ്ക്ക് ഒരു ഇനം സജ്ജമാക്കുക', 'വാടകയ്ക്കുള്ള ഇനങ്ങൾ എന്നതിൽ സാധനം, വാടക ബിൽ ചെയ്യുന്ന സേവനം (അതിന്റെ SAC, GST), നിരക്കുകൾ, ഓരോന്നിന്റെയും നിക്ഷേപം എന്നിവ തിരഞ്ഞെടുക്കുക.'],
      ['ഒരു വാടക ഉണ്ടാക്കുക', 'പുതിയ വാടക അമർത്തുക: ഉപഭോക്താവ്, തുടങ്ങുന്നതും തിരിച്ചെത്തേണ്ടതുമായ ദിവസം, സ്റ്റോർ, ഇനങ്ങൾ — എത്രയെണ്ണം, ദിവസം, ആഴ്ച അല്ലെങ്കിൽ മാസം കണക്കിൽ.'],
      ['കൈമാറുക', 'സ്റ്റോർ കൈമാറുക അമർത്തുന്നു: സാധനങ്ങൾ സ്റ്റോറിൽ നിന്ന് ഉപഭോക്താവിന്റെ സ്ഥലത്തേക്ക് പോകും, അവിടെ നിങ്ങളുടെ സ്റ്റോക്കിൽ തുടരും.'],
      ['ബിൽ', 'ഇന്നുവരെ ബിൽ ചെയ്യുക അമർത്തുക: കഴിഞ്ഞ ബില്ലിന് ശേഷമുള്ള വാടകയ്ക്ക് ഒരു ഡ്രാഫ്റ്റ് ഓർഡർ. തുടങ്ങിയ ആഴ്ചയോ മാസമോ മുഴുവനായി കണക്കാക്കും. സാധാരണ പോലെ ഉറപ്പിച്ച് ബിൽ ചെയ്യുക.'],
      ['തിരിച്ചെടുക്കുക', 'സാധനങ്ങൾ തിരിച്ചുവരുമ്പോൾ എത്രയെണ്ണം, കേടുപാട്, എന്താണ് കേടായത് എന്നിവ നൽകി തിരിച്ചെടുക്കുക അമർത്തുക: അതുവരെയുള്ള ദിവസങ്ങളും കേടുപാടും ബിൽ ചെയ്യും, സാധനങ്ങൾ സ്റ്റോറിലേക്ക് തിരിച്ചുപോകും.']
    ],
    ifs: [
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'കൈമാറുക, തിരിച്ചെടുക്കുക എന്നിവ സ്റ്റോറിന്; പുതിയ വാടക, ഇന്നുവരെ ബിൽ ചെയ്യുക, വാടക മാറ്റൽ എന്നിവ സെയിൽസിന്; വാടകയ്ക്ക് ഒരു ഇനം സജ്ജമാക്കുക സെയിൽസ് മാനേജർക്ക്.'],
      ['നിക്ഷേപം', 'നിക്ഷേപം വാടകയിൽ രേഖപ്പെടുത്തും. അത് കളക്റ്റിൽ ഉപഭോക്താവിൽ നിന്നുള്ള മുൻകൂറായി വാങ്ങി, റീഫണ്ടായി തിരിച്ചുനൽകുക.']
    ],
    tips: ['ചുവപ്പിൽ ഇതുവരെ തിരിച്ചെത്തിയില്ല എന്നാൽ തിരിച്ചെത്തേണ്ട ദിവസം കഴിഞ്ഞു.'] }
}];
