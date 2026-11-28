// Drop 19.25 Help content: changing selling prices together.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    item: { add: [E(
      ['Changing many prices at once', 'On Items, Change prices raises or lowers the selling rate of every active item in a category (or every category) by a percentage, rounded to ₹1, ₹5, ₹10 or to the paisa. See the new prices first: an item whose new rate would fall below its lowest price, or whose rate with GST would pass its MRP, is left as it is and listed with the reason. Then Change these prices. Only people who keep the price list see the button; the change is in the edit log.'],
      ['एक साथ कई दाम बदलना', 'सामान पर, दाम बदलें किसी श्रेणी (या हर श्रेणी) के हर चालू सामान का बिक्री दाम प्रतिशत से बढ़ाता या घटाता है, ₹1, ₹5, ₹10 या पैसे तक गोल करके। पहले नए दाम देखें: जिस सामान का नया दाम उसके न्यूनतम दाम से कम हो, या GST सहित MRP से ज़्यादा हो, वह वैसा ही छोड़ा जाता है और कारण के साथ दिखता है। फिर ये दाम बदलें। बटन केवल मूल्य सूची रखने वालों को दिखता है; बदलाव बदलाव लॉग में रहता है।'],
      ['ഒരുമിച്ച് പല വിലകൾ മാറ്റൽ', 'ഇനങ്ങളിൽ, വില മാറ്റുക ഒരു വിഭാഗത്തിലെ (അല്ലെങ്കിൽ എല്ലാ വിഭാഗങ്ങളിലെയും) സജീവമായ ഓരോ ഇനത്തിന്റെയും വിൽപന നിരക്ക് ഒരു ശതമാനം കൂട്ടുകയോ കുറയ്ക്കുകയോ ചെയ്യും, ₹1, ₹5, ₹10 അല്ലെങ്കിൽ പൈസ വരെ റൗണ്ട് ചെയ്ത്. ആദ്യം പുതിയ വിലകൾ കാണുക: പുതിയ നിരക്ക് ഏറ്റവും കുറഞ്ഞ വിലയ്ക്ക് താഴെയോ GST ചേർത്ത് MRP-ക്ക് മുകളിലോ ആകുന്ന ഇനം അതുപോലെ വിട്ട് കാരണം സഹിതം കാണിക്കും. പിന്നെ ഈ വിലകൾ മാറ്റുക. വില പട്ടിക സൂക്ഷിക്കുന്നവർക്ക് മാത്രമേ ബട്ടൺ കാണൂ; മാറ്റം എഡിറ്റ് ലോഗിലുണ്ടാകും.'],
      ['items:rp.apply'])] }
  },
  howto: [
    ['h_reprice', 'item', 'Changing many prices at once', 'How do I raise all prices by a few per cent?', 'price increase decrease percent all items category bulk rate change',
      'सारे दाम कुछ प्रतिशत कैसे बढ़ाऊँ?', 'दाम बढ़ाएँ प्रतिशत सामान', 'എല്ലാ വിലകളും കുറച്ച് ശതമാനം എങ്ങനെ കൂട്ടാം?', 'വില കൂട്ടുക ശതമാനം ഇനങ്ങൾ']
  ],
  allow: {}
};
