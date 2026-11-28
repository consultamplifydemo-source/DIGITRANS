// Drop 18.8 Help content: controls the audit missed because they are drawn four or five calls below their screen.
// Applied with the Help content builder; kept here as the record of what was written and why.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
const HELPUI = 'a button of Help itself (Guide me, the terms, the flowcharts), explained in the topic Using Help';
const SHARE = 'the PDF pop-up: Share shows where the phone can share files, Sent before lists earlier sends (topic Send documents)';
module.exports = {
  topics: {
    gst_returns: {
      keys: { 'A bill is still unpaid 180 days after its date': ['gstReturns:x.use_this'] },
      add: [E(
        ['A button is missing', 'Bring in GSTR-2B, Match again, Match with our bill and Take the match off show to people who match the input credit. Post the set-off, Mark filed and Correct a document show only to the person allowed to post returns, usually the Accounts Manager; a quarterly filer posts the set-off in the quarter\'s last month. The e-invoice buttons (IRN, e-way bill number, the portal files) show to people who prepare e-invoices. The portal files need the branch\'s GSTIN.'],
        ['कोई बटन नहीं दिख रहा', 'GSTR-2B लाएँ, फिर से मिलाएँ, हमारे बिल से मिलाएँ और मिलान हटाएँ उन्हें दिखते हैं जो इनपुट क्रेडिट मिलाते हैं। सेट-ऑफ़ पोस्ट करें, फ़ाइल हुआ दर्ज करें और दस्तावेज़ सुधारें केवल उसे दिखते हैं जिसे रिटर्न पोस्ट करने की अनुमति है, आमतौर पर लेखा प्रबंधक; तिमाही फ़ाइल करने वाले तिमाही के आखिरी महीने में सेट-ऑफ़ पोस्ट करते हैं। ई-इनवॉइस के बटन (IRN, ई-वे बिल नंबर, पोर्टल फ़ाइलें) ई-इनवॉइस बनाने वालों को दिखते हैं। पोर्टल फ़ाइलों के लिए शाखा का GSTIN चाहिए।'],
        ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'GSTR-2B കൊണ്ടുവരിക, വീണ്ടും ഒത്തുനോക്കുക, നമ്മുടെ ബില്ലുമായി ഒത്തുനോക്കുക, ഒത്തുനോക്കൽ നീക്കുക എന്നിവ ഇൻപുട്ട് ക്രെഡിറ്റ് ഒത്തുനോക്കുന്നവർക്ക് കാണും. സെറ്റ്-ഓഫ് പോസ്റ്റ് ചെയ്യുക, ഫയൽ ചെയ്തതായി രേഖപ്പെടുത്തുക, രേഖ തിരുത്തുക എന്നിവ റിട്ടേണുകൾ പോസ്റ്റ് ചെയ്യാൻ അനുമതിയുള്ള ആൾക്ക്, സാധാരണ അക്കൗണ്ട്സ് മാനേജർക്ക്, മാത്രമേ കാണൂ; ത്രൈമാസ ഫയലർ ത്രൈമാസത്തിന്റെ അവസാന മാസത്തിൽ സെറ്റ്-ഓഫ് പോസ്റ്റ് ചെയ്യും. ഇ-ഇൻവോയ്സ് ബട്ടണുകൾ (IRN, ഇ-വേ ബിൽ നമ്പർ, പോർട്ടൽ ഫയലുകൾ) ഇ-ഇൻവോയ്സ് തയ്യാറാക്കുന്നവർക്ക് കാണും. പോർട്ടൽ ഫയലുകൾക്ക് ശാഖയുടെ GSTIN വേണം.'],
        ['*right', 'gstReturns:x.json', 'gstReturns:x.filed', 'gstReturns:x.bring_2b', 'gstReturns:x.match_2b', 'gstReturns:x.link', 'gstReturns:x.unmatch', 'gstReturns:x.post_setoff', 'gstReturns:x.am_new', 'gstReturns:x.transfer', 'gstReturns:x.irn', 'gstReturns:x.eway_no', 'gstReturns:x.einv_file', 'gstReturns:x.eway_file'])] },
    tds_returns: { add: [E(
      ['A button is missing', 'Record a challan, Match and Take the match off show to people in Accounts who look after TDS. Cancel this challan shows only to the Accounts Manager, not the Accountant. Certificate given shows to people who issue certificates. The TCS set-up (items and customers) is changed only by those allowed to keep it.'],
      ['कोई बटन नहीं दिख रहा', 'चालान दर्ज करें, मिलाएँ और मिलान हटाएँ लेखा विभाग के उन लोगों को दिखते हैं जो TDS देखते हैं। यह चालान रद्द करें केवल लेखा प्रबंधक को दिखता है, लेखाकार को नहीं। प्रमाणपत्र दिया प्रमाणपत्र देने वालों को दिखता है। TCS सेट-अप (वस्तुएँ और ग्राहक) केवल उसे रखने की अनुमति वाले बदलते हैं।'],
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'ചലാൻ രേഖപ്പെടുത്തുക, ഒത്തുനോക്കുക, ഒത്തുനോക്കൽ നീക്കുക എന്നിവ TDS നോക്കുന്ന അക്കൗണ്ട്സിലുള്ളവർക്ക് കാണും. ഈ ചലാൻ റദ്ദാക്കുക അക്കൗണ്ട്സ് മാനേജർക്ക് മാത്രമേ കാണൂ, അക്കൗണ്ടന്റിന് കാണില്ല. സർട്ടിഫിക്കറ്റ് നൽകി സർട്ടിഫിക്കറ്റുകൾ നൽകുന്നവർക്ക് കാണും. TCS ക്രമീകരണം (ഇനങ്ങളും ഉപഭോക്താക്കളും) അത് സൂക്ഷിക്കാൻ അനുമതിയുള്ളവർ മാത്രമേ മാറ്റൂ.'],
      ['*right', 'tdsReturns:x.record', 'tdsReturns:x.cancel', 'tdsReturns:x.give', 'tdsReturns:x.match', 'tdsReturns:x.unmatch', 'tdsReturns:ecl.remove', 'tdsReturns:field.item', 'tdsReturns:field.customer'])] },
    period_end: { add: [E(
      ['A button is missing', 'Lock and Open again show to the Accounts Manager and the owner. Close the year, Open the year again and Bring the old years back show to the owner or GM; the person who locked the year does not close it. Spread a prepaid expense and Stop show to people who keep recurring vouchers; Post shows on a draft made by someone else. Open the new year shows to people allowed to set up years.'],
      ['कोई बटन नहीं दिख रहा', 'लॉक करें और फिर से खोलें लेखा प्रबंधक और मालिक को दिखते हैं। साल बंद करें, साल फिर से खोलें और पुराने साल वापस लाएँ मालिक या GM को दिखते हैं; जिसने साल लॉक किया वह उसे बंद नहीं करता। पहले से दिया खर्च बाँटें और रोकें आवर्ती वाउचर रखने वालों को दिखते हैं; पोस्ट करें किसी और के बनाए ड्राफ़्ट पर दिखता है। नया साल खोलें साल बनाने की अनुमति वालों को दिखता है।'],
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'ലോക്ക് ചെയ്യുക, വീണ്ടും തുറക്കുക എന്നിവ അക്കൗണ്ട്സ് മാനേജർക്കും ഉടമയ്ക്കും കാണും. വർഷം അവസാനിപ്പിക്കുക, വർഷം വീണ്ടും തുറക്കുക, പഴയ വർഷങ്ങൾ തിരികെ കൊണ്ടുവരിക എന്നിവ ഉടമയ്ക്കോ GM-നോ കാണും; വർഷം ലോക്ക് ചെയ്ത ആൾ അത് അവസാനിപ്പിക്കില്ല. മുൻകൂർ ചെലവ് വിഭജിക്കുക, നിർത്തുക എന്നിവ ആവർത്തന വൗച്ചറുകൾ സൂക്ഷിക്കുന്നവർക്ക് കാണും; മറ്റൊരാൾ ഉണ്ടാക്കിയ ഡ്രാഫ്റ്റിൽ പോസ്റ്റ് ചെയ്യുക കാണും. പുതിയ വർഷം തുറക്കുക വർഷങ്ങൾ ക്രമീകരിക്കാൻ അനുമതിയുള്ളവർക്ക് കാണും.'],
      ['*right', 'periodEnd:x.unlock', 'periodEnd:x.lock', 'periodEnd:x.spread', 'periodEnd:x.stop', 'periodEnd:x.post', 'periodEnd:x.new_year', 'periodEnd:x.close_go', 'periodEnd:x.unlock_year', 'periodEnd:x.reopen', 'periodEnd:x.aside_back'])] },
    audit_room: { add: [E(
      ['A button is missing', 'Raise a query shows to the auditor and to Accounts. Close the query shows to the person who raised it and to the auditor. On balance confirmations, Their balance and Record the reply show to Accounts once a confirmation has been sent.'],
      ['कोई बटन नहीं दिख रहा', 'प्रश्न उठाएँ लेखा परीक्षक और लेखा विभाग को दिखता है। प्रश्न बंद करें उठाने वाले और लेखा परीक्षक को दिखता है। शेष पुष्टि पर उनका शेष और जवाब दर्ज करें पुष्टि भेजे जाने के बाद लेखा विभाग को दिखते हैं।'],
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'ചോദ്യം ഉന്നയിക്കുക ഓഡിറ്റർക്കും അക്കൗണ്ട്സിനും കാണും. ചോദ്യം അവസാനിപ്പിക്കുക അത് ഉന്നയിച്ച ആൾക്കും ഓഡിറ്റർക്കും കാണും. ബാലൻസ് സ്ഥിരീകരണങ്ങളിൽ അവരുടെ ബാലൻസ്, മറുപടി രേഖപ്പെടുത്തുക എന്നിവ സ്ഥിരീകരണം അയച്ച ശേഷം അക്കൗണ്ട്സിന് കാണും.'],
      ['*right', 'auditRoom:x.ask', 'auditRoom:x.close', 'auditRoom:x.their', 'auditRoom:x.reply'])] },
    forex: { add: [E(
      ['A button is missing', 'Money received shows to people who record receipts and Money paid to people who record payments. At month end, Make the journal shows to Accounts once every currency has a rate for the day and there is a gain or loss to book.'],
      ['कोई बटन नहीं दिख रहा', 'पैसा मिला प्राप्ति दर्ज करने वालों को और पैसा दिया भुगतान दर्ज करने वालों को दिखता है। महीने के अंत में जर्नल बनाएँ लेखा विभाग को तब दिखता है जब हर मुद्रा की उस दिन की दर हो और दर्ज करने के लिए लाभ या हानि हो।'],
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'പണം കിട്ടി റസീറ്റുകൾ രേഖപ്പെടുത്തുന്നവർക്കും പണം നൽകി പേയ്മെന്റുകൾ രേഖപ്പെടുത്തുന്നവർക്കും കാണും. മാസാവസാനം, എല്ലാ കറൻസിക്കും ആ ദിവസത്തെ നിരക്കുണ്ടാവുകയും രേഖപ്പെടുത്താൻ ലാഭമോ നഷ്ടമോ ഉണ്ടാവുകയും ചെയ്യുമ്പോൾ ജേണൽ ഉണ്ടാക്കുക അക്കൗണ്ട്സിന് കാണും.'],
      ['*right', 'forex:x.receive', 'forex:x.pay', 'forex:x.reval_make'])] },
    borrowings: { keys: { 'A button is missing': ['borrowings:x.int_make'] } },
    investments: { keys: { 'A button is missing': ['investments:x.int_make'] } },
    fixed_assets: { keys: { 'A button is missing': ['fixedAssets:x.post_all'] } }
  },
  howto: [],
  allow: {
    'home:x.next': HELPUI, 'home:x.terms_here': HELPUI, 'home:x.open_flow': HELPUI,
    'signin:x.next': HELPUI, 'signin:x.terms_here': HELPUI, 'signin:x.open_flow': HELPUI,
    'deliver:x.share': SHARE, 'deliver:x.sent_before': SHARE, 'collect:x.share': SHARE, 'collect:x.sent_before': SHARE,
    'pay:x.share': SHARE, 'pay:x.sent_before': SHARE, 'sendDocs:x.share': SHARE, 'sendDocs:x.sent_before': SHARE,
    'pos:x.given': 'asked for cash, to work out the change (the step Take the money)',
    'pbillView:field.amount': 'part of the pop-up of a held bill\'s difference',
    'gstReturns:x.igst_to_cgst': 'offered when IGST credit can go to CGST or SGST either way',
    'gstReturns:msg.none': 'a note on an empty list of corrections',
    'gstReturns:field.document': 'asked once there are documents to correct',
    'gstReturns:x.am_sb': 'asked when correcting an export's shipping bill',
    'tdsReturns:x.filed': 'offered on a quarter whose challans are all in (the step Quarterly return)',
    'tdsReturns:x.quarter': 'asked on the quarterly return',
    'tdsReturns:field.rate': 'asked for TCS codes',
    'tdsReturns:field.document': 'asked once there are documents to match',
    'fixedAssets:x.labels': 'offered on assets in use, to people who keep assets (the step Asset checks)',
    'periodEnd:field.date': 'asked on a draft that can be changed',
    'periodEnd:x.grat_save': 'shown when the provision differs from the books (Staff provisions)',
    'auditRoom:x.open_entry': 'shown on queries about an entry',
    'auditRoom:fs.total': 'a total row on the audit data',
    'auditRoom:x.pack_note': 'a note on the audit pack'
  }
};
