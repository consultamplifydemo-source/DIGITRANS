// Drop 19.60 Help content: items to reorder on the Stock list.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    stock: { add: [E(
      ['Which items need buying again', 'On Stock, tap To reorder: only items whose stock in every place together has fallen to their reorder level stay, each marked Reorder: 15 of 20 (what there is, and the level). An item kept in two stores is low only when both together are low. Ask to buy from Stock alerts, or make a request.'],
      ['कौन-से आइटम फिर खरीदने हैं', 'स्टॉक में फिर से मँगाना है दबाएँ: केवल वे आइटम रहते हैं जिनका सब जगहों का कुल स्टॉक उनके फिर से मँगाने के स्तर तक गिर गया है, हर एक पर फिर मँगाएँ: 20 में से 15 (जो है, और स्तर)। दो स्टोर में रखा आइटम तभी कम है जब दोनों मिलाकर कम हों। स्टॉक चेतावनी से खरीदने को कहें, या अनुरोध बनाएँ।'],
      ['ഏതൊക്കെ ഇനങ്ങൾ വീണ്ടും വാങ്ങണം', 'സ്റ്റോക്ക് എന്നതിൽ വീണ്ടും വാങ്ങേണ്ടത് അമർത്തുക: എല്ലാ സ്ഥലങ്ങളിലും ചേർത്തുള്ള സ്റ്റോക്ക് അവയുടെ റീഓർഡർ നിലയിലേക്ക് താഴ്ന്ന ഇനങ്ങൾ മാത്രം, ഓരോന്നിലും വീണ്ടും വാങ്ങുക: 20-ൽ 15 (ഉള്ളതും നിലയും) എന്ന് കാണും. രണ്ട് സ്റ്റോറിലുള്ള ഇനം രണ്ടും ചേർന്ന് കുറയുമ്പോൾ മാത്രമേ കുറവാകൂ. സ്റ്റോക്ക് അലേർട്ടുകളിൽ നിന്ന് വാങ്ങാൻ ആവശ്യപ്പെടുക, അല്ലെങ്കിൽ അഭ്യർത്ഥന ഉണ്ടാക്കുക.'],
      [])] }
  },
  howto: [], allow: {}
};
