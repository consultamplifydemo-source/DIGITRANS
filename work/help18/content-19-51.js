// Drop 19.51 Help content: purchase orders whose goods are late.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    buy: { add: [E(
      ['Which orders are late', 'On Purchase orders, tap Late: only approved or part-received orders with goods still to come after the day they were due stay, the most late first, each with how many days late. The day is the line\'s delivery date, or the order\'s expected date when the line has none. Open the order to follow it up with the vendor.'],
      ['कौन-से ऑर्डर देर से हैं', 'खरीद ऑर्डर में देर से दबाएँ: केवल वे स्वीकृत या आंशिक रूप से प्राप्त ऑर्डर रहते हैं जिनका माल नियत दिन के बाद भी आना बाकी है, सबसे देर वाले पहले, हर एक के साथ कितने दिन देर। दिन पंक्ति की डिलीवरी तारीख है, या पंक्ति में न हो तो ऑर्डर की अपेक्षित तारीख। विक्रेता से पूछताछ के लिए ऑर्डर खोलें।'],
      ['ഏതൊക്കെ ഓർഡറുകൾ വൈകി', 'പർച്ചേസ് ഓർഡറുകൾ എന്നതിൽ വൈകിയവ അമർത്തുക: നിശ്ചിത ദിവസം കഴിഞ്ഞിട്ടും സാധനങ്ങൾ വരാനുള്ള അംഗീകരിച്ചതോ ഭാഗികമായി ലഭിച്ചതോ ആയ ഓർഡറുകൾ മാത്രം, ഏറ്റവും വൈകിയത് ആദ്യം, ഓരോന്നിനും എത്ര ദിവസം വൈകിയെന്നും കാണും. ദിവസം വരിയുടെ ഡെലിവറി തീയതിയാണ്, ഇല്ലെങ്കിൽ ഓർഡറിന്റെ പ്രതീക്ഷിത തീയതി. വെണ്ടറുമായി ഫോളോ അപ്പ് ചെയ്യാൻ ഓർഡർ തുറക്കുക.'],
      [])] }
  },
  howto: [], allow: {}
};
