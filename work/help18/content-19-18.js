// Drop 19.18 Help content: profit and cash by company on the group report.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    group_report: { add: [E(
      ['Profit and cash of each company', 'Each company shows the profit of its own profit and loss for the period, and its cash and bank as of today; the group total adds them. Profit within the group is not taken out: when goods sold by one group company to another are still in stock, the seller\'s margin on them is in the total. Consolidated accounts take it out.'],
      ['हर कंपनी का लाभ और नकद', 'हर कंपनी अवधि के अपने लाभ-हानि का लाभ, और आज तक का नकद और बैंक दिखाती है; समूह कुल उन्हें जोड़ता है। समूह के अंदर का लाभ घटाया नहीं जाता: जब एक समूह कंपनी का दूसरी को बेचा माल अभी स्टॉक में है, तो उस पर बेचने वाले का मार्जिन कुल में रहता है। समेकित लेखे इसे घटाते हैं।'],
      ['ഓരോ കമ്പനിയുടെയും ലാഭവും പണവും', 'ഓരോ കമ്പനിയും കാലയളവിലെ സ്വന്തം ലാഭനഷ്ട കണക്കിലെ ലാഭവും ഇന്നുവരെയുള്ള പണവും ബാങ്കും കാണിക്കും; ഗ്രൂപ്പ് ആകെ അവ കൂട്ടും. ഗ്രൂപ്പിനുള്ളിലെ ലാഭം ഒഴിവാക്കുന്നില്ല: ഒരു ഗ്രൂപ്പ് കമ്പനി മറ്റൊന്നിന് വിറ്റ സാധനങ്ങൾ ഇപ്പോഴും സ്റ്റോക്കിലുണ്ടെങ്കിൽ, അവയിലെ വിൽക്കുന്നയാളുടെ മാർജിൻ ആകെയിലുണ്ട്. ഏകീകൃത കണക്കുകൾ അത് ഒഴിവാക്കും.'],
      [])] }
  },
  howto: [], allow: {}
};
