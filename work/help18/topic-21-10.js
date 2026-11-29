// Drop 21.10 Help topic: events.
module.exports = [{
  id: 'events', g: 'sales', tiles: ['events'], icon: 'celebration', pages: ['events', 'eventView'], by: ['ops.event.create', 'ops.event_cost.create'], rel: ['order', 'buy'],
  en: { t: 'Events', kw: 'event wedding reception party conference venue guests vendor decoration catering checklist billing stage advance balance profit',
    sum: 'An event for a client with its checklist, what is bought from vendors for it, the stages it is billed in, and its profit.',
    steps: [
      ['Plan the event', 'Tap New event: the client, what it is, the date, venue and guests, and a checklist, one line each.'],
      ['Add what is bought', 'On the event, tap Add from a vendor for each thing: the vendor, what, how many and the rate. Purchase then taps Order from (the vendor) to make one draft purchase order of that vendor\'s lines.'],
      ['Bill the client', 'Tap Add a billing stage (advance, balance…) with the amount and day; tap Make the order on a stage when it is due: a draft order to the client.'],
      ['Follow it through', 'Tick the checklist as things are done (who ticked is kept). The profit shows what is billed less what is bought, before GST. Mark it done after the day.']
    ],
    ifs: [
      ['Order from is missing', 'It shows to people who make purchase orders, for each vendor with lines not yet ordered.', ['eventView:evt.add_cost', '*right']],
      ['Make the order is missing on a stage', 'A stage billed already shows its order number instead.', ['eventView:evt.bill_now', 'eventView:evt.add_stage']],
      ['The event was cancelled', 'Tap Cancel the event with a reason; orders made already stay, to be cancelled in Orders and Purchase orders if needed.', ['eventView:evt.edit']],
      ['New event is missing', 'Events are planned by sales managers, the sales team and the GM; purchase sees them and adds what is bought.', ['events:evt.new']]
    ],
    tips: ['Keep each vendor\'s lines together so Purchase sends one order to each.'] },
  hi: { t: 'इवेंट', kw: 'इवेंट शादी रिसेप्शन पार्टी कॉन्फ़्रेंस स्थान मेहमान विक्रेता सजावट कैटरिंग चेकलिस्ट बिल चरण अग्रिम बाकी लाभ',
    sum: 'क्लाइंट का इवेंट, उसकी चेकलिस्ट, विक्रेताओं से खरीदा सामान, बिल के चरण और लाभ।',
    steps: [
      ['इवेंट की योजना', 'नया इवेंट दबाएँ: क्लाइंट, क्या है, तारीख, स्थान और मेहमान, और चेकलिस्ट, हर लाइन में एक।'],
      ['खरीदा सामान जोड़ें', 'इवेंट पर हर चीज़ के लिए विक्रेता से जोड़ें दबाएँ: विक्रेता, क्या, कितना और दर। फिर खरीद विभाग ऑर्डर दें (विक्रेता) दबाकर उस विक्रेता की लाइनों का एक ड्राफ़्ट खरीद ऑर्डर बनाता है।'],
      ['क्लाइंट को बिल', 'बिल का चरण जोड़ें (अग्रिम, बाकी…) राशि और दिन के साथ; बकाया होने पर चरण पर ऑर्डर बनाएँ दबाएँ: क्लाइंट का ड्राफ़्ट ऑर्डर।'],
      ['पूरा करें', 'काम होते ही चेकलिस्ट टिक करें (किसने टिक किया रहता है)। लाभ बिल से खरीद घटाकर, GST से पहले, दिखता है। दिन के बाद पूरा करें।']
    ],
    ifs: [
      ['ऑर्डर दें नहीं दिख रहा', 'यह खरीद ऑर्डर बनाने वालों को, हर उस विक्रेता के लिए जिसकी लाइनें बाकी हैं, दिखता है।'],
      ['चरण पर ऑर्डर बनाएँ नहीं दिख रहा', 'बिल हुआ चरण उसकी जगह ऑर्डर नंबर दिखाता है।'],
      ['इवेंट रद्द हुआ', 'कारण के साथ इवेंट रद्द करें दबाएँ; बने ऑर्डर रहते हैं, ज़रूरत हो तो ऑर्डर और खरीद ऑर्डर में रद्द करें।'],
      ['नया इवेंट नहीं दिख रहा', 'इवेंट बिक्री प्रबंधक, बिक्री टीम और GM बनाते हैं; खरीद विभाग उन्हें देखता है और खरीदा सामान जोड़ता है।']
    ],
    tips: ['हर विक्रेता की लाइनें साथ रखें ताकि खरीद विभाग हर एक को एक ऑर्डर भेजे।'] },
  ml: { t: 'ഇവന്റുകൾ', kw: 'ഇവന്റ് വിവാഹം സൽക്കാരം പാർട്ടി കോൺഫറൻസ് വേദി അതിഥികൾ വെണ്ടർ അലങ്കാരം കാറ്ററിംഗ് ചെക്ക്‌ലിസ്റ്റ് ബില്ലിംഗ് ഘട്ടം അഡ്വാൻസ് ബാക്കി ലാഭം',
    sum: 'ഒരു ക്ലയന്റിനുള്ള ഇവന്റ്, അതിന്റെ ചെക്ക്‌ലിസ്റ്റ്, വെണ്ടർമാരിൽ നിന്ന് വാങ്ങുന്നവ, ബിൽ ചെയ്യുന്ന ഘട്ടങ്ങൾ, ലാഭം.',
    steps: [
      ['ഇവന്റ് പ്ലാൻ ചെയ്യുക', 'പുതിയ ഇവന്റ് അമർത്തുക: ക്ലയന്റ്, എന്താണ്, തീയതി, വേദി, അതിഥികൾ, ചെക്ക്‌ലിസ്റ്റ് (ഒരു വരിയിൽ ഒന്ന്).'],
      ['വാങ്ങുന്നവ ചേർക്കുക', 'ഇവന്റിൽ ഓരോന്നിനും വെണ്ടറിൽ നിന്ന് ചേർക്കുക അമർത്തുക: വെണ്ടർ, എന്ത്, എത്ര, നിരക്ക്. പിന്നെ പർച്ചേസ് ഓർഡർ ചെയ്യുക (വെണ്ടർ) അമർത്തി ആ വെണ്ടറുടെ വരികൾക്ക് ഒരു ഡ്രാഫ്റ്റ് പർച്ചേസ് ഓർഡർ ഉണ്ടാക്കും.'],
      ['ക്ലയന്റിനെ ബിൽ ചെയ്യുക', 'ബില്ലിംഗ് ഘട്ടം ചേർക്കുക (അഡ്വാൻസ്, ബാക്കി…) തുകയും ദിവസവുമായി; സമയമാകുമ്പോൾ ഘട്ടത്തിൽ ഓർഡർ ഉണ്ടാക്കുക അമർത്തുക: ക്ലയന്റിന് ഡ്രാഫ്റ്റ് ഓർഡർ.'],
      ['പൂർത്തിയാക്കുക', 'കാര്യങ്ങൾ കഴിയുമ്പോൾ ചെക്ക്‌ലിസ്റ്റ് ടിക്ക് ചെയ്യുക (ആര് ടിക്ക് ചെയ്തു എന്ന് സൂക്ഷിക്കും). ലാഭം ബിൽ ചെയ്തതിൽ നിന്ന് വാങ്ങിയത് കുറച്ച്, GST-ക്ക് മുമ്പ്. ദിവസം കഴിഞ്ഞ് കഴിഞ്ഞതായി രേഖപ്പെടുത്തുക.']
    ],
    ifs: [
      ['ഓർഡർ ചെയ്യുക കാണുന്നില്ല', 'പർച്ചേസ് ഓർഡർ ഉണ്ടാക്കുന്നവർക്ക്, ഓർഡർ ചെയ്യാത്ത വരികളുള്ള ഓരോ വെണ്ടർക്കും കാണും.'],
      ['ഘട്ടത്തിൽ ഓർഡർ ഉണ്ടാക്കുക കാണുന്നില്ല', 'ബിൽ ചെയ്ത ഘട്ടം പകരം ഓർഡർ നമ്പർ കാണിക്കും.'],
      ['ഇവന്റ് റദ്ദാക്കി', 'കാരണം പറഞ്ഞ് ഇവന്റ് റദ്ദാക്കുക അമർത്തുക; ഉണ്ടാക്കിയ ഓർഡറുകൾ നിൽക്കും, വേണമെങ്കിൽ ഓർഡറുകളിലും പർച്ചേസ് ഓർഡറുകളിലും റദ്ദാക്കുക.'],
      ['പുതിയ ഇവന്റ് കാണുന്നില്ല', 'ഇവന്റുകൾ സെയിൽസ് മാനേജർമാരും സെയിൽസ് ടീമും GM-ഉം പ്ലാൻ ചെയ്യും; പർച്ചേസ് കാണുകയും വാങ്ങുന്നവ ചേർക്കുകയും ചെയ്യും.']
    ],
    tips: ['ഓരോ വെണ്ടറുടെയും വരികൾ ഒരുമിച്ച് വെക്കുക, പർച്ചേസ് ഓരോരുത്തർക്കും ഒരു ഓർഡർ അയയ്ക്കും.'] }
}];
