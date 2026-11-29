// Drop 21.9 Help topic: courses and students.
module.exports = [{
  id: 'courses', g: 'sales', tiles: ['courses'], icon: 'school', pages: ['courses', 'batchView', 'enrCert'], by: ['ops.enrolment.create', 'ops.class_attendance.create'], rel: ['order', 'collect'],
  en: { t: 'Courses and students', kw: 'course batch student enrolment admission fee instalment class attendance trainer tuition coaching institute certificate',
    sum: 'Courses and their batches, students enrolled with the fee in monthly parts billed as each falls due, attendance by class, and a certificate at the end.',
    steps: [
      ['Set up the course', 'Under Courses, tap Add a course: its name, the service the fee is billed as, the fee, how many monthly parts and how many classes.'],
      ['Start a batch', 'Under Batches, tap Start a batch: the course, a name, the start, the class days and time, the trainer and the places.'],
      ['Enrol students', 'Open the batch and tap Enrol a student: the student (a customer), the fee if it differs, and when the first part is due. A part due already is billed at once; each later one is billed the night it falls due, as a draft order.'],
      ['Mark the classes', 'Tap Mark a class, pick the day and tick who came. Each student shows how many classes they attended.'],
      ['Finish', 'Tap Completed for a student who finishes (Certificate prints theirs), or Left with a reason: the parts not yet billed are dropped.']
    ],
    ifs: [
      ['Enrol a student is missing', 'It shows while the batch is open and has a place left, to sales and the counter.', ['batchView:enr.enrol', '*right']],
      ['A fee does not divide evenly', 'The parts are equal to the paisa and the last one takes what is left, so they add up to the fee.'],
      ['A class was marked wrong', 'Mark the same day again: it replaces what was marked.', ['batchView:enr.mark']],
      ['Completed, Left or Certificate is missing', 'Completed and Left show for a student still enrolled; Certificate once they have completed.', ['batchView:enr.complete', 'batchView:enr.certificate', 'courses:enr.new_batch']]
    ],
    tips: ['People who enrol students are told each night the fee orders made, to confirm and bill them.'] },
  hi: { t: 'कोर्स और छात्र', kw: 'कोर्स बैच छात्र दाखिला प्रवेश फ़ीस किस्त कक्षा उपस्थिति प्रशिक्षक ट्यूशन कोचिंग संस्थान प्रमाणपत्र',
    sum: 'कोर्स और उनके बैच, मासिक किस्तों में फ़ीस के साथ दाखिल छात्र, हर किस्त अपने दिन बिल, कक्षा अनुसार उपस्थिति, और अंत में प्रमाणपत्र।',
    steps: [
      ['कोर्स बनाएँ', 'कोर्स में कोर्स जोड़ें दबाएँ: नाम, फ़ीस किस सेवा में बिल हो, फ़ीस, कितनी मासिक किस्तें और कितनी कक्षाएँ।'],
      ['बैच शुरू करें', 'बैच में बैच शुरू करें दबाएँ: कोर्स, नाम, शुरुआत, कक्षा के दिन और समय, प्रशिक्षक और सीटें।'],
      ['छात्र दाखिल करें', 'बैच खोलें और छात्र दाखिल करें दबाएँ: छात्र (एक ग्राहक), अलग हो तो फ़ीस, और पहली किस्त कब। जो किस्त बकाया है वह तुरंत बिल होती है; बाकी हर किस्त अपने दिन की रात ड्राफ़्ट ऑर्डर बनती है।'],
      ['कक्षाएँ दर्ज करें', 'कक्षा दर्ज करें दबाएँ, दिन चुनें और आए छात्रों पर टिक करें। हर छात्र की उपस्थित कक्षाएँ दिखती हैं।'],
      ['पूरा करें', 'पूरा करने वाले के लिए पूरा किया दबाएँ (प्रमाणपत्र उनका छापता है), या कारण के साथ छोड़ दिया: बिना बिल की किस्तें हट जाती हैं।']
    ],
    ifs: [
      ['छात्र दाखिल करें नहीं दिख रहा', 'यह बैच खुला हो और सीट बची हो तो बिक्री और काउंटर को दिखता है।'],
      ['फ़ीस बराबर नहीं बँटती', 'किस्तें पैसे तक बराबर होती हैं और आखिरी बचा हुआ लेती है, ताकि जोड़ फ़ीस के बराबर हो।'],
      ['कक्षा गलत दर्ज हुई', 'उसी दिन फिर दर्ज करें: पहले वाला बदल जाता है।'],
      ['पूरा किया, छोड़ दिया या प्रमाणपत्र नहीं दिख रहा', 'पूरा किया और छोड़ दिया दाखिल छात्र के लिए दिखते हैं; प्रमाणपत्र पूरा करने के बाद।']
    ],
    tips: ['छात्र दाखिल करने वालों को हर रात बने फ़ीस ऑर्डर बताए जाते हैं, ताकि वे पक्का करके बिल करें।'] },
  ml: { t: 'കോഴ്സുകളും വിദ്യാർത്ഥികളും', kw: 'കോഴ്സ് ബാച്ച് വിദ്യാർത്ഥി പ്രവേശനം അഡ്മിഷൻ ഫീസ് ഗഡു ക്ലാസ് ഹാജർ പരിശീലകൻ ട്യൂഷൻ കോച്ചിംഗ് സ്ഥാപനം സർട്ടിഫിക്കറ്റ്',
    sum: 'കോഴ്സുകളും ബാച്ചുകളും, മാസ ഗഡുക്കളായി ഫീസോടെ ചേർന്ന വിദ്യാർത്ഥികൾ, ഓരോ ഗഡുവും അതിന്റെ ദിവസം ബിൽ, ക്ലാസ് തിരിച്ച് ഹാജർ, അവസാനം സർട്ടിഫിക്കറ്റ്.',
    steps: [
      ['കോഴ്സ് ഉണ്ടാക്കുക', 'കോഴ്സുകൾ എന്നതിൽ കോഴ്സ് ചേർക്കുക അമർത്തുക: പേര്, ഫീസ് ബിൽ ചെയ്യുന്ന സേവനം, ഫീസ്, എത്ര മാസ ഗഡു, എത്ര ക്ലാസ്.'],
      ['ബാച്ച് തുടങ്ങുക', 'ബാച്ചുകൾ എന്നതിൽ ബാച്ച് തുടങ്ങുക അമർത്തുക: കോഴ്സ്, പേര്, തുടക്കം, ക്ലാസ് ദിവസങ്ങളും സമയവും, പരിശീലകൻ, സീറ്റുകൾ.'],
      ['വിദ്യാർത്ഥികളെ ചേർക്കുക', 'ബാച്ച് തുറന്ന് വിദ്യാർത്ഥിയെ ചേർക്കുക അമർത്തുക: വിദ്യാർത്ഥി (ഒരു ഉപഭോക്താവ്), വ്യത്യാസമുണ്ടെങ്കിൽ ഫീസ്, ആദ്യ ഗഡു എപ്പോൾ. ഇപ്പോൾ തന്നെ ആയ ഗഡു ഉടൻ ബിൽ ചെയ്യും; ബാക്കി ഓരോന്നും അതിന്റെ ദിവസം രാത്രി ഡ്രാഫ്റ്റ് ഓർഡറാകും.'],
      ['ക്ലാസുകൾ രേഖപ്പെടുത്തുക', 'ക്ലാസ് രേഖപ്പെടുത്തുക അമർത്തി ദിവസം തിരഞ്ഞെടുത്ത് വന്നവരെ ടിക്ക് ചെയ്യുക. ഓരോ വിദ്യാർത്ഥിയും എത്ര ക്ലാസിൽ വന്നു എന്ന് കാണിക്കും.'],
      ['അവസാനിപ്പിക്കുക', 'പൂർത്തിയാക്കിയവർക്ക് പൂർത്തിയാക്കി അമർത്തുക (സർട്ടിഫിക്കറ്റ് അവരുടേത് പ്രിന്റ് ചെയ്യും), അല്ലെങ്കിൽ കാരണം പറഞ്ഞ് നിർത്തി: ബിൽ ചെയ്യാത്ത ഗഡുക്കൾ ഒഴിവാകും.']
    ],
    ifs: [
      ['വിദ്യാർത്ഥിയെ ചേർക്കുക കാണുന്നില്ല', 'ബാച്ച് തുറന്നിരിക്കുകയും സീറ്റ് ബാക്കിയുണ്ടാവുകയും ചെയ്താൽ സെയിൽസിനും കൗണ്ടറിനും കാണും.'],
      ['ഫീസ് തുല്യമായി ഭാഗിക്കുന്നില്ല', 'ഗഡുക്കൾ പൈസ വരെ തുല്യമാണ്, ബാക്കി അവസാനത്തേതിൽ, ആകെ ഫീസിന് തുല്യമാകും.'],
      ['ക്ലാസ് തെറ്റി രേഖപ്പെടുത്തി', 'അതേ ദിവസം വീണ്ടും രേഖപ്പെടുത്തുക: മുമ്പത്തേത് മാറും.'],
      ['പൂർത്തിയാക്കി, നിർത്തി അല്ലെങ്കിൽ സർട്ടിഫിക്കറ്റ് കാണുന്നില്ല', 'പൂർത്തിയാക്കിയും നിർത്തിയും ചേർന്നിരിക്കുന്ന വിദ്യാർത്ഥിക്ക് കാണും; സർട്ടിഫിക്കറ്റ് പൂർത്തിയാക്കിയ ശേഷം.']
    ],
    tips: ['വിദ്യാർത്ഥികളെ ചേർക്കുന്നവരെ ഓരോ രാത്രിയും ഉണ്ടാക്കിയ ഫീസ് ഓർഡറുകൾ അറിയിക്കും, ഉറപ്പിച്ച് ബിൽ ചെയ്യാൻ.'] }
}];
