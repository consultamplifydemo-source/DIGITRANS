// Drop 19.3 Help content: serial numbers on the bill and the delivery challan.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    serials: { add: [E(
      ['Where the serial numbers are printed', 'The bill lists the serial numbers of each line under the item, on screen, on its PDF and on the counter receipt; the delivery challan prints S/N for each piece. A bill shows only the pieces of its own deliveries: when an order is billed in parts, each bill lists its own.'],
      ['सीरियल नंबर कहाँ छपते हैं', 'बिल में हर पंक्ति के सीरियल नंबर वस्तु के नीचे आते हैं, स्क्रीन पर, उसकी PDF में और काउंटर की रसीद पर; डिलीवरी चालान में हर नग के लिए S/N छपता है। बिल में केवल उसकी अपनी डिलीवरी के नग आते हैं: जब ऑर्डर का बिल हिस्सों में बनता है, हर बिल अपने नग दिखाता है।'],
      ['സീരിയൽ നമ്പറുകൾ എവിടെ അച്ചടിക്കുന്നു', 'ബില്ലിൽ ഓരോ വരിയുടെയും സീരിയൽ നമ്പറുകൾ ഇനത്തിന് താഴെ വരും, സ്ക്രീനിലും അതിന്റെ PDF-ലും കൗണ്ടർ രസീതിലും; ഡെലിവറി ചലാനിൽ ഓരോ എണ്ണത്തിനും S/N അച്ചടിക്കും. ഒരു ബില്ലിൽ അതിന്റെ സ്വന്തം ഡെലിവറികളിലെ എണ്ണങ്ങൾ മാത്രമേ കാണൂ: ഓർഡർ ഭാഗങ്ങളായി ബിൽ ചെയ്യുമ്പോൾ ഓരോ ബില്ലും സ്വന്തം എണ്ണങ്ങൾ കാണിക്കും.'],
      [])] }
  },
  howto: [],
  allow: {}
};
