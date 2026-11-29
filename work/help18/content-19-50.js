// Drop 19.50 Help content: bills past their due date.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    bill: { add: [E(
      ['Which bills are overdue', 'On Bills, tap Overdue: only bills with something still due after their due date stay, the most late first, each with how many days late it is and the total due at the top. Open a bill to remind the customer on WhatsApp or to see what was paid.'],
      ['कौन-से बिल समय पार कर चुके हैं', 'बिल में बकाया समय पार दबाएँ: केवल वे बिल रहते हैं जिनमें नियत तारीख के बाद भी कुछ बाकी है, सबसे देर वाले पहले, हर एक के साथ कितने दिन देर हुई और ऊपर कुल बकाया। ग्राहक को WhatsApp पर याद दिलाने या भुगतान देखने के लिए बिल खोलें।'],
      ['കാലാവധി കഴിഞ്ഞ ബില്ലുകൾ ഏതൊക്കെ', 'ബിൽ എന്നതിൽ കാലാവധി കഴിഞ്ഞത് അമർത്തുക: അവസാന തീയതി കഴിഞ്ഞിട്ടും ബാക്കിയുള്ള ബില്ലുകൾ മാത്രം, ഏറ്റവും വൈകിയത് ആദ്യം, ഓരോന്നിനും എത്ര ദിവസം വൈകിയെന്നും മുകളിൽ ആകെ ബാക്കിയും കാണും. ഉപഭോക്താവിനെ WhatsApp-ൽ ഓർമ്മിപ്പിക്കാനോ അടച്ചത് കാണാനോ ബിൽ തുറക്കുക.'],
      [])] }
  },
  howto: [], allow: {}
};
