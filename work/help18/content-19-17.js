// Drop 19.17 Help content: moving budget between ledgers.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    budgets: { add: [E(
      ['Moving budget from one ledger to another', 'On an approved budget, Move between ledgers takes an amount from one ledger, from a month you pick, month by month as far as each month holds, and gives the same months to another ledger of the same kind (expenses to expenses, income to income). Say why. The owner or General Manager approves it on the budget; until then nothing changes. The year\'s total stays the same, and every move stays listed on the budget and in the edit log. For bigger changes, Revise the budget instead.'],
      ['एक लेजर से दूसरे में बजट बदलना', 'स्वीकृत बजट पर लेजरों के बीच बदलें, चुने गए महीने से एक लेजर से राशि लेता है, महीने-दर-महीने जितना हर महीने में है, और वही महीने उसी तरह के दूसरे लेजर को देता है (ख़र्च से ख़र्च, आय से आय)। कारण बताएँ। मालिक या महाप्रबंधक बजट पर इसे स्वीकृत करते हैं; तब तक कुछ नहीं बदलता। साल का कुल वही रहता है, और हर बदलाव बजट पर और बदलाव लॉग में दर्ज रहता है। बड़े बदलावों के लिए बजट संशोधित करें।'],
      ['ഒരു ലെഡ്ജറിൽ നിന്ന് മറ്റൊന്നിലേക്ക് ബജറ്റ് മാറ്റൽ', 'അംഗീകരിച്ച ബജറ്റിൽ, തുക മറ്റൊരു ലെഡ്ജറിലേക്ക് എന്നത് ഒരു ലെഡ്ജറിൽ നിന്ന് നിങ്ങൾ തിരഞ്ഞെടുക്കുന്ന മാസം മുതൽ, ഓരോ മാസത്തിലുമുള്ളത്രയും മാസം തോറും തുക എടുത്ത്, അതേ മാസങ്ങളിൽ അതേ തരത്തിലുള്ള മറ്റൊരു ലെഡ്ജറിന് നൽകും (ചെലവിൽ നിന്ന് ചെലവിലേക്ക്, വരുമാനത്തിൽ നിന്ന് വരുമാനത്തിലേക്ക്). കാരണം പറയുക. ഉടമയോ ജനറൽ മാനേജരോ ബജറ്റിൽ അത് അംഗീകരിക്കും; അതുവരെ ഒന്നും മാറില്ല. വർഷത്തെ ആകെ തുക മാറില്ല, ഓരോ മാറ്റവും ബജറ്റിലും എഡിറ്റ് ലോഗിലും കാണാം. വലിയ മാറ്റങ്ങൾക്ക് ബജറ്റ് പുതുക്കുക.'],
      ['budgetView:x.move'])] }
  },
  howto: [
    ['h_bud_move', 'budgets', 'Moving budget from one ledger to another', 'How do I move budget from one expense to another?', 'budget move transfer reallocate ledger shift',
      'बजट एक ख़र्च से दूसरे में कैसे बदलूँ?', 'बजट बदलें लेजर', 'ബജറ്റ് ഒരു ചെലവിൽ നിന്ന് മറ്റൊന്നിലേക്ക് എങ്ങനെ മാറ്റാം?', 'ബജറ്റ് മാറ്റുക ലെഡ്ജർ']
  ],
  allow: {}
};
