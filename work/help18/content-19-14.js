// Drop 19.14 Help content: several barcodes per item.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    item: { add: [E(
      ['The item has more than one barcode', 'Enter the main Barcode, and any more under Other barcodes, separated by commas: a box, a pack, the maker\'s new code. Scanning any of them finds the item, at the store and at the counter. A barcode can belong to one item only: the save says which item already has it.'],
      ['वस्तु के एक से ज़्यादा बारकोड हैं', 'मुख्य बारकोड भरें, और बाकी अन्य बारकोड में अल्पविराम से अलग करके: डिब्बा, पैक, निर्माता का नया कोड। इनमें से किसी को भी स्कैन करने पर वस्तु मिलती है, स्टोर पर और काउंटर पर। एक बारकोड केवल एक वस्तु का हो सकता है: सहेजते समय बताया जाता है कि वह किस वस्तु पर पहले से है।'],
      ['ഇനത്തിന് ഒന്നിലധികം ബാർകോഡുകളുണ്ട്', 'പ്രധാന ബാർകോഡ് നൽകുക, ബാക്കിയുള്ളവ മറ്റ് ബാർകോഡുകളിൽ കോമയിട്ട് വേർതിരിച്ച്: പെട്ടി, പായ്ക്ക്, നിർമ്മാതാവിന്റെ പുതിയ കോഡ്. ഇവയിൽ ഏത് സ്കാൻ ചെയ്താലും ഇനം കിട്ടും, സ്റ്റോറിലും കൗണ്ടറിലും. ഒരു ബാർകോഡ് ഒരു ഇനത്തിന് മാത്രം: അത് ഇതിനകം ഏത് ഇനത്തിലാണെന്ന് സേവ് ചെയ്യുമ്പോൾ പറയും.'],
      [])] }
  },
  howto: [], allow: {}
};
