// Drop 18.7 Help content: controls the audit missed because their screens draw through a named callback (call('x', p, fn)).
// Applied with the Help content builder; kept here as the record of what was written and why.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    bank_recon: { add: [E(
      ['A button is missing', 'Bring in a statement, Match automatically, Enter in the books and Take the match off show to people in Accounts who reconcile the bank. Finish the reconciliation and Reopen show only to the person allowed to finish it, usually the Accounts Manager, not the Accountant.'],
      ['कोई बटन नहीं दिख रहा', 'विवरण लाएँ, अपने आप मिलाएँ, खातों में दर्ज करें और मिलान हटाएँ लेखा विभाग के उन लोगों को दिखते हैं जो बैंक मिलान करते हैं। मिलान पूरा करें और फिर से खोलें केवल उसे दिखते हैं जिसे पूरा करने की अनुमति है, आमतौर पर लेखा प्रबंधक, लेखाकार नहीं।'],
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'സ്റ്റേറ്റ്മെന്റ് കൊണ്ടുവരിക, സ്വയം ഒത്തുനോക്കുക, കണക്കുകളിൽ ചേർക്കുക, ഒത്തുനോക്കൽ നീക്കുക എന്നിവ ബാങ്ക് ഒത്തുനോക്കുന്ന അക്കൗണ്ട്സിലുള്ളവർക്ക് കാണും. ഒത്തുനോക്കൽ പൂർത്തിയാക്കുക, വീണ്ടും തുറക്കുക എന്നിവ അത് പൂർത്തിയാക്കാൻ അനുമതിയുള്ള ആൾക്ക്, സാധാരണ അക്കൗണ്ട്സ് മാനേജർക്ക്, മാത്രമേ കാണൂ; അക്കൗണ്ടന്റിന് കാണില്ല.'],
      ['*right', 'bankRecon:x.import', 'bankRecon:x.auto', 'bankRecon:x.enter', 'bankRecon:x.unmatch', 'bankRecon:x.finish', 'bankRecon:x.reopen'])] },
    fixed_assets: { add: [E(
      ['A button is missing', 'Add an asset we already had, Add a class, Save the run and Start a check show to people in Accounts allowed to keep assets. Post shows on a depreciation run to someone other than the person who saved it; Cancel this run on a draft, or on the latest posted run for the person who posts. Found and Scan a tag show to the people doing an open asset check.'],
      ['कोई बटन नहीं दिख रहा', 'पहले से मौजूद संपत्ति जोड़ें, वर्ग जोड़ें, रन सहेजें और जाँच शुरू करें लेखा विभाग के उन लोगों को दिखते हैं जिन्हें संपत्तियाँ रखने की अनुमति है। पोस्ट करें मूल्यह्रास रन पर सहेजने वाले के अलावा किसी और को दिखता है; यह रन रद्द करें ड्राफ़्ट पर, या पोस्ट करने वाले को सबसे नए पोस्ट किए रन पर। मिला और टैग स्कैन करें खुली संपत्ति जाँच करने वालों को दिखते हैं।'],
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'ഇതിനകമുള്ള ആസ്തി ചേർക്കുക, ക്ലാസ് ചേർക്കുക, റൺ സേവ് ചെയ്യുക, പരിശോധന തുടങ്ങുക എന്നിവ ആസ്തികൾ സൂക്ഷിക്കാൻ അനുമതിയുള്ള അക്കൗണ്ട്സിലുള്ളവർക്ക് കാണും. ഡിപ്രീസിയേഷൻ റണ്ണിൽ പോസ്റ്റ് ചെയ്യുക അത് സേവ് ചെയ്ത ആളല്ലാത്ത ഒരാൾക്ക് കാണും; ഈ റൺ റദ്ദാക്കുക ഡ്രാഫ്റ്റിലോ, പോസ്റ്റ് ചെയ്യുന്ന ആൾക്ക് ഏറ്റവും പുതിയ പോസ്റ്റ് ചെയ്ത റണ്ണിലോ കാണും. കണ്ടെത്തി, ടാഗ് സ്കാൻ ചെയ്യുക എന്നിവ തുറന്ന ആസ്തി പരിശോധന നടത്തുന്നവർക്ക് കാണും.'],
      ['*right', 'fixedAssets:x.add_opening', 'fixedAssets:x.save_run', 'fixedAssets:x.post', 'fixedAssets:x.cancel_run', 'fixedAssets:x.scan_found', 'fixedAssets:x.found', 'fixedAssets:x.new_check', 'fixedAssets:x.add_class', 'fixedAssets:x.add'])] },
    borrowings: { keys: { 'A button is missing': ['borrowings:x.post_all'] } },
    investments: { keys: { 'A button is missing': ['investments:x.post_all'] } }
  },
  howto: [],
  allow: {
    'voucherForm:field.itc': 'asked on expense bills, per line with GST',
    'voucherForm:field.cost_centre': 'asked once the company keeps cost centres, or the ledger needs one',
    'bankRecon:x.waiting_post': 'a note on lines entered in the books whose voucher is not yet posted',
    'gstReturns:x.gstin': 'asked only when the company has more than one GSTIN',
    'fixedAssets:x.transfer': 'offered on assets in use',
    'resetSystem:x.drop': 'offered once the backup is made, to stop the reset'
  }
};
