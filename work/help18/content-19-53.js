// Drop 19.53 Help content: how long each approval has waited.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    approve: { add: [E(
      ['Which request has waited longest', 'Requests waiting for you come the oldest first, each marked with how long it has waited (Since today, Waiting 1 day, Waiting 3 days). Overdue in red means its reminder time has passed: it may go up to the next person soon, so decide it first.'],
      ['कौन-सा अनुरोध सबसे ज़्यादा इंतज़ार में है', 'आपके लिए रुके अनुरोध सबसे पुराने पहले आते हैं, हर एक पर लिखा होता है कि कितने समय से इंतज़ार है (आज से, 1 दिन से इंतज़ार, 3 दिन से इंतज़ार)। लाल में समय पार का अर्थ है कि उसका याद दिलाने का समय निकल गया: यह जल्द अगले व्यक्ति तक जा सकता है, इसलिए पहले इसका निर्णय लें।'],
      ['ഏത് അഭ്യർത്ഥനയാണ് ഏറ്റവും കൂടുതൽ കാത്തിരുന്നത്', 'നിങ്ങൾക്കായി കാത്തിരിക്കുന്ന അഭ്യർത്ഥനകൾ ഏറ്റവും പഴയത് ആദ്യം വരും, ഓരോന്നിലും എത്ര നാളായി കാത്തിരിക്കുന്നു എന്ന് കാണിക്കും (ഇന്ന് മുതൽ, 1 ദിവസമായി, 3 ദിവസമായി). ചുവപ്പിൽ കാലാവധി കഴിഞ്ഞു എന്നാൽ ഓർമ്മപ്പെടുത്തൽ സമയം കഴിഞ്ഞു: ഇത് ഉടൻ അടുത്തയാളിലേക്ക് പോകാം, അതിനാൽ ആദ്യം ഇതിൽ തീരുമാനമെടുക്കുക.'],
      [])] }
  },
  howto: [], allow: {}
};
