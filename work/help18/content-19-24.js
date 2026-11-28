// Drop 19.24 Help content: serial numbers named on a debit note.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    debit_notes: { add: [E(
      ['Sending back items with serial numbers', 'For an item kept by serial number, a line whose goods go back has a box for the serial numbers going back: one number for each piece, separated by commas. Each must be in the store picked. Those pieces leave stock when the note is posted; the others stay. Leave the box empty and the system picks the pieces itself.'],
      ['सीरियल नंबर वाले सामान वापस भेजना', 'सीरियल नंबर से रखे सामान के लिए, जिस पंक्ति का सामान वापस जाता है उसमें वापस जाने वाले सीरियल नंबर का ख़ाना है: हर नग का एक नंबर, अल्पविराम से अलग। हर नंबर चुने गए स्टोर में होना चाहिए। नोट पोस्ट होने पर वही नग स्टॉक से निकलते हैं; बाकी रहते हैं। ख़ाना ख़ाली छोड़ें तो सिस्टम ख़ुद नग चुनता है।'],
      ['സീരിയൽ നമ്പറുള്ള ഇനങ്ങൾ തിരിച്ചയയ്ക്കൽ', 'സീരിയൽ നമ്പർ വഴി സൂക്ഷിക്കുന്ന ഇനത്തിന്, സാധനം തിരിച്ചുപോകുന്ന വരിയിൽ തിരിച്ചയയ്ക്കുന്ന സീരിയൽ നമ്പറുകൾക്കുള്ള ബോക്സുണ്ട്: ഓരോ എണ്ണത്തിനും ഒരു നമ്പർ, കോമയിട്ട് വേർതിരിച്ച്. ഓരോന്നും തിരഞ്ഞെടുത്ത സ്റ്റോറിലുണ്ടാകണം. നോട്ട് പോസ്റ്റ് ചെയ്യുമ്പോൾ ആ എണ്ണങ്ങൾ സ്റ്റോക്കിൽ നിന്ന് പോകും; ബാക്കിയുള്ളവ നിൽക്കും. ബോക്സ് ഒഴിച്ചിട്ടാൽ സിസ്റ്റം തന്നെ എണ്ണങ്ങൾ തിരഞ്ഞെടുക്കും.'],
      ['debitForm:dn.serials'])] }
  },
  howto: [], allow: {}
};
