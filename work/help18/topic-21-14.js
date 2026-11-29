// Drop 21.14 Help topic: online orders.
module.exports = [{
  id: 'online', g: 'sales', tiles: ['online'], icon: 'shopping_cart_checkout', pages: ['online'], by: ['ops.online_order.create', 'ops.online_order.edit'], rel: ['order', 'deliver', 'collect'],
  en: { t: 'Online orders', kw: 'online store ecommerce shopify woocommerce website csv courier awb waybill shipped delivered returned cod cash on delivery remittance',
    sum: 'Orders from an online store brought in from its file, shipped with a courier, and the courier\'s cash on delivery matched.',
    steps: [
      ['Bring in the orders', 'Tap Bring in orders: the store\'s name, the customer its buyers are billed to, and the orders file (CSV). Each order number becomes a draft sales order with GST included; one brought in before is skipped.'],
      ['Ship them', 'Under To ship, tap Shipped with the courier and the waybill number; deliver and bill the order as usual.'],
      ['Follow them', 'Under On the way, tap Delivered, or Came back with a reason.'],
      ['Cash on delivery', 'Under Cash on delivery, tick the orders the courier has paid for and tap The courier paid these: one receipt, set off against the bills.']
    ],
    ifs: [
      ['An order was left out', 'The message names it and why: an item not found (match the item\'s code, barcode or name), or a quantity or price missing.'],
      ['Which columns the file needs', 'order, date, buyer, phone, address, item (code or name), qty, price with GST and pay (prepaid or COD); Shopify\'s own column names are read too.'],
      ['A button is missing', 'Bringing in and shipping show to sales and the store; recording the courier\'s money to people who take receipts.', ['*right', 'online:ecm.import', 'online:ecm.ship', 'online:ecm.remit', 'online:ecm.delivered']]
    ],
    tips: ['Make one customer for each store\'s buyers, so the courier\'s money is set off on that account.'] },
  hi: { t: 'ऑनलाइन ऑर्डर', kw: 'ऑनलाइन स्टोर ई-कॉमर्स शॉपिफ़ाई वूकॉमर्स वेबसाइट csv कूरियर awb वेबिल भेजा पहुँचा वापस cod डिलीवरी पर नकद भुगतान',
    sum: 'ऑनलाइन स्टोर के ऑर्डर उसकी फ़ाइल से, कूरियर से भेजे, और कूरियर का COD पैसा मिलाया।',
    steps: [
      ['ऑर्डर लाएँ', 'ऑर्डर लाएँ दबाएँ: स्टोर का नाम, उसके खरीदारों का बिल किस ग्राहक को, और ऑर्डर फ़ाइल (CSV)। हर ऑर्डर नंबर GST सहित एक ड्राफ़्ट बिक्री ऑर्डर बनता है; पहले लाया गया छूट जाता है।'],
      ['भेजें', 'भेजने हैं में कूरियर और वेबिल नंबर के साथ भेजा दबाएँ; ऑर्डर सामान्य रूप से डिलीवर और बिल करें।'],
      ['पीछा करें', 'रास्ते में पर पहुँच गया, या कारण के साथ वापस आया दबाएँ।'],
      ['डिलीवरी पर नकद', 'डिलीवरी पर नकद में कूरियर ने जिनका पैसा दिया उन पर टिक करें और कूरियर ने इनका पैसा दिया दबाएँ: एक रसीद, बिलों में समायोजित।']
    ],
    ifs: [
      ['कोई ऑर्डर छूट गया', 'संदेश उसका नाम और कारण बताता है: वस्तु नहीं मिली (कोड, बारकोड या नाम मिलाएँ), या मात्रा या कीमत नहीं।'],
      ['फ़ाइल में कौन-से कॉलम', 'order, date, buyer, phone, address, item (कोड या नाम), qty, GST सहित price और pay (prepaid या COD); शॉपिफ़ाई के अपने कॉलम नाम भी पढ़े जाते हैं।'],
      ['कोई बटन नहीं दिख रहा', 'लाना और भेजना बिक्री और स्टोर को दिखता है; कूरियर का पैसा दर्ज करना रसीद लेने वालों को।']
    ],
    tips: ['हर स्टोर के खरीदारों के लिए एक ग्राहक बनाएँ, ताकि कूरियर का पैसा उसी खाते में समायोजित हो।'] },
  ml: { t: 'ഓൺലൈൻ ഓർഡറുകൾ', kw: 'ഓൺലൈൻ സ്റ്റോർ ഇ-കൊമേഴ്സ് ഷോപ്പിഫൈ വൂകൊമേഴ്സ് വെബ്സൈറ്റ് csv കൊറിയർ awb വേബിൽ അയച്ചു ഡെലിവർ തിരികെ cod ഡെലിവറിയിൽ പണം റെമിറ്റൻസ്',
    sum: 'ഓൺലൈൻ സ്റ്റോറിലെ ഓർഡറുകൾ അതിന്റെ ഫയലിൽ നിന്ന്, കൊറിയർ വഴി അയച്ച്, കൊറിയറിന്റെ COD പണം ഒത്തുനോക്കി.',
    steps: [
      ['ഓർഡറുകൾ കൊണ്ടുവരിക', 'ഓർഡറുകൾ കൊണ്ടുവരിക അമർത്തുക: സ്റ്റോറിന്റെ പേര്, വാങ്ങുന്നവരെ ബിൽ ചെയ്യുന്ന ഉപഭോക്താവ്, ഓർഡർ ഫയൽ (CSV). ഓരോ ഓർഡർ നമ്പറും GST ഉൾപ്പെടെ ഒരു ഡ്രാഫ്റ്റ് സെയിൽസ് ഓർഡറാകും; മുമ്പ് കൊണ്ടുവന്നത് ഒഴിവാക്കും.'],
      ['അയയ്ക്കുക', 'അയയ്ക്കാനുള്ളവയിൽ കൊറിയറും വേബിൽ നമ്പറുമായി അയച്ചു അമർത്തുക; ഓർഡർ സാധാരണ പോലെ ഡെലിവർ ചെയ്ത് ബിൽ ചെയ്യുക.'],
      ['പിന്തുടരുക', 'വഴിയിൽ എന്നതിൽ ഡെലിവർ ചെയ്തു, അല്ലെങ്കിൽ കാരണം പറഞ്ഞ് തിരികെ വന്നു അമർത്തുക.'],
      ['ഡെലിവറിയിൽ പണം', 'ഡെലിവറിയിൽ പണം എന്നതിൽ കൊറിയർ പണം നൽകിയ ഓർഡറുകൾ ടിക്ക് ചെയ്ത് കൊറിയർ ഇവയുടെ പണം നൽകി അമർത്തുക: ഒരു രസീത്, ബില്ലുകളിൽ കുറയ്ക്കും.']
    ],
    ifs: [
      ['ഒരു ഓർഡർ ഒഴിവാക്കി', 'സന്ദേശം അതിന്റെ പേരും കാരണവും പറയും: ഇനം കണ്ടില്ല (ഇനത്തിന്റെ കോഡ്, ബാർകോഡ് അല്ലെങ്കിൽ പേര് ഒത്തുനോക്കുക), അല്ലെങ്കിൽ അളവോ വിലയോ ഇല്ല.'],
      ['ഫയലിന് വേണ്ട കോളങ്ങൾ', 'order, date, buyer, phone, address, item (കോഡ് അല്ലെങ്കിൽ പേര്), qty, GST ഉൾപ്പെടെ price, pay (prepaid അല്ലെങ്കിൽ COD); ഷോപ്പിഫൈയുടെ സ്വന്തം കോളം പേരുകളും വായിക്കും.'],
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'കൊണ്ടുവരലും അയയ്ക്കലും സെയിൽസിനും സ്റ്റോറിനും; കൊറിയറിന്റെ പണം രേഖപ്പെടുത്തൽ രസീത് എടുക്കുന്നവർക്ക്.']
    ],
    tips: ['ഓരോ സ്റ്റോറിലെ വാങ്ങുന്നവർക്കും ഒരു ഉപഭോക്താവിനെ ഉണ്ടാക്കുക, കൊറിയറിന്റെ പണം ആ അക്കൗണ്ടിൽ കുറയ്ക്കും.'] }
}];
