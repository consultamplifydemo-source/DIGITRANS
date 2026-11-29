// Drop 19.54 Help content: who changed a setting.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    settings: { add: [E(
      ['Who changed a setting', 'A setting someone here has changed shows who changed it last and when. Tick Only the ones changed here to see just those: the rest still have the values DigiTrans set up. The edit log has every change with the value before and after.'],
      ['सेटिंग किसने बदली', 'जिस सेटिंग को यहाँ किसी ने बदला है उस पर दिखता है कि आख़िरी बार किसने और कब बदली। केवल वही देखने के लिए केवल यहाँ बदली गई पर टिक करें: बाकी में अभी भी DigiTrans के रखे मान हैं। संपादन लॉग में हर बदलाव पहले और बाद के मान के साथ है।'],
      ['ഒരു ക്രമീകരണം ആരാണ് മാറ്റിയത്', 'ഇവിടെ ആരെങ്കിലും മാറ്റിയ ക്രമീകരണത്തിൽ അവസാനം ആര്, എപ്പോൾ മാറ്റി എന്ന് കാണും. അവ മാത്രം കാണാൻ ഇവിടെ മാറ്റിയവ മാത്രം എന്നതിൽ ടിക്ക് ചെയ്യുക: ബാക്കിയുള്ളവയിൽ DigiTrans സജ്ജമാക്കിയ മൂല്യങ്ങൾ തന്നെ. എഡിറ്റ് ലോഗിൽ ഓരോ മാറ്റവും മുമ്പും ശേഷവുമുള്ള മൂല്യത്തോടെ ഉണ്ട്.'],
      ['settings:settings.only_changed'])] }
  },
  howto: [], allow: {}
};
