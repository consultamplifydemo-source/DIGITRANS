// Drop 19.52 Help content: the day an order is promised, and orders that are late.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    order: { add: [E(
      ['Promising a day, and which orders are late', 'Fill Deliver by on the order with the day you promised the customer: it is kept on every line and shown on the order. On Orders, tap Late: only confirmed or part-delivered orders with goods still to send after that day stay, the most late first, each with how many days late. An order without a Deliver by date is never late.'],
      ['दिन का वादा, और कौन-से ऑर्डर देर से हैं', 'ऑर्डर में डिलीवरी इस तारीख तक में वह दिन भरें जिसका ग्राहक से वादा किया: यह हर पंक्ति पर रखा जाता है और ऑर्डर पर दिखता है। ऑर्डर में देर से दबाएँ: केवल वे पक्के या आंशिक रूप से भेजे ऑर्डर रहते हैं जिनका माल उस दिन के बाद भी भेजना बाकी है, सबसे देर वाले पहले, हर एक के साथ कितने दिन देर। बिना तारीख वाला ऑर्डर कभी देर से नहीं होता।'],
      ['ഒരു ദിവസം വാഗ്ദാനം ചെയ്യൽ, വൈകിയ ഓർഡറുകൾ', 'ഉപഭോക്താവിന് വാഗ്ദാനം ചെയ്ത ദിവസം ഓർഡറിലെ ഈ തീയതിക്കകം എത്തിക്കുക എന്നതിൽ നൽകുക: ഇത് ഓരോ വരിയിലും സൂക്ഷിക്കുകയും ഓർഡറിൽ കാണിക്കുകയും ചെയ്യും. ഓർഡറുകൾ എന്നതിൽ വൈകിയവ അമർത്തുക: ആ ദിവസം കഴിഞ്ഞിട്ടും സാധനങ്ങൾ അയയ്ക്കാനുള്ള ഉറപ്പിച്ചതോ ഭാഗികമായി അയച്ചതോ ആയ ഓർഡറുകൾ മാത്രം, ഏറ്റവും വൈകിയത് ആദ്യം, ഓരോന്നിനും എത്ര ദിവസം വൈകിയെന്നും കാണും. തീയതിയില്ലാത്ത ഓർഡർ ഒരിക്കലും വൈകിയതാകില്ല.'],
      [])] }
  },
  howto: [], allow: {}
};
