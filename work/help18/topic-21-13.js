// Drop 21.13 Help topic: franchisees.
module.exports = [{
  id: 'franchise', g: 'sales', tiles: ['franchise'], icon: 'storefront', pages: ['franchise', 'franchiseView'], by: ['ops.franchise.create', 'ops.franchise_report.create'], rel: ['order'],
  en: { t: 'Franchisees', kw: 'franchise franchisee royalty fee territory outlet brand monthly sales report agreement',
    sum: 'Franchisees with their agreement, the sales they report each month and the royalty billed on it.',
    steps: [
      ['Add a franchisee', 'Tap Add a franchisee: the customer, the territory, the royalty % of their sales and any fixed monthly fee, from when, and the service the royalty is billed as.'],
      ['Enter the month\'s sales', 'Open the franchisee once a month is over and tap Enter a month\'s sales: the month and their sales before GST. The royalty and fee are worked out.'],
      ['Bill it', 'Tap Make the order beside the month: a draft order to the franchisee, to confirm and bill as usual.']
    ],
    ifs: [
      ['The sales figure was wrong', 'Enter the month again before it is billed: the figure is replaced. A billed month stays as billed.', ['franchiseView:frn.bill']],
      ['Goods we supply to them', 'Sell them as to any customer under Orders; only the royalty is billed here.'],
      ['A button is missing', 'Agreements are kept by sales managers and the GM; months are entered and billed by them and Accounts.', ['*right', 'franchiseView:frn.report', 'franchise:frn.new']]
    ],
    tips: ['Ask franchisees for their month\'s sales in the first week, so the royalty is billed on time.'] },
  hi: { t: 'फ़्रैंचाइज़ी', kw: 'फ़्रैंचाइज़ फ़्रैंचाइज़ी रॉयल्टी फ़ीस क्षेत्र आउटलेट ब्रांड मासिक बिक्री रिपोर्ट अनुबंध',
    sum: 'फ़्रैंचाइज़ी और उनका अनुबंध, हर महीने बताई बिक्री और उस पर बिल हुई रॉयल्टी।',
    steps: [
      ['फ़्रैंचाइज़ी जोड़ें', 'फ़्रैंचाइज़ी जोड़ें दबाएँ: ग्राहक, क्षेत्र, उनकी बिक्री पर रॉयल्टी % और कोई तय मासिक फ़ीस, कब से, और रॉयल्टी किस सेवा में बिल हो।'],
      ['महीने की बिक्री दर्ज करें', 'महीना खत्म होने पर फ़्रैंचाइज़ी खोलें और महीने की बिक्री दर्ज करें दबाएँ: महीना और GST से पहले उनकी बिक्री। रॉयल्टी और फ़ीस निकल आती है।'],
      ['बिल करें', 'महीने के पास ऑर्डर बनाएँ दबाएँ: फ़्रैंचाइज़ी का ड्राफ़्ट ऑर्डर, सामान्य रूप से पक्का करके बिल करें।']
    ],
    ifs: [
      ['बिक्री का आँकड़ा गलत था', 'बिल होने से पहले महीना फिर दर्ज करें: आँकड़ा बदल जाता है। बिल हुआ महीना वैसा ही रहता है।'],
      ['उन्हें दिया हमारा माल', 'ऑर्डर में किसी भी ग्राहक की तरह बेचें; यहाँ सिर्फ़ रॉयल्टी बिल होती है।'],
      ['कोई बटन नहीं दिख रहा', 'अनुबंध बिक्री प्रबंधक और GM रखते हैं; महीने वे और लेखा विभाग दर्ज और बिल करते हैं।']
    ],
    tips: ['फ़्रैंचाइज़ी से पहले हफ़्ते में महीने की बिक्री माँगें, ताकि रॉयल्टी समय पर बिल हो।'] },
  ml: { t: 'ഫ്രാഞ്ചൈസികൾ', kw: 'ഫ്രാഞ്ചൈസ് ഫ്രാഞ്ചൈസി റോയൽറ്റി ഫീസ് പ്രദേശം ഔട്ട്‌ലെറ്റ് ബ്രാൻഡ് മാസ വിൽപ്പന റിപ്പോർട്ട് കരാർ',
    sum: 'ഫ്രാഞ്ചൈസികളും അവരുടെ കരാറും, ഓരോ മാസവും അവർ പറയുന്ന വിൽപ്പനയും അതിൽ ബിൽ ചെയ്യുന്ന റോയൽറ്റിയും.',
    steps: [
      ['ഫ്രാഞ്ചൈസി ചേർക്കുക', 'ഫ്രാഞ്ചൈസി ചേർക്കുക അമർത്തുക: ഉപഭോക്താവ്, പ്രദേശം, അവരുടെ വിൽപ്പനയുടെ റോയൽറ്റി %, ഏതെങ്കിലും സ്ഥിര മാസ ഫീസ്, എന്ന് മുതൽ, റോയൽറ്റി ബിൽ ചെയ്യുന്ന സേവനം.'],
      ['മാസ വിൽപ്പന നൽകുക', 'മാസം കഴിഞ്ഞാൽ ഫ്രാഞ്ചൈസി തുറന്ന് ഒരു മാസത്തെ വിൽപ്പന നൽകുക അമർത്തുക: മാസവും GST-ക്ക് മുമ്പുള്ള അവരുടെ വിൽപ്പനയും. റോയൽറ്റിയും ഫീസും കണക്കാക്കും.'],
      ['ബിൽ ചെയ്യുക', 'മാസത്തിന് അടുത്ത് ഓർഡർ ഉണ്ടാക്കുക അമർത്തുക: ഫ്രാഞ്ചൈസിക്ക് ഡ്രാഫ്റ്റ് ഓർഡർ, സാധാരണ പോലെ ഉറപ്പിച്ച് ബിൽ ചെയ്യുക.']
    ],
    ifs: [
      ['വിൽപ്പന കണക്ക് തെറ്റിയിരുന്നു', 'ബിൽ ചെയ്യുന്നതിന് മുമ്പ് മാസം വീണ്ടും നൽകുക: കണക്ക് മാറും. ബിൽ ചെയ്ത മാസം അങ്ങനെ തന്നെ നിൽക്കും.'],
      ['അവർക്ക് നൽകുന്ന നമ്മുടെ സാധനങ്ങൾ', 'ഓർഡറുകളിൽ ഏതൊരു ഉപഭോക്താവിനെയും പോലെ വിൽക്കുക; ഇവിടെ റോയൽറ്റി മാത്രം ബിൽ ചെയ്യും.'],
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'കരാറുകൾ സെയിൽസ് മാനേജർമാരും GM-ഉം സൂക്ഷിക്കും; മാസങ്ങൾ അവരും അക്കൗണ്ട്സും നൽകി ബിൽ ചെയ്യും.']
    ],
    tips: ['റോയൽറ്റി സമയത്ത് ബിൽ ചെയ്യാൻ, ആദ്യ ആഴ്ചയിൽ തന്നെ ഫ്രാഞ്ചൈസികളോട് മാസ വിൽപ്പന ചോദിക്കുക.'] }
}];
