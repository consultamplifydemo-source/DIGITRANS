# Drop 19.74: what the workflow audit (tests/sim/helpflow.js) found unsaid: rights (pass 2) and background jobs (pass 3).
IFS = {
 'supplier_bill': [
  ("A bill on hold: release it or cancel it", "A bill that does not match its order and receipt is on hold, with a bill dispute. Someone other than the person who entered it, with the right to release bills, can accept the difference: type why and tap Accept the difference; the bill is posted as it is. More billed than was received is never accepted: ask the vendor for a corrected bill and cancel this one.",
   "रुका बिल: छोड़ें या रद्द करें", "जो बिल अपने ऑर्डर और प्राप्ति से मेल नहीं खाता वह बिल विवाद के साथ रुका रहता है। दर्ज करने वाले से अलग, बिल छोड़ने के अधिकार वाला व्यक्ति अंतर स्वीकार कर सकता है: कारण लिखकर अंतर स्वीकार करें टैप करें; बिल जैसा है वैसा दर्ज होता है। मिले से ज़्यादा बिल कभी स्वीकार नहीं होता: विक्रेता से सुधरा बिल माँगें और इसे रद्द करें।",
   "തടഞ്ഞ ബിൽ: വിട്ടുകൊടുക്കുക അല്ലെങ്കിൽ റദ്ദാക്കുക", "ഓർഡറുമായും ലഭിച്ചതുമായും പൊരുത്തപ്പെടാത്ത ബിൽ ബിൽ തർക്കത്തോടെ തടഞ്ഞുവയ്ക്കും. രേഖപ്പെടുത്തിയ ആളല്ലാത്ത, ബില്ലുകൾ വിട്ടുകൊടുക്കാൻ അവകാശമുള്ള ഒരാൾക്ക് വ്യത്യാസം സ്വീകരിക്കാം: കാരണം എഴുതി വ്യത്യാസം സ്വീകരിക്കുക ടാപ്പ് ചെയ്യുക; ബിൽ അതേപടി പോസ്റ്റ് ചെയ്യും. ലഭിച്ചതിനേക്കാൾ കൂടുതൽ ബിൽ ചെയ്തത് ഒരിക്കലും സ്വീകരിക്കില്ല: വെണ്ടറോട് തിരുത്തിയ ബിൽ ചോദിച്ച് ഇത് റദ്ദാക്കുക."),
 ],
 'receive': [
  ("A deviation from before", "Checklists no longer ask for deviations: a rejected mandatory check rejects the goods. A deviation asked for before that still waits for the Purchase head, who accepts the goods as they are or rejects them.",
   "पहले का विचलन", "चेकलिस्ट अब विचलन नहीं माँगती: अनिवार्य जाँच अस्वीकार हो तो माल अस्वीकार होता है। उससे पहले माँगा गया विचलन अब भी खरीद प्रमुख के पास रुका है, जो माल जैसा है वैसा स्वीकार करते हैं या अस्वीकार।",
   "മുമ്പത്തെ വ്യതിയാനം", "ചെക്ക്‌ലിസ്റ്റുകൾ ഇനി വ്യതിയാനം ചോദിക്കില്ല: നിർബന്ധിത പരിശോധന നിരസിച്ചാൽ സാധനങ്ങൾ നിരസിക്കും. അതിന് മുമ്പ് ചോദിച്ച വ്യതിയാനം ഇപ്പോഴും പർച്ചേസ് മേധാവിയെ കാത്തിരിക്കുന്നു, അവർ സാധനങ്ങൾ അതേപടി സ്വീകരിക്കുകയോ നിരസിക്കുകയോ ചെയ്യും."),
 ],
}
