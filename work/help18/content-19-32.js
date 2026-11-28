// Drop 19.32 Help content: approving several at once.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    approve: { add: [E(
      ['Approving several at once', 'When more than one request waits, each has a tick box: tick the ones you are happy with and tap Approve the ticked. They are approved one after another, each with the same checks as its own Approve button and with any comment you typed under it. If one cannot be approved, the rest stop and the reason is shown. Rejecting and sending back are still done one at a time.'],
      ['एक साथ कई स्वीकृत करना', 'जब एक से अधिक अनुरोध प्रतीक्षा में हों, हर एक पर टिक बॉक्स होता है: जिनसे आप संतुष्ट हैं उन्हें टिक करें और टिक किए गए स्वीकृत करें दबाएँ। वे एक के बाद एक स्वीकृत होते हैं, हर एक अपने स्वीकृत बटन जैसी जाँच के साथ और नीचे लिखी टिप्पणी के साथ। अगर कोई स्वीकृत न हो सके, बाकी रुक जाते हैं और कारण दिखता है। अस्वीकार करना और वापस भेजना अब भी एक-एक करके होता है।'],
      ['ഒരുമിച്ച് പലതും അംഗീകരിക്കൽ', 'ഒന്നിലധികം അഭ്യർത്ഥനകൾ കാത്തിരിക്കുമ്പോൾ, ഓരോന്നിനും ടിക്ക് ബോക്സുണ്ട്: തൃപ്തിയുള്ളവ ടിക്ക് ചെയ്ത് ടിക്ക് ചെയ്തവ അംഗീകരിക്കുക അമർത്തുക. അവ ഒന്നിനുപിറകെ ഒന്നായി അംഗീകരിക്കും, ഓരോന്നും സ്വന്തം അംഗീകരിക്കുക ബട്ടണിലെ അതേ പരിശോധനകളോടെയും താഴെ എഴുതിയ അഭിപ്രായത്തോടെയും. ഒന്ന് അംഗീകരിക്കാനായില്ലെങ്കിൽ ബാക്കിയുള്ളവ നിർത്തി കാരണം കാണിക്കും. നിരസിക്കലും തിരിച്ചയയ്ക്കലും ഇപ്പോഴും ഓരോന്നായാണ്.'],
      ['approvals:ap.bulk', 'approvals:ap.tick'])] }
  },
  howto: [], allow: {}
};
