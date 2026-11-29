// Drop 21.11 Help topic: members and points.
module.exports = [{
  id: 'members', g: 'sales', tiles: ['members'], icon: 'loyalty', pages: ['members', 'memberView'], by: ['ops.member.create', 'ops.points_ledger.create'], rel: ['order', 'pos'],
  en: { t: 'Members and points', kw: 'membership loyalty points reward card member discount plan gold silver redeem earn lapse club',
    sum: 'Membership plans with a fee, a discount and points; points earned on bills and used as a discount on a later order.',
    steps: [
      ['Set up a plan', 'Under Plans, tap Add a plan: the fee (0 if free), how many days it lasts, the discount on orders, points for each ₹100 billed, what a point is worth and how long points last.'],
      ['Make a member', 'Tap Make a member: the customer, the plan and the start. A fee is billed as a draft order.'],
      ['Earn points', 'Every bill issued to the member while the membership lasts earns points, once. They come in each night, or at once with Bring points up to date.'],
      ['Use them', 'On the member, tap Use on an order, pick a draft order and the points: each line loses the plan\'s discount and the points\' value. Then confirm and bill the order as usual.']
    ],
    ifs: [
      ['Points lapsed', 'Points last the plan\'s days from the bill they were earned on; the oldest are used first, and what is left of an earning lapses when its days run out.'],
      ['Use on an order is missing', 'It shows while the membership is active and the member has a draft order (prices before tax) that has not used points yet.', ['memberView:loy.apply', 'memberView:loy.sync', '*right']],
      ['The order asks for approval', 'The member discount counts like any discount: above your limit the order goes for approval when confirmed.'],
      ['Make a member is missing', 'It shows to sales and the counter once there is an active plan.', ['members:loy.join']]
    ],
    tips: ['A membership past its last day ends by itself; make them a member again to start a new year.'] },
  hi: { t: 'सदस्य और पॉइंट', kw: 'सदस्यता लॉयल्टी पॉइंट इनाम कार्ड सदस्य छूट प्लान गोल्ड सिल्वर इस्तेमाल कमाना खत्म क्लब',
    sum: 'फ़ीस, छूट और पॉइंट वाले सदस्यता प्लान; बिलों पर मिले पॉइंट बाद के ऑर्डर पर छूट के रूप में।',
    steps: [
      ['प्लान बनाएँ', 'प्लान में प्लान जोड़ें दबाएँ: फ़ीस (मुफ़्त हो तो 0), कितने दिन, ऑर्डर पर छूट, हर ₹100 बिल पर पॉइंट, एक पॉइंट का मूल्य और पॉइंट कितने दिन चलें।'],
      ['सदस्य बनाएँ', 'सदस्य बनाएँ दबाएँ: ग्राहक, प्लान और शुरुआत। फ़ीस ड्राफ़्ट ऑर्डर बनती है।'],
      ['पॉइंट कमाएँ', 'सदस्यता के दौरान सदस्य को जारी हर बिल पर एक बार पॉइंट मिलते हैं। ये हर रात आते हैं, या पॉइंट अपडेट करें से तुरंत।'],
      ['इस्तेमाल करें', 'सदस्य पर ऑर्डर पर इस्तेमाल करें दबाएँ, ड्राफ़्ट ऑर्डर और पॉइंट चुनें: हर लाइन से प्लान की छूट और पॉइंट का मूल्य घटता है। फिर ऑर्डर सामान्य रूप से पक्का करके बिल करें।']
    ],
    ifs: [
      ['पॉइंट खत्म हो गए', 'पॉइंट जिस बिल पर मिले उससे प्लान के दिनों तक चलते हैं; पुराने पहले इस्तेमाल होते हैं, और दिन पूरे होने पर बचे खत्म होते हैं।'],
      ['ऑर्डर पर इस्तेमाल करें नहीं दिख रहा', 'यह सदस्यता चालू हो और सदस्य का ऐसा ड्राफ़्ट ऑर्डर (GST से पहले के दाम) हो जिस पर पॉइंट न लगे हों, तब दिखता है।'],
      ['ऑर्डर मंज़ूरी माँगता है', 'सदस्य छूट किसी भी छूट की तरह गिनी जाती है: आपकी सीमा से ऊपर हो तो पक्का करते समय मंज़ूरी जाती है।'],
      ['सदस्य बनाएँ नहीं दिख रहा', 'चालू प्लान होने पर यह बिक्री और काउंटर को दिखता है।']
    ],
    tips: ['आखिरी दिन के बाद सदस्यता अपने आप खत्म होती है; नया साल शुरू करने के लिए फिर सदस्य बनाएँ।'] },
  ml: { t: 'അംഗങ്ങളും പോയിന്റുകളും', kw: 'അംഗത്വം ലോയൽറ്റി പോയിന്റ് റിവാർഡ് കാർഡ് അംഗം കിഴിവ് പ്ലാൻ ഗോൾഡ് സിൽവർ ഉപയോഗിക്കുക നേടുക കാലഹരണം ക്ലബ്',
    sum: 'ഫീസും കിഴിവും പോയിന്റുകളുമുള്ള അംഗത്വ പ്ലാനുകൾ; ബില്ലുകളിൽ നേടുന്ന പോയിന്റുകൾ പിന്നീടുള്ള ഓർഡറിൽ കിഴിവായി.',
    steps: [
      ['പ്ലാൻ ഉണ്ടാക്കുക', 'പ്ലാനുകൾ എന്നതിൽ പ്ലാൻ ചേർക്കുക അമർത്തുക: ഫീസ് (സൗജന്യമെങ്കിൽ 0), എത്ര ദിവസം, ഓർഡറുകളിൽ കിഴിവ്, ബിൽ ചെയ്യുന്ന ഓരോ ₹100-നും പോയിന്റ്, ഒരു പോയിന്റിന്റെ മൂല്യം, പോയിന്റ് എത്ര ദിവസം.'],
      ['അംഗമാക്കുക', 'അംഗമാക്കുക അമർത്തുക: ഉപഭോക്താവ്, പ്ലാൻ, തുടക്കം. ഫീസ് ഡ്രാഫ്റ്റ് ഓർഡറായി ബിൽ ചെയ്യും.'],
      ['പോയിന്റ് നേടുക', 'അംഗത്വ കാലത്ത് അംഗത്തിന് ഇഷ്യൂ ചെയ്യുന്ന ഓരോ ബില്ലിനും ഒരിക്കൽ പോയിന്റ് കിട്ടും. ഓരോ രാത്രിയും വരും, അല്ലെങ്കിൽ പോയിന്റുകൾ പുതുക്കുക കൊണ്ട് ഉടൻ.'],
      ['ഉപയോഗിക്കുക', 'അംഗത്തിൽ ഓർഡറിൽ ഉപയോഗിക്കുക അമർത്തി ഡ്രാഫ്റ്റ് ഓർഡറും പോയിന്റുകളും തിരഞ്ഞെടുക്കുക: ഓരോ വരിയിൽ നിന്നും പ്ലാനിന്റെ കിഴിവും പോയിന്റിന്റെ മൂല്യവും കുറയും. പിന്നെ ഓർഡർ സാധാരണ പോലെ ഉറപ്പിച്ച് ബിൽ ചെയ്യുക.']
    ],
    ifs: [
      ['പോയിന്റുകൾ കാലഹരണപ്പെട്ടു', 'പോയിന്റുകൾ നേടിയ ബില്ലിൽ നിന്ന് പ്ലാനിന്റെ ദിവസങ്ങൾ നിൽക്കും; പഴയവ ആദ്യം ഉപയോഗിക്കും, ദിവസം കഴിയുമ്പോൾ ബാക്കിയുള്ളത് കാലഹരണപ്പെടും.'],
      ['ഓർഡറിൽ ഉപയോഗിക്കുക കാണുന്നില്ല', 'അംഗത്വം സജീവമായിരിക്കുകയും പോയിന്റ് ഉപയോഗിക്കാത്ത ഒരു ഡ്രാഫ്റ്റ് ഓർഡർ (GST-ക്ക് മുമ്പുള്ള വില) ഉണ്ടാവുകയും ചെയ്താൽ കാണും.'],
      ['ഓർഡർ അംഗീകാരം ചോദിക്കുന്നു', 'അംഗ കിഴിവ് മറ്റേതൊരു കിഴിവും പോലെ: നിങ്ങളുടെ പരിധിക്ക് മുകളിലായാൽ ഉറപ്പിക്കുമ്പോൾ അംഗീകാരത്തിന് പോകും.'],
      ['അംഗമാക്കുക കാണുന്നില്ല', 'സജീവ പ്ലാൻ ഉണ്ടെങ്കിൽ സെയിൽസിനും കൗണ്ടറിനും കാണും.']
    ],
    tips: ['അവസാന ദിവസം കഴിഞ്ഞാൽ അംഗത്വം തനിയെ അവസാനിക്കും; പുതിയ വർഷത്തിന് വീണ്ടും അംഗമാക്കുക.'] }
}];
