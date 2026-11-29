// Drop 21.3 Help topic: fleet and trips.
module.exports = [{
  id: 'fleet', g: 'stores', tiles: ['fleet'], icon: 'local_shipping', pages: ['fleet', 'tripView'], by: ['ops.trip.create', 'ops.trip.bill'], rel: ['order', 'vouchers', 'deliver'],
  en: { t: 'Fleet and trips', kw: 'vehicle lorry truck tempo trip driver fuel diesel toll odometer mileage freight transport insurance permit fitness pollution road tax',
    sum: 'Your vehicles and their papers, each trip with its driver and odometer, what was paid on the way, and the freight billed to the customer.',
    steps: [
      ['Add the vehicles', 'Under Vehicles, tap Add a vehicle: the registration number, our own or hired (and its owner), and the day each paper runs out: insurance, permit, fitness, pollution certificate and road tax.'],
      ['Start a trip', 'Under Trips, tap Start a trip: the vehicle, the driver, from and to, the day and the odometer. For a customer\'s goods add the customer, the freight and the service it is billed as.'],
      ['Record what was paid', 'On the trip, tap Add what was paid: fuel with its litres, toll, driver allowance, loading or a repair, and where it was paid from. Each makes a draft payment voucher for Accounts to post.'],
      ['Finish and bill', 'Tap Trip done with the day and the odometer at the end. Then Bill the freight makes a draft order to the customer, to confirm and bill as usual.']
    ],
    ifs: [
      ['A paper is about to run out', 'Vehicles shows it in amber (red once past), and the people who keep the vehicles are told once, the number of days ahead set in Settings › stock.'],
      ['The odometer is refused', 'A trip starts at or above the reading the vehicle ended its last trip on, and ends above where it started. A hired vehicle may leave it blank.'],
      ['Start a trip is missing, or a vehicle is not in the list', 'Add an active vehicle first; a vehicle already on a trip is left out until that trip is done.', ['fleet:flt.new_trip']],
      ['Bill the freight is missing', 'It shows once the trip is done and has freight and a customer, to sales managers, the GM and the store manager. A billed trip shows its order.', ['tripView:flt.bill', '*right']],
      ['Cancel the trip is missing', 'Only a trip under way with nothing paid can be cancelled; once money is paid, finish it.', ['tripView:flt.cancel', 'tripView:flt.end', 'tripView:flt.edit', 'tripView:flt.add_expense']]
    ],
    tips: ['km a litre is worked out from finished trips and the fuel put in on them.'] },
  hi: { t: 'वाहन और ट्रिप', kw: 'वाहन लॉरी ट्रक टेम्पो ट्रिप ड्राइवर ईंधन डीज़ल टोल ओडोमीटर माइलेज भाड़ा परिवहन बीमा परमिट फ़िटनेस प्रदूषण रोड टैक्स',
    sum: 'आपके वाहन और उनके कागज़, हर ट्रिप उसके ड्राइवर और ओडोमीटर के साथ, रास्ते का खर्च, और ग्राहक को बिल किया गया भाड़ा।',
    steps: [
      ['वाहन जोड़ें', 'वाहन में वाहन जोड़ें दबाएँ: रजिस्ट्रेशन नंबर, अपना या किराये का (और उसका मालिक), और हर कागज़ के खत्म होने का दिन: बीमा, परमिट, फ़िटनेस, प्रदूषण प्रमाणपत्र और रोड टैक्स।'],
      ['ट्रिप शुरू करें', 'ट्रिप में ट्रिप शुरू करें दबाएँ: वाहन, ड्राइवर, कहाँ से कहाँ, दिन और ओडोमीटर। ग्राहक के माल के लिए ग्राहक, भाड़ा और बिल की सेवा जोड़ें।'],
      ['खर्च दर्ज करें', 'ट्रिप पर खर्च जोड़ें दबाएँ: ईंधन लीटर के साथ, टोल, ड्राइवर भत्ता, लदाई या मरम्मत, और कहाँ से भुगतान। हर खर्च से लेखा के लिए ड्राफ़्ट भुगतान वाउचर बनता है।'],
      ['पूरी करें और बिल करें', 'ट्रिप पूरी दबाएँ, दिन और अंत का ओडोमीटर डालें। फिर भाड़े का बिल बनाएँ ग्राहक का ड्राफ़्ट ऑर्डर बनाता है, सामान्य रूप से पक्का करके बिल करें।']
    ],
    ifs: [
      ['कोई कागज़ खत्म होने वाला है', 'वाहन में यह पीले रंग में (बीत जाने पर लाल) दिखता है, और वाहन संभालने वालों को एक बार बताया जाता है, सेटिंग्स › स्टॉक में तय दिन पहले।'],
      ['ओडोमीटर नहीं माना गया', 'ट्रिप पिछली ट्रिप के अंत की रीडिंग या उससे ऊपर शुरू होती है, और शुरुआत से ऊपर खत्म होती है। किराये के वाहन में खाली छोड़ सकते हैं।'],
      ['ट्रिप शुरू करें नहीं दिख रहा, या वाहन सूची में नहीं', 'पहले एक चालू वाहन जोड़ें; ट्रिप पर गया वाहन उस ट्रिप के पूरे होने तक सूची में नहीं आता।'],
      ['भाड़े का बिल बनाएँ नहीं दिख रहा', 'यह ट्रिप पूरी होने और भाड़ा व ग्राहक होने पर बिक्री प्रबंधकों, GM और स्टोर प्रबंधक को दिखता है। बिल हुई ट्रिप उसका ऑर्डर दिखाती है।'],
      ['ट्रिप रद्द करें नहीं दिख रहा', 'सिर्फ़ चालू ट्रिप जिस पर कोई खर्च न हुआ हो, रद्द हो सकती है; खर्च हो गया हो तो उसे पूरा करें।']
    ],
    tips: ['किमी प्रति लीटर पूरी हुई ट्रिप और उनमें डाले ईंधन से निकलता है।'] },
  ml: { t: 'വാഹനങ്ങളും ട്രിപ്പുകളും', kw: 'വാഹനം ലോറി ട്രക്ക് ടെമ്പോ ട്രിപ്പ് ഡ്രൈവർ ഇന്ധനം ഡീസൽ ടോൾ ഓഡോമീറ്റർ മൈലേജ് കൂലി ഗതാഗതം ഇൻഷുറൻസ് പെർമിറ്റ് ഫിറ്റ്നസ് മലിനീകരണം റോഡ് ടാക്സ്',
    sum: 'നിങ്ങളുടെ വാഹനങ്ങളും അവയുടെ രേഖകളും, ഡ്രൈവറും ഓഡോമീറ്ററും ചേർന്ന ഓരോ ട്രിപ്പും, വഴിയിലെ ചെലവും, ഉപഭോക്താവിന് ബിൽ ചെയ്യുന്ന കൂലിയും.',
    steps: [
      ['വാഹനങ്ങൾ ചേർക്കുക', 'വാഹനങ്ങൾ എന്നതിൽ വാഹനം ചേർക്കുക അമർത്തുക: രജിസ്ട്രേഷൻ നമ്പർ, സ്വന്തമോ വാടകയോ (ഉടമയും), ഓരോ രേഖയും തീരുന്ന ദിവസം: ഇൻഷുറൻസ്, പെർമിറ്റ്, ഫിറ്റ്നസ്, മലിനീകരണ സർട്ടിഫിക്കറ്റ്, റോഡ് ടാക്സ്.'],
      ['ട്രിപ്പ് തുടങ്ങുക', 'ട്രിപ്പുകൾ എന്നതിൽ ട്രിപ്പ് തുടങ്ങുക അമർത്തുക: വാഹനം, ഡ്രൈവർ, എവിടെ നിന്ന് എവിടേക്ക്, ദിവസം, ഓഡോമീറ്റർ. ഉപഭോക്താവിന്റെ സാധനത്തിന് ഉപഭോക്താവ്, കൂലി, ബിൽ ചെയ്യുന്ന സേവനം എന്നിവ ചേർക്കുക.'],
      ['ചെലവ് രേഖപ്പെടുത്തുക', 'ട്രിപ്പിൽ ചെലവ് ചേർക്കുക അമർത്തുക: ലിറ്ററോടെ ഇന്ധനം, ടോൾ, ഡ്രൈവർ ബത്ത, കയറ്റിറക്ക്, റിപ്പയർ, എവിടെ നിന്ന് നൽകി. ഓരോന്നും അക്കൗണ്ട്സിന് ഒരു ഡ്രാഫ്റ്റ് പേയ്മെന്റ് വൗച്ചർ ഉണ്ടാക്കും.'],
      ['തീർത്ത് ബിൽ ചെയ്യുക', 'ദിവസവും അവസാനത്തെ ഓഡോമീറ്ററുമായി ട്രിപ്പ് കഴിഞ്ഞു അമർത്തുക. പിന്നെ കൂലി ബിൽ ചെയ്യുക ഉപഭോക്താവിന് ഒരു ഡ്രാഫ്റ്റ് ഓർഡർ ഉണ്ടാക്കും; സാധാരണ പോലെ ഉറപ്പിച്ച് ബിൽ ചെയ്യുക.']
    ],
    ifs: [
      ['ഒരു രേഖ തീരാറായി', 'വാഹനങ്ങളിൽ ഇത് മഞ്ഞ നിറത്തിൽ (കഴിഞ്ഞാൽ ചുവപ്പ്) കാണിക്കും, വാഹനങ്ങൾ നോക്കുന്നവരെ ഒരിക്കൽ അറിയിക്കും, സെറ്റിംഗ്സ് › സ്റ്റോക്കിൽ വെച്ച ദിവസം മുമ്പ്.'],
      ['ഓഡോമീറ്റർ സ്വീകരിച്ചില്ല', 'ട്രിപ്പ് കഴിഞ്ഞ ട്രിപ്പ് അവസാനിച്ച റീഡിങ്ങിലോ അതിന് മുകളിലോ തുടങ്ങണം, തുടക്കത്തിന് മുകളിൽ അവസാനിക്കണം. വാടക വാഹനത്തിന് ഒഴിച്ചിടാം.'],
      ['ട്രിപ്പ് തുടങ്ങുക കാണുന്നില്ല, അല്ലെങ്കിൽ വാഹനം പട്ടികയിലില്ല', 'ആദ്യം ഒരു സജീവ വാഹനം ചേർക്കുക; ട്രിപ്പിലുള്ള വാഹനം ആ ട്രിപ്പ് കഴിയും വരെ പട്ടികയിൽ വരില്ല.'],
      ['കൂലി ബിൽ ചെയ്യുക കാണുന്നില്ല', 'ട്രിപ്പ് കഴിഞ്ഞ്, കൂലിയും ഉപഭോക്താവും ഉള്ളപ്പോൾ സെയിൽസ് മാനേജർമാർക്കും GM-നും സ്റ്റോർ മാനേജർക്കും കാണും. ബിൽ ചെയ്ത ട്രിപ്പ് അതിന്റെ ഓർഡർ കാണിക്കും.'],
      ['ട്രിപ്പ് റദ്ദാക്കുക കാണുന്നില്ല', 'ഒന്നും ചെലവാകാത്ത, നടക്കുന്ന ട്രിപ്പ് മാത്രമേ റദ്ദാക്കാനാകൂ; പണം നൽകിയാൽ അത് പൂർത്തിയാക്കുക.']
    ],
    tips: ['ലിറ്ററിന് കി.മീ. പൂർത്തിയായ ട്രിപ്പുകളിൽ നിന്നും അവയിൽ നിറച്ച ഇന്ധനത്തിൽ നിന്നും കണക്കാക്കും.'] }
}];
