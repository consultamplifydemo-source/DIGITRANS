// Drop 20.1 Help content: job descriptions, KRAs and KPIs on designations.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    org_chart: { add: [E(
      ['Writing a job description and KRAs', 'On Designations, the page button opens the designation\'s job description. HR taps Edit: why the job exists, what it does (one on each line), qualification, experience, skills, and its key result areas (KRAs), each with a weight and the KPIs that measure it (a target, a unit and whether higher or lower is better). The weights must make 100%; the editor adds them up as you type. A KRA taken off is kept for past reviews. Leave the KRAs out to review the job by one overall rating. Edit shows for people who may change designations.'],
      ['कार्य विवरण और KRA लिखना', 'पदनाम में पन्ने वाला बटन पदनाम का कार्य विवरण खोलता है। HR संपादित करें दबाता है: यह काम क्यों है, क्या करता है (हर पंक्ति में एक), योग्यता, अनुभव, कौशल, और इसके मुख्य परिणाम क्षेत्र (KRA), हर एक का भार और उसे मापने वाले KPI (लक्ष्य, इकाई और ज़्यादा या कम बेहतर)। भार मिलाकर 100% हों; लिखते समय संपादक जोड़ता जाता है। हटाया गया KRA पिछली समीक्षाओं के लिए रखा जाता है। एक कुल रेटिंग से समीक्षा करनी हो तो KRA छोड़ दें। संपादित करें पदनाम बदल सकने वालों को दिखता है।'],
      ['ജോലി വിവരണവും KRA-കളും എഴുതൽ', 'ഡെസിഗ്നേഷനുകൾ എന്നതിലെ പേജ് ബട്ടൺ ഡെസിഗ്നേഷന്റെ ജോലി വിവരണം തുറക്കും. HR എഡിറ്റ് അമർത്തുന്നു: ഈ ജോലി എന്തിന്, ചെയ്യുന്നത് (ഓരോ വരിയിലും ഒന്ന്), യോഗ്യത, പരിചയം, കഴിവുകൾ, പ്രധാന ഫല മേഖലകൾ (KRA), ഓരോന്നിനും ഭാരവും അളക്കുന്ന KPI-കളും (ലക്ഷ്യം, യൂണിറ്റ്, കൂടുതലോ കുറവോ മെച്ചം). ഭാരങ്ങൾ ചേർന്ന് 100% ആകണം; ടൈപ്പ് ചെയ്യുമ്പോൾ എഡിറ്റർ കൂട്ടിക്കാണിക്കും. നീക്കിയ KRA പഴയ വിലയിരുത്തലുകൾക്കായി സൂക്ഷിക്കും. ഒരു മൊത്തം റേറ്റിംഗ് കൊണ്ട് വിലയിരുത്താൻ KRA-കൾ ഒഴിവാക്കുക. ഡെസിഗ്നേഷനുകൾ മാറ്റാൻ കഴിയുന്നവർക്ക് എഡിറ്റ് കാണും.'],
      ['jdView:jd.edit'])] },
    my_profile: { add: [E(
      ['What is expected of me', 'My job on My profile shows your designation\'s job description and its KRAs with their weights and KPIs: what your reviews will look at. Ask HR if it is missing or out of date.'],
      ['मुझसे क्या अपेक्षा है', 'मेरी प्रोफ़ाइल में मेरा काम आपके पदनाम का कार्य विवरण और उसके KRA उनके भार और KPI के साथ दिखाता है: आपकी समीक्षा इन्हीं को देखेगी। न हो या पुराना हो तो HR से कहें।'],
      ['എന്നിൽ നിന്ന് പ്രതീക്ഷിക്കുന്നത്', 'എന്റെ പ്രൊഫൈലിലെ എന്റെ ജോലി നിങ്ങളുടെ ഡെസിഗ്നേഷന്റെ ജോലി വിവരണവും KRA-കളും അവയുടെ ഭാരവും KPI-കളും സഹിതം കാണിക്കും: നിങ്ങളുടെ വിലയിരുത്തലുകൾ നോക്കുന്നത് ഇവയാണ്. ഇല്ലെങ്കിലോ പഴയതാണെങ്കിലോ HR-നോട് പറയുക.'],
      [])] }
  },
  howto: [], allow: {}
};
