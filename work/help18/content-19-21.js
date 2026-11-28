// Drop 19.21 Help content: confirming a delivery with the signed challan.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    deliver: { add: [E(
      ['Did the goods reach the customer?', 'Deliveries sent are listed under Sent, to confirm delivered. When the goods reach the customer, tap Delivered, enter who received them and the day, and attach a photo of the challan they signed. The delivery is then shown as delivered for a week here, and the photo can be opened again by sales. A delivery cannot be confirmed before the day it was sent, or twice.'],
      ['क्या सामान ग्राहक तक पहुँचा?', 'भेजी गई डिलीवरी भेजा गया, पहुँच की पुष्टि करें में दिखती हैं। जब सामान ग्राहक तक पहुँचे, पहुँच गया दबाएँ, किसने लिया और दिन भरें, और उनके हस्ताक्षर वाले चालान की फ़ोटो लगाएँ। फिर डिलीवरी यहाँ एक हफ़्ते पहुँची हुई दिखती है, और बिक्री वाले फ़ोटो फिर खोल सकते हैं। डिलीवरी भेजने के दिन से पहले, या दो बार पुष्टि नहीं की जा सकती।'],
      ['സാധനങ്ങൾ ഉപഭോക്താവിന് എത്തിയോ?', 'അയച്ച ഡെലിവറികൾ അയച്ചു, എത്തിയെന്ന് ഉറപ്പാക്കുക എന്നതിൽ കാണാം. സാധനങ്ങൾ ഉപഭോക്താവിന് എത്തിയാൽ, എത്തി അമർത്തി, ആര് സ്വീകരിച്ചു എന്നും ദിവസവും നൽകി, അവർ ഒപ്പിട്ട ചലാന്റെ ഫോട്ടോ ചേർക്കുക. പിന്നെ ഡെലിവറി ഇവിടെ ഒരാഴ്ച എത്തിച്ചതായി കാണും, വിൽപന വിഭാഗത്തിന് ഫോട്ടോ വീണ്ടും തുറക്കാം. അയച്ച ദിവസത്തിന് മുമ്പോ രണ്ടുതവണയോ ഉറപ്പാക്കാനാവില്ല.'],
      [])] }
  },
  howto: [
    ['h_pod', 'deliver', 'Did the goods reach the customer?', 'How do I record that the customer received the goods?', 'delivered received proof pod signed challan photo',
      'ग्राहक को सामान मिल गया, यह कैसे दर्ज करूँ?', 'पहुँच गया चालान फ़ोटो', 'ഉപഭോക്താവിന് സാധനം കിട്ടിയെന്ന് എങ്ങനെ രേഖപ്പെടുത്താം?', 'എത്തി ചലാൻ ഫോട്ടോ']
  ],
  allow: {}
};
