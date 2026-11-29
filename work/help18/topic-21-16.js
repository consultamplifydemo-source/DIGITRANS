// Drop 21.16 Help topic: collections and policies.
module.exports = [{
  id: 'collections', g: 'accounts', tiles: ['collections'], icon: 'request_page', pages: ['collections', 'loanCollect'], by: ['ops.collection_note.create', 'fin.borrowing_txn.create'], rel: ['borrowings'],
  en: { t: 'Collections and policies', kw: 'loan given recovery collection overdue days past due dpd bucket promise to pay follow up insurance policy renewal premium commission',
    sum: 'Loans given, by how late they are, with calls, promises and collections; and a register of insurance policies with renewal reminders.',
    steps: [
      ['See what is late', 'Loans to collect shows every active loan given by days past due (not due, 1–30, 31–60, 61–90, over 90), the latest first, with what is overdue.'],
      ['Follow up', 'Open a loan and tap Note a call or promise. A promise needs the day and the amount; a new promise replaces an open one.'],
      ['Record money collected', 'Tap Money collected with the principal and interest: a draft loan entry that Accounts posts, as any loan entry. A promise is kept when that much is posted by its day; otherwise the night marks it broken.'],
      ['Keep the policies', 'Under Policies, tap Add a policy: policyholder, insurer and number, kind, premium, sum insured, our commission and the renewal day. Renew makes next year\'s policy; you are told before the renewal day.']
    ],
    ifs: [
      ['Money collected is missing', 'It shows to Accounts, and not while another entry of the loan waits to be posted.', ['loanCollect:lend.collect', 'loanCollect:lend.add_note', '*right']],
      ['Where the loans come from', 'Loans given are made under Loans (given) and approved there; this screen follows them up.'],
      ['When renewals are told', 'The days ahead are in Settings › payments; each renewal day is told once to the people who keep the policies.', ['collections:lend.new_policy']]
    ],
    tips: ['Note every call: the latest note shows beside the loan for whoever calls next.'] },
  hi: { t: 'वसूली और पॉलिसी', kw: 'दिया ऋण वसूली बकाया देर के दिन dpd वादा फ़ॉलो-अप बीमा पॉलिसी नवीनीकरण प्रीमियम कमीशन',
    sum: 'दिए ऋण, कितनी देर के हिसाब से, कॉल, वादे और वसूली के साथ; और बीमा पॉलिसियों का रजिस्टर नवीनीकरण याद के साथ।',
    steps: [
      ['क्या देर है देखें', 'वसूली वाले ऋण हर चालू दिया ऋण देर के दिनों से दिखाता है (बकाया नहीं, 1–30, 31–60, 61–90, 90 से ज़्यादा), सबसे देर वाला पहले, बकाया के साथ।'],
      ['फ़ॉलो-अप', 'ऋण खोलें और कॉल या वादा दर्ज करें दबाएँ। वादे में दिन और राशि चाहिए; नया वादा खुले वादे की जगह लेता है।'],
      ['मिला पैसा दर्ज करें', 'मूलधन और ब्याज के साथ पैसा मिला दबाएँ: एक ड्राफ़्ट ऋण प्रविष्टि जिसे लेखा विभाग पोस्ट करता है। उसके दिन तक उतना पोस्ट हो तो वादा निभाया; नहीं तो रात उसे टूटा मानती है।'],
      ['पॉलिसी रखें', 'पॉलिसी में पॉलिसी जोड़ें दबाएँ: पॉलिसीधारक, बीमा कंपनी और नंबर, प्रकार, प्रीमियम, बीमा राशि, हमारा कमीशन और नवीनीकरण दिन। नवीनीकरण करें अगले साल की पॉलिसी बनाता है; नवीनीकरण से पहले बताया जाता है।']
    ],
    ifs: [
      ['पैसा मिला नहीं दिख रहा', 'यह लेखा विभाग को दिखता है, और तब नहीं जब ऋण की कोई और प्रविष्टि पोस्ट होने बाकी हो।'],
      ['ऋण कहाँ से आते हैं', 'दिए ऋण ऋण (दिए) में बनते और मंज़ूर होते हैं; यह स्क्रीन उनकी वसूली देखती है।'],
      ['नवीनीकरण कब बताया जाता है', 'कितने दिन पहले, यह सेटिंग्स › भुगतान में है; हर नवीनीकरण दिन पॉलिसी रखने वालों को एक बार बताया जाता है।']
    ],
    tips: ['हर कॉल दर्ज करें: अगला कॉल करने वाले को ऋण के पास आखिरी नोट दिखता है।'] },
  ml: { t: 'പിരിവും പോളിസികളും', kw: 'നൽകിയ വായ്പ പിരിവ് കുടിശ്ശിക വൈകിയ ദിവസങ്ങൾ dpd വാഗ്ദാനം ഫോളോ-അപ്പ് ഇൻഷുറൻസ് പോളിസി പുതുക്കൽ പ്രീമിയം കമ്മീഷൻ',
    sum: 'നൽകിയ വായ്പകൾ, എത്ര വൈകി എന്ന ക്രമത്തിൽ, കോളുകളും വാഗ്ദാനങ്ങളും പിരിവുമായി; പുതുക്കൽ ഓർമ്മപ്പെടുത്തലോടെ ഇൻഷുറൻസ് പോളിസികളുടെ രജിസ്റ്ററും.',
    steps: [
      ['വൈകിയത് കാണുക', 'പിരിക്കാനുള്ള വായ്പകൾ എല്ലാ സജീവ നൽകിയ വായ്പയും വൈകിയ ദിവസം അനുസരിച്ച് കാണിക്കും (കുടിശ്ശികയില്ല, 1–30, 31–60, 61–90, 90-ലധികം), ഏറ്റവും വൈകിയത് ആദ്യം, കുടിശ്ശികയോടെ.'],
      ['ഫോളോ-അപ്പ്', 'വായ്പ തുറന്ന് കോൾ അല്ലെങ്കിൽ വാഗ്ദാനം രേഖപ്പെടുത്തുക അമർത്തുക. വാഗ്ദാനത്തിന് ദിവസവും തുകയും വേണം; പുതിയ വാഗ്ദാനം തുറന്നതിന് പകരമാകും.'],
      ['കിട്ടിയ പണം രേഖപ്പെടുത്തുക', 'മുതലും പലിശയുമായി പണം കിട്ടി അമർത്തുക: അക്കൗണ്ട്സ് പോസ്റ്റ് ചെയ്യുന്ന ഒരു ഡ്രാഫ്റ്റ് വായ്പാ എൻട്രി. ആ ദിവസത്തിനകം അത്രയും പോസ്റ്റ് ചെയ്താൽ വാഗ്ദാനം പാലിച്ചു; ഇല്ലെങ്കിൽ രാത്രി ലംഘിച്ചതായി രേഖപ്പെടുത്തും.'],
      ['പോളിസികൾ സൂക്ഷിക്കുക', 'പോളിസികൾ എന്നതിൽ പോളിസി ചേർക്കുക അമർത്തുക: പോളിസി ഉടമ, ഇൻഷുററും നമ്പറും, തരം, പ്രീമിയം, ഇൻഷുർ തുക, നമ്മുടെ കമ്മീഷൻ, പുതുക്കൽ ദിവസം. പുതുക്കുക അടുത്ത വർഷത്തെ പോളിസി ഉണ്ടാക്കും; പുതുക്കൽ ദിവസത്തിന് മുമ്പ് അറിയിക്കും.']
    ],
    ifs: [
      ['പണം കിട്ടി കാണുന്നില്ല', 'അക്കൗണ്ട്സിന് കാണും, വായ്പയുടെ മറ്റൊരു എൻട്രി പോസ്റ്റ് ചെയ്യാൻ കാത്തിരിക്കുമ്പോൾ കാണില്ല.'],
      ['വായ്പകൾ എവിടെ നിന്ന്', 'നൽകിയ വായ്പകൾ വായ്പകൾ (നൽകിയത്) എന്നതിൽ ഉണ്ടാക്കി അംഗീകരിക്കും; ഈ സ്ക്രീൻ അവ പിന്തുടരും.'],
      ['പുതുക്കൽ എപ്പോൾ അറിയിക്കും', 'എത്ര ദിവസം മുമ്പ് എന്നത് സെറ്റിംഗ്സ് › പേയ്മെന്റുകളിൽ; ഓരോ പുതുക്കൽ ദിവസവും പോളിസി സൂക്ഷിക്കുന്നവരെ ഒരിക്കൽ അറിയിക്കും.']
    ],
    tips: ['ഓരോ കോളും രേഖപ്പെടുത്തുക: അടുത്തയാൾ വിളിക്കുമ്പോൾ വായ്പയ്ക്ക് അടുത്ത് അവസാന കുറിപ്പ് കാണും.'] }
}];
