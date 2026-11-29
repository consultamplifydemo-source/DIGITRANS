// Drop 19.63 Help content: supplier bills past their due date.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    supplier_bill: { add: [E(
      ['Which supplier bills are overdue', 'On Supplier bills, tap Overdue: only bills with something still to pay after their due date stay, with how many days late and the total at the top. Bills of MSME vendors come first and are marked: the law expects them paid within 45 days, and what is paid late cannot be claimed as an expense for the year.'],
      ['कौन-से आपूर्तिकर्ता बिल समय पार कर चुके हैं', 'आपूर्तिकर्ता बिल में बकाया समय पार दबाएँ: केवल वे बिल रहते हैं जिनमें नियत तारीख के बाद भी भुगतान बाकी है, कितने दिन देर और ऊपर कुल के साथ। MSME विक्रेताओं के बिल पहले आते हैं और चिह्नित होते हैं: कानून 45 दिन में भुगतान की अपेक्षा करता है, और देर से दिया भुगतान वर्ष के ख़र्च में नहीं गिना जा सकता।'],
      ['ഏതൊക്കെ സപ്ലയർ ബില്ലുകൾ കാലാവധി കഴിഞ്ഞു', 'സപ്ലയർ ബില്ലുകൾ എന്നതിൽ കാലാവധി കഴിഞ്ഞത് അമർത്തുക: അവസാന തീയതി കഴിഞ്ഞിട്ടും നൽകാനുള്ള ബില്ലുകൾ മാത്രം, എത്ര ദിവസം വൈകിയെന്നും മുകളിൽ ആകെയും സഹിതം. MSME വെണ്ടർമാരുടെ ബില്ലുകൾ ആദ്യം, അടയാളപ്പെടുത്തി: 45 ദിവസത്തിനകം പണം നൽകണമെന്ന് നിയമം, വൈകി നൽകിയത് ആ വർഷത്തെ ചെലവായി കണക്കാക്കാനാവില്ല.'],
      [])] }
  },
  howto: [], allow: {}
};
