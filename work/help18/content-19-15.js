// Drop 19.15 Help content: task dependencies in a project.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    tasks: { add: [E(
      ['A task that waits for another', 'In a project, a task can start after other tasks of the same project: tick them under Starts after these are done. Until they are done the task shows Waits for, and Start and Done are not offered. When the last of them is done (or cancelled), the person doing the task is told they can start. A task cannot wait for itself, for a task of another project, or for a task that already waits for it.'],
      ['काम जो किसी दूसरे काम का इंतज़ार करता है', 'प्रोजेक्ट में कोई काम उसी प्रोजेक्ट के दूसरे कामों के बाद शुरू हो सकता है: इनके पूरे होने के बाद शुरू में उन्हें चुनें। जब तक वे पूरे न हों, काम पर इनका इंतज़ार दिखता है, और शुरू करें व हो गया नहीं दिखते। जब उनमें से आख़िरी पूरा (या रद्द) हो जाता है, काम करने वाले को बताया जाता है कि वह शुरू कर सकता है। कोई काम ख़ुद का, दूसरे प्रोजेक्ट के काम का, या ऐसे काम का इंतज़ार नहीं कर सकता जो पहले से इसका इंतज़ार कर रहा हो।'],
      ['മറ്റൊരു ജോലിക്കായി കാത്തിരിക്കുന്ന ജോലി', 'ഒരു പ്രോജക്റ്റിൽ, ഒരു ജോലി അതേ പ്രോജക്റ്റിലെ മറ്റ് ജോലികൾക്ക് ശേഷം തുടങ്ങാം: ഇവ കഴിഞ്ഞ ശേഷം തുടങ്ങും എന്നതിൽ അവ ടിക്ക് ചെയ്യുക. അവ കഴിയുന്നതുവരെ ജോലിയിൽ ഇവയ്ക്കായി കാത്തിരിക്കുന്നു എന്ന് കാണിക്കും, തുടങ്ങുക, കഴിഞ്ഞു എന്നിവ കാണില്ല. അവയിൽ അവസാനത്തേത് കഴിയുമ്പോൾ (അല്ലെങ്കിൽ റദ്ദാക്കുമ്പോൾ), ജോലി ചെയ്യുന്നയാളോട് തുടങ്ങാമെന്ന് പറയും. ഒരു ജോലിക്ക് തന്നെത്തന്നെയോ, മറ്റൊരു പ്രോജക്റ്റിലെ ജോലിയെയോ, ഇതിനായി ഇതിനകം കാത്തിരിക്കുന്ന ജോലിയെയോ കാത്തിരിക്കാനാവില്ല.'],
      [])] }
  },
  howto: [
    ['h_task_after', 'tasks', 'A task that waits for another', 'How do I make a task start only after another is done?', 'task after depends wait before order sequence project',
      'एक काम दूसरे के बाद ही कैसे शुरू हो?', 'काम बाद में इंतज़ार प्रोजेक्ट', 'ഒരു ജോലി മറ്റൊന്ന് കഴിഞ്ഞ ശേഷം മാത്രം എങ്ങനെ തുടങ്ങാം?', 'ജോലി ശേഷം കാത്തിരിക്കുക പ്രോജക്റ്റ്']
  ],
  allow: {}
};
