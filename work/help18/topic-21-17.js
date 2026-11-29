// Drop 21.17 Help topic: properties and rent.
module.exports = [{
  id: 'properties', g: 'sales', tiles: ['properties'], icon: 'apartment', pages: ['properties'], by: ['ops.lease.create', 'ops.listing.create'], rel: ['order', 'collect'],
  en: { t: 'Properties and rent', kw: 'property real estate flat house shop office land lease rent tenant deposit increase listing sale brokerage maintenance repair',
    sum: 'Properties, ours or an owner\'s; leases billed each month; listings and the brokerage on a deal; repairs.',
    steps: [
      ['Add the properties', 'Under Properties, tap Add a property: its name, kind, area and the owner when it is not ours.'],
      ['Let a property', 'Under Leases, tap Let a property: the tenant, from and until, the rent a month, the yearly increase, the deposit, the day it is billed and the service it is billed as.'],
      ['Rent each month', 'Each night the rent due by that day is made into a draft order, each month once; Bill the rent due does it at once. The rent rises by the increase at each full year from the start.'],
      ['Listings and deals', 'Under Listings, tap List a property for sale or rent; when it is taken, tap Deal done with who took it, the value and our brokerage, which is billed as a draft order.'],
      ['Repairs', 'Tap the spanner on a property to note something to repair; tap Done with what it cost.']
    ],
    ifs: [
      ['The first month', 'It is billed from the day the lease starts, then every month on its day.'],
      ['A property is let already', 'One active lease a property: end the old lease first.'],
      ['A button is missing', 'Properties and leases are kept by sales managers and the GM; listings and repairs by sales too; rent is billed by them and Accounts.', ['*right', 'properties:prp.new_lease', 'properties:prp.bill', 'properties:prp.deal', 'properties:prp.new_listing', 'properties:prp.fixed']]
    ],
    tips: ['Take the deposit under Collect as an advance from the tenant.'] },
  hi: { t: 'संपत्ति और किराया', kw: 'संपत्ति रियल एस्टेट फ़्लैट मकान दुकान दफ़्तर ज़मीन लीज़ किराया किरायेदार जमा बढ़ोतरी सूची बिक्री दलाली मरम्मत',
    sum: 'संपत्तियाँ, हमारी या किसी मालिक की; हर महीने बिल होने वाली लीज़; सूची और सौदे पर दलाली; मरम्मत।',
    steps: [
      ['संपत्तियाँ जोड़ें', 'संपत्तियाँ में संपत्ति जोड़ें दबाएँ: नाम, प्रकार, क्षेत्रफल और मालिक, अगर हमारी नहीं।'],
      ['किराये पर दें', 'लीज़ में संपत्ति किराये पर दें दबाएँ: किरायेदार, कब से कब तक, मासिक किराया, सालाना बढ़ोतरी, जमा, बिल की तारीख और बिल की सेवा।'],
      ['हर महीने किराया', 'हर रात उस दिन तक बकाया किराया ड्राफ़्ट ऑर्डर बनता है, हर महीना एक बार; बकाया किराये का बिल तुरंत करता है। शुरुआत से हर पूरे साल पर किराया बढ़ोतरी से बढ़ता है।'],
      ['सूची और सौदे', 'सूची में बिक्री या किराये के लिए संपत्ति सूचीबद्ध करें दबाएँ; लिए जाने पर किसने लिया, राशि और हमारी दलाली के साथ सौदा हुआ दबाएँ, दलाली ड्राफ़्ट ऑर्डर बनती है।'],
      ['मरम्मत', 'संपत्ति पर स्पैनर दबाकर मरम्मत दर्ज करें; खर्च के साथ हो गया दबाएँ।']
    ],
    ifs: [
      ['पहला महीना', 'लीज़ शुरू होने के दिन से बिल होता है, फिर हर महीने अपनी तारीख पर।'],
      ['संपत्ति पहले से किराये पर है', 'एक संपत्ति की एक चालू लीज़: पहले पुरानी लीज़ खत्म करें।'],
      ['कोई बटन नहीं दिख रहा', 'संपत्तियाँ और लीज़ बिक्री प्रबंधक और GM रखते हैं; सूची और मरम्मत बिक्री टीम भी; किराये का बिल वे और लेखा विभाग।']
    ],
    tips: ['जमा राशि वसूली में किरायेदार से अग्रिम के रूप में लें।'] },
  ml: { t: 'വസ്തുക്കളും വാടകയും', kw: 'വസ്തു റിയൽ എസ്റ്റേറ്റ് ഫ്ലാറ്റ് വീട് കട ഓഫീസ് ഭൂമി ലീസ് വാടക വാടകക്കാരൻ ഡെപ്പോസിറ്റ് വർധന ലിസ്റ്റിംഗ് വിൽപ്പന ബ്രോക്കറേജ് റിപ്പയർ',
    sum: 'വസ്തുക്കൾ, നമ്മുടേതോ ഒരു ഉടമയുടേതോ; ഓരോ മാസവും ബിൽ ചെയ്യുന്ന ലീസുകൾ; ലിസ്റ്റിംഗുകളും ഇടപാടിലെ ബ്രോക്കറേജും; റിപ്പയറുകൾ.',
    steps: [
      ['വസ്തുക്കൾ ചേർക്കുക', 'വസ്തുക്കൾ എന്നതിൽ വസ്തു ചേർക്കുക അമർത്തുക: പേര്, തരം, വിസ്തീർണം, നമ്മുടേതല്ലെങ്കിൽ ഉടമ.'],
      ['വാടകയ്ക്ക് നൽകുക', 'ലീസുകൾ എന്നതിൽ വസ്തു വാടകയ്ക്ക് നൽകുക അമർത്തുക: വാടകക്കാരൻ, എന്ന് മുതൽ എന്ന് വരെ, മാസ വാടക, വാർഷിക വർധന, ഡെപ്പോസിറ്റ്, ബിൽ ചെയ്യുന്ന ദിവസം, ബിൽ ചെയ്യുന്ന സേവനം.'],
      ['ഓരോ മാസവും വാടക', 'ഓരോ രാത്രിയും ആ ദിവസം വരെയുള്ള വാടക ഡ്രാഫ്റ്റ് ഓർഡറാകും, ഓരോ മാസവും ഒരിക്കൽ; കുടിശ്ശിക വാടക ബിൽ ചെയ്യുക ഉടൻ ചെയ്യും. തുടക്കം മുതൽ ഓരോ മുഴുവൻ വർഷവും വാടക വർധന പ്രകാരം കൂടും.'],
      ['ലിസ്റ്റിംഗും ഇടപാടും', 'ലിസ്റ്റിംഗുകൾ എന്നതിൽ വിൽപ്പനയ്ക്കോ വാടകയ്ക്കോ വസ്തു ലിസ്റ്റ് ചെയ്യുക അമർത്തുക; എടുത്താൽ ആര് എടുത്തു, തുക, നമ്മുടെ ബ്രോക്കറേജ് എന്നിവയോടെ ഇടപാട് കഴിഞ്ഞു അമർത്തുക, ബ്രോക്കറേജ് ഡ്രാഫ്റ്റ് ഓർഡറാകും.'],
      ['റിപ്പയറുകൾ', 'വസ്തുവിലെ സ്പാനർ അമർത്തി റിപ്പയർ രേഖപ്പെടുത്തുക; ചെലവോടെ കഴിഞ്ഞു അമർത്തുക.']
    ],
    ifs: [
      ['ആദ്യ മാസം', 'ലീസ് തുടങ്ങുന്ന ദിവസം മുതൽ ബിൽ ചെയ്യും, പിന്നെ ഓരോ മാസവും അതിന്റെ ദിവസം.'],
      ['വസ്തു ഇതിനകം വാടകയ്ക്കാണ്', 'ഒരു വസ്തുവിന് ഒരു സജീവ ലീസ്: ആദ്യം പഴയ ലീസ് അവസാനിപ്പിക്കുക.'],
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'വസ്തുക്കളും ലീസുകളും സെയിൽസ് മാനേജർമാരും GM-ഉം സൂക്ഷിക്കും; ലിസ്റ്റിംഗും റിപ്പയറും സെയിൽസും; വാടക ബിൽ ചെയ്യുന്നത് അവരും അക്കൗണ്ട്സും.']
    ],
    tips: ['ഡെപ്പോസിറ്റ് പിരിവിൽ വാടകക്കാരനിൽ നിന്ന് അഡ്വാൻസായി എടുക്കുക.'] }
}];
