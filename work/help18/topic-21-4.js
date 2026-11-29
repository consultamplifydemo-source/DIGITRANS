// Drop 21.4 Help topic: client stock.
module.exports = [{
  id: 'client_stock', g: 'stores', tiles: ['client_stock'], icon: 'warehouse', pages: ['clientStock'], by: ['ops.warehouse_move.create', 'ops.warehouse_bill.create'], rel: ['stock', 'order'],
  en: { t: 'Client stock', kw: 'warehousing storage godown client goods third party pallet carton handling rent space inward outward',
    sum: 'Goods clients store with us: kept apart from our own stock, moved in and out on their instructions, and billed each month for the days held and the handling.',
    steps: [
      ['Add the client\'s goods', 'Under Goods and rates, tap Add a client\'s goods: the client, what it is, what it is counted in, the storage rate a unit a day, the handling rates in and out, and the service it is billed as.'],
      ['Goods in and out', 'Under In and out, tap Goods in or Goods out: the goods, the quantity, the day and the place in our warehouse. Goods out need the client\'s instruction number and never more than is held there.'],
      ['See what is held', 'Held now shows every client\'s goods by place.'],
      ['Bill the month', 'Under Monthly bill, pick the client and the month: storage is each day\'s closing quantity × the rate, plus the handling. Once the month is over, tap Make the order for this month.']
    ],
    ifs: [
      ['Is it in our stock or books?', 'No. Client goods have no value in our books and never show in our stock, stock counts or reports.'],
      ['A movement was entered by mistake', 'Cancel it from In and out with a reason, while its month is not billed and the goods are still there.', ['clientStock:cs.cancel']],
      ['Monthly bill or a button is missing', 'Billing shows to sales managers, the GM and the Accounts Manager; goods in and out to the store; the bill is made once a client and month, after the month ends.', ['*right', 'clientStock:cs.make_bill', 'clientStock:cs.goods_in']]
    ],
    tips: ['Use the place for the bay or rack, so Held now tells the store where to pick.'] },
  hi: { t: 'क्लाइंट का माल', kw: 'वेयरहाउसिंग भंडारण गोदाम क्लाइंट माल पैलेट कार्टन हैंडलिंग किराया आवक जावक',
    sum: 'क्लाइंट का हमारे पास रखा माल: अपने स्टॉक से अलग, उनके निर्देश पर आना-जाना, और हर महीने रखे दिनों और हैंडलिंग का बिल।',
    steps: [
      ['क्लाइंट का माल जोड़ें', 'माल और दरें में क्लाइंट का माल जोड़ें दबाएँ: क्लाइंट, क्या है, किसमें गिनते हैं, प्रति इकाई प्रति दिन भंडारण दर, आवक-जावक हैंडलिंग दर, और बिल की सेवा।'],
      ['माल आया और गया', 'आना-जाना में माल आया या माल गया दबाएँ: माल, मात्रा, दिन और गोदाम में जगह। माल जाने पर क्लाइंट का निर्देश नंबर चाहिए और वहाँ रखे से ज़्यादा नहीं जा सकता।'],
      ['क्या रखा है देखें', 'अभी रखा हर क्लाइंट का माल जगह के अनुसार दिखाता है।'],
      ['महीने का बिल', 'मासिक बिल में क्लाइंट और महीना चुनें: भंडारण = हर दिन के अंत की मात्रा × दर, और हैंडलिंग। महीना खत्म होने पर इस महीने का ऑर्डर बनाएँ दबाएँ।']
    ],
    ifs: [
      ['क्या यह हमारे स्टॉक या खातों में है?', 'नहीं। क्लाइंट के माल का हमारे खातों में कोई मूल्य नहीं और यह हमारे स्टॉक, गिनती या रिपोर्ट में नहीं आता।'],
      ['आवाजाही गलती से दर्ज हुई', 'आना-जाना से कारण के साथ रद्द करें, जब तक उसका महीना बिल न हुआ हो और माल वहीं हो।'],
      ['मासिक बिल या कोई बटन नहीं दिख रहा', 'बिल बिक्री प्रबंधकों, GM और लेखा प्रबंधक को दिखता है; माल आना-जाना स्टोर को; बिल हर क्लाइंट और महीने का एक बार, महीना खत्म होने के बाद बनता है।']
    ],
    tips: ['जगह में बे या रैक लिखें, ताकि अभी रखा से स्टोर को पता चले कहाँ से निकालें।'] },
  ml: { t: 'ക്ലയന്റിന്റെ സ്റ്റോക്ക്', kw: 'വെയർഹൗസിംഗ് സംഭരണം ഗോഡൗൺ ക്ലയന്റ് സാധനം പാലറ്റ് കാർട്ടൺ ഹാൻഡ്‌ലിംഗ് വാടക വരവ് പോക്ക്',
    sum: 'ക്ലയന്റുകൾ നമ്മുടെ അടുത്ത് സൂക്ഷിക്കുന്ന സാധനങ്ങൾ: സ്വന്തം സ്റ്റോക്കിൽ നിന്ന് വേറെ, അവരുടെ നിർദ്ദേശപ്രകാരം വരവും പോക്കും, സൂക്ഷിച്ച ദിവസങ്ങൾക്കും ഹാൻഡ്‌ലിംഗിനും മാസ ബിൽ.',
    steps: [
      ['ക്ലയന്റിന്റെ സാധനം ചേർക്കുക', 'സാധനങ്ങളും നിരക്കും എന്നതിൽ ക്ലയന്റിന്റെ സാധനം ചേർക്കുക അമർത്തുക: ക്ലയന്റ്, എന്ത്, എന്തിൽ എണ്ണുന്നു, ഒരു യൂണിറ്റിന് ഒരു ദിവസത്തെ സംഭരണ നിരക്ക്, വരവ്-പോക്ക് ഹാൻഡ്‌ലിംഗ് നിരക്ക്, ബിൽ ചെയ്യുന്ന സേവനം.'],
      ['സാധനം വരവും പോക്കും', 'വരവും പോക്കും എന്നതിൽ സാധനം വന്നു അല്ലെങ്കിൽ സാധനം പോയി അമർത്തുക: സാധനം, അളവ്, ദിവസം, ഗോഡൗണിലെ സ്ഥലം. പോക്കിന് ക്ലയന്റിന്റെ നിർദ്ദേശ നമ്പർ വേണം, അവിടെയുള്ളതിൽ കൂടുതൽ പോകില്ല.'],
      ['ഉള്ളത് കാണുക', 'ഇപ്പോൾ ഉള്ളത് ഓരോ ക്ലയന്റിന്റെയും സാധനം സ്ഥലം തിരിച്ച് കാണിക്കും.'],
      ['മാസം ബിൽ ചെയ്യുക', 'മാസ ബിൽ എന്നതിൽ ക്ലയന്റും മാസവും തിരഞ്ഞെടുക്കുക: സംഭരണം = ഓരോ ദിവസത്തെയും അവസാന അളവ് × നിരക്ക്, കൂടെ ഹാൻഡ്‌ലിംഗ്. മാസം കഴിഞ്ഞാൽ ഈ മാസത്തെ ഓർഡർ ഉണ്ടാക്കുക അമർത്തുക.']
    ],
    ifs: [
      ['ഇത് നമ്മുടെ സ്റ്റോക്കിലോ കണക്കിലോ ഉണ്ടോ?', 'ഇല്ല. ക്ലയന്റ് സാധനങ്ങൾക്ക് നമ്മുടെ കണക്കിൽ മൂല്യമില്ല, നമ്മുടെ സ്റ്റോക്കിലോ എണ്ണലിലോ റിപ്പോർട്ടിലോ വരില്ല.'],
      ['ഒരു നീക്കം തെറ്റി രേഖപ്പെടുത്തി', 'അതിന്റെ മാസം ബിൽ ചെയ്യാത്തിടത്തോളവും സാധനം അവിടെയുള്ളിടത്തോളവും, വരവും പോക്കും എന്നതിൽ നിന്ന് കാരണം പറഞ്ഞ് റദ്ദാക്കുക.'],
      ['മാസ ബില്ലോ ഒരു ബട്ടണോ കാണുന്നില്ല', 'ബിൽ സെയിൽസ് മാനേജർമാർക്കും GM-നും അക്കൗണ്ട്സ് മാനേജർക്കും; വരവും പോക്കും സ്റ്റോറിന്; ബിൽ ഒരു ക്ലയന്റിനും മാസത്തിനും ഒരിക്കൽ, മാസം കഴിഞ്ഞ്.']
    ],
    tips: ['സ്ഥലത്തിൽ ബേയോ റാക്കോ എഴുതുക, എവിടെ നിന്ന് എടുക്കണമെന്ന് ഇപ്പോൾ ഉള്ളത് സ്റ്റോറിനോട് പറയും.'] }
}];
