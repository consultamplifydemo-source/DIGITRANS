// Drop 19.55 Help content: the customer's credit on the order.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    order: { add: [E(
      ['How much credit the customer has left', 'Once you pick the customer, the order shows their credit: the limit, what they owe and have on order, and what is left (and a shared limit when they have one), with any bills overdue. When this order goes over what is left, it says so: the order will wait for Accounts to release it. Nothing shows for a cash customer.'],
      ['ग्राहक का कितना उधार बाकी है', 'ग्राहक चुनते ही ऑर्डर पर उनका उधार दिखता है: सीमा, उन पर बकाया और ऑर्डर पर, और कितना बाकी है (साझा सीमा हो तो वह भी), और समय पार बिल। जब यह ऑर्डर बाकी से ज़्यादा हो, तो यह बताता है: ऑर्डर लेखा के छोड़ने तक रुकेगा। नकद ग्राहक के लिए कुछ नहीं दिखता।'],
      ['ഉപഭോക്താവിന് എത്ര ക്രെഡിറ്റ് ബാക്കിയുണ്ട്', 'ഉപഭോക്താവിനെ തിരഞ്ഞെടുത്താലുടൻ ഓർഡറിൽ അവരുടെ ക്രെഡിറ്റ് കാണും: പരിധി, അവർ നൽകാനുള്ളതും ഓർഡറിലുള്ളതും, ബാക്കിയും (പങ്കിട്ട പരിധിയുണ്ടെങ്കിൽ അതും), കാലാവധി കഴിഞ്ഞ ബില്ലുകളും. ഈ ഓർഡർ ബാക്കിയെക്കാൾ കൂടുമ്പോൾ അത് പറയും: അക്കൗണ്ട്സ് വിട്ടുനൽകും വരെ ഓർഡർ കാത്തിരിക്കും. പണം നൽകുന്ന ഉപഭോക്താവിന് ഒന്നും കാണില്ല.'],
      [])] }
  },
  howto: [], allow: {}
};
