// Drop 19.66 Help content: what is overdue and due this week, on Pay vendors.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    pay: { add: [E(
      ['What has to be paid this week', 'Pay vendors starts with what is overdue (in red) and what falls due in the next 7 days, vendor by vendor, MSME vendors first. Tap a vendor to pick them and tick the bills to pay.'],
      ['इस सप्ताह क्या चुकाना है', 'विक्रेताओं को भुगतान की शुरुआत में दिखता है कि क्या समय पार है (लाल में) और अगले 7 दिनों में क्या देय है, विक्रेता के अनुसार, MSME विक्रेता पहले। विक्रेता चुनने के लिए उसे दबाएँ और चुकाने वाले बिल टिक करें।'],
      ['ഈ ആഴ്ച എന്ത് നൽകണം', 'വെണ്ടർമാർക്ക് പണം നൽകുക തുടങ്ങുന്നത് കാലാവധി കഴിഞ്ഞതും (ചുവപ്പിൽ) അടുത്ത 7 ദിവസത്തിനകം നൽകേണ്ടതും വെണ്ടർ തിരിച്ച് കാണിച്ചുകൊണ്ടാണ്, MSME വെണ്ടർമാർ ആദ്യം. ഒരു വെണ്ടറെ തിരഞ്ഞെടുക്കാൻ അമർത്തി നൽകേണ്ട ബില്ലുകൾ ടിക്ക് ചെയ്യുക.'],
      [])] }
  },
  howto: [], allow: {}
};
