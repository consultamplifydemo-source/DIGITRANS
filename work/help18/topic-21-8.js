// Drop 21.8 Help topic: patients.
module.exports = [{
  id: 'patients', g: 'sales', tiles: ['patients'], icon: 'clinical_notes', pages: ['patients', 'patientView', 'visitForm', 'rxPrint'], by: ['ops.patient_visit.create'], rel: ['appointments'],
  en: { t: 'Patients', kw: 'patient clinic hospital doctor nurse visit consultation vitals blood pressure diagnosis prescription medicine allergy history record',
    sum: 'Each patient\'s record and visits: vitals, notes, diagnosis and a printable prescription, kept sealed for doctors and nurses only.',
    steps: [
      ['Add the patient', 'Tap Add a patient and pick them from the customers: sex, date of birth, blood group, allergies and long-term conditions.'],
      ['Start the visit', 'From Today\'s appointments tap Start the visit, or open the patient and tap New visit. A customer who walks in becomes a patient with the visit.'],
      ['Write it up', 'Fill the vitals and what they came with; the doctor adds notes, the diagnosis and each medicine with how to take it and for how many days. Save as you go.'],
      ['Close and print', 'Tap Save and close the visit (a diagnosis is needed), then Print the prescription. History lists every visit, newest first.']
    ],
    ifs: [
      ['Who can see these records?', 'Only people with the Doctor or Nurse job role (and the Super admins). The values are sealed: the sheet and the edit log never hold them in plain text.'],
      ['A closed visit has a mistake', 'A closed visit cannot be changed; start a new visit with the correction.', ['visitForm:pat.close_visit', 'visitForm:pat.add_medicine', 'visitForm:pat.save_visit']],
      ['Start the visit is missing for an appointment', 'Today\'s appointments show when appointments are on; one already visited shows Done.', ['patients:pat.start', 'patients:pat.new', '*right']],
      ['The allergy warning', 'An allergy on the record shows in red on the patient, the visit and the prescription.', ['patientView:pat.new_visit', 'patientView:pat.edit']]
    ],
    tips: ['Give the Doctor and Nurse job roles only to the people who treat patients.'] },
  hi: { t: 'मरीज़', kw: 'मरीज़ क्लिनिक अस्पताल डॉक्टर नर्स विज़िट परामर्श जाँच ब्लड प्रेशर निदान पर्चा दवा एलर्जी इतिहास रिकॉर्ड',
    sum: 'हर मरीज़ का रिकॉर्ड और विज़िट: जाँच, नोट, निदान और प्रिंट होने वाला पर्चा, सिर्फ़ डॉक्टर और नर्स के लिए सील।',
    steps: [
      ['मरीज़ जोड़ें', 'मरीज़ जोड़ें दबाएँ और ग्राहकों में से चुनें: लिंग, जन्म तिथि, ब्लड ग्रुप, एलर्जी और लंबी बीमारियाँ।'],
      ['विज़िट शुरू करें', 'आज के अपॉइंटमेंट से विज़िट शुरू करें दबाएँ, या मरीज़ खोलकर नई विज़िट। सीधे आया ग्राहक विज़िट के साथ मरीज़ बन जाता है।'],
      ['लिखें', 'जाँच और किस तकलीफ़ से आए भरें; डॉक्टर नोट, निदान और हर दवा, कैसे लें और कितने दिन, जोड़ते हैं। बीच-बीच में सहेजें।'],
      ['बंद करें और प्रिंट', 'सहेजें और विज़िट बंद करें दबाएँ (निदान चाहिए), फिर पर्चा प्रिंट करें। इतिहास हर विज़िट, नई पहले, दिखाता है।']
    ],
    ifs: [
      ['ये रिकॉर्ड कौन देख सकता है?', 'सिर्फ़ डॉक्टर या नर्स जॉब रोल वाले (और सुपर एडमिन)। मान सील हैं: शीट और एडिट लॉग में कभी सादे रूप में नहीं।'],
      ['बंद विज़िट में गलती है', 'बंद विज़िट बदली नहीं जा सकती; सुधार के साथ नई विज़िट शुरू करें।'],
      ['अपॉइंटमेंट के लिए विज़िट शुरू करें नहीं दिख रहा', 'अपॉइंटमेंट चालू हों तो आज के अपॉइंटमेंट दिखते हैं; जिसकी विज़िट हो चुकी वह पूरा दिखाता है।'],
      ['एलर्जी की चेतावनी', 'रिकॉर्ड पर एलर्जी मरीज़, विज़िट और पर्चे पर लाल में दिखती है।']
    ],
    tips: ['डॉक्टर और नर्स जॉब रोल सिर्फ़ इलाज करने वालों को दें।'] },
  ml: { t: 'രോഗികൾ', kw: 'രോഗി ക്ലിനിക് ആശുപത്രി ഡോക്ടർ നഴ്സ് പരിശോധന കൺസൾട്ടേഷൻ രക്തസമ്മർദ്ദം രോഗനിർണയം കുറിപ്പടി മരുന്ന് അലർജി ചരിത്രം രേഖ',
    sum: 'ഓരോ രോഗിയുടെയും രേഖയും പരിശോധനകളും: പ്രാഥമിക പരിശോധന, കുറിപ്പുകൾ, രോഗനിർണയം, പ്രിന്റ് ചെയ്യാവുന്ന കുറിപ്പടി, ഡോക്ടർമാർക്കും നഴ്സുമാർക്കും മാത്രം സീൽ ചെയ്ത്.',
    steps: [
      ['രോഗിയെ ചേർക്കുക', 'രോഗിയെ ചേർക്കുക അമർത്തി ഉപഭോക്താക്കളിൽ നിന്ന് തിരഞ്ഞെടുക്കുക: ലിംഗം, ജനനത്തീയതി, രക്ത ഗ്രൂപ്പ്, അലർജികൾ, ദീർഘകാല രോഗങ്ങൾ.'],
      ['പരിശോധന തുടങ്ങുക', 'ഇന്നത്തെ അപ്പോയിന്റ്മെന്റുകളിൽ നിന്ന് പരിശോധന തുടങ്ങുക അമർത്തുക, അല്ലെങ്കിൽ രോഗിയെ തുറന്ന് പുതിയ പരിശോധന. നേരിട്ട് വരുന്ന ഉപഭോക്താവ് പരിശോധനയോടെ രോഗിയാകും.'],
      ['എഴുതുക', 'പ്രാഥമിക പരിശോധനയും എന്ത് പ്രശ്നവുമായി വന്നു എന്നതും നൽകുക; ഡോക്ടർ കുറിപ്പുകൾ, രോഗനിർണയം, ഓരോ മരുന്നും എങ്ങനെ കഴിക്കണം, എത്ര ദിവസം എന്നിവ ചേർക്കും. ഇടയ്ക്ക് സേവ് ചെയ്യുക.'],
      ['അവസാനിപ്പിച്ച് പ്രിന്റ്', 'സേവ് ചെയ്ത് പരിശോധന അവസാനിപ്പിക്കുക അമർത്തുക (രോഗനിർണയം വേണം), പിന്നെ കുറിപ്പടി പ്രിന്റ് ചെയ്യുക. ചരിത്രം എല്ലാ പരിശോധനയും, പുതിയത് ആദ്യം, കാണിക്കും.']
    ],
    ifs: [
      ['ഈ രേഖകൾ ആർക്ക് കാണാം?', 'ഡോക്ടർ അല്ലെങ്കിൽ നഴ്സ് ജോബ് റോൾ ഉള്ളവർക്ക് മാത്രം (സൂപ്പർ അഡ്മിൻമാർക്കും). മൂല്യങ്ങൾ സീൽ ചെയ്തതാണ്: ഷീറ്റിലും എഡിറ്റ് ലോഗിലും ഒരിക്കലും വായിക്കാവുന്ന രൂപത്തിലില്ല.'],
      ['അവസാനിപ്പിച്ച പരിശോധനയിൽ തെറ്റുണ്ട്', 'അവസാനിപ്പിച്ച പരിശോധന മാറ്റാനാകില്ല; തിരുത്തോടെ പുതിയ പരിശോധന തുടങ്ങുക.'],
      ['അപ്പോയിന്റ്മെന്റിന് പരിശോധന തുടങ്ങുക കാണുന്നില്ല', 'അപ്പോയിന്റ്മെന്റുകൾ ഓണാണെങ്കിൽ ഇന്നത്തേത് കാണും; പരിശോധന കഴിഞ്ഞത് പൂർത്തിയായി എന്ന് കാണിക്കും.'],
      ['അലർജി മുന്നറിയിപ്പ്', 'രേഖയിലെ അലർജി രോഗിയിലും പരിശോധനയിലും കുറിപ്പടിയിലും ചുവപ്പിൽ കാണിക്കും.']
    ],
    tips: ['ഡോക്ടർ, നഴ്സ് ജോബ് റോളുകൾ ചികിത്സിക്കുന്നവർക്ക് മാത്രം നൽകുക.'] }
}];
