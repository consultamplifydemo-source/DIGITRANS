// Drop 19.45 Help content: telling the customer the goods are on the way.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    deliver: { add: [E(
      ['Telling the customer the goods are on the way', 'Beside each delivery under Sent, to confirm delivered, the chat button opens WhatsApp with a message to the customer: the challan number, the order and the vehicle. It shows when the customer has a mobile number. Check it and send it from WhatsApp.'],
      ['ग्राहक को बताना कि सामान रास्ते में है', 'भेजा गया, पहुँच की पुष्टि करें में हर डिलीवरी के पास चैट बटन ग्राहक के लिए संदेश के साथ WhatsApp खोलता है: चालान नंबर, ऑर्डर और वाहन। यह तब दिखता है जब ग्राहक का मोबाइल नंबर हो। जाँचें और WhatsApp से भेजें।'],
      ['സാധനങ്ങൾ വഴിയിലാണെന്ന് ഉപഭോക്താവിനെ അറിയിക്കൽ', 'അയച്ചു, എത്തിയെന്ന് ഉറപ്പാക്കുക എന്നതിലെ ഓരോ ഡെലിവറിക്കും അടുത്തുള്ള ചാറ്റ് ബട്ടൺ ഉപഭോക്താവിനുള്ള സന്ദേശവുമായി WhatsApp തുറക്കും: ചലാൻ നമ്പർ, ഓർഡർ, വാഹനം. ഉപഭോക്താവിന് മൊബൈൽ നമ്പറുള്ളപ്പോൾ ഇത് കാണും. പരിശോധിച്ച് WhatsApp-ൽ നിന്ന് അയയ്ക്കുക.'],
      [])] }
  },
  howto: [], allow: {}
};
