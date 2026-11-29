// Drop 21.7 Help topic: appointments.
module.exports = [{
  id: 'appointments', g: 'sales', tiles: ['appointments'], icon: 'event', pages: ['appointments', 'apptView'], by: ['ops.appointment.create', 'ops.appointment.edit'], rel: ['order', 'collect'],
  en: { t: 'Appointments', kw: 'appointment slot clinic doctor salon spa parlour consultation booking time schedule reminder whatsapp no show',
    sum: 'People who give services, with their days and hours; appointments booked in free slots, reminded on WhatsApp, and billed once done.',
    steps: [
      ['Set up people and services', 'Under People and services, tap Add a person (the days and hours they work) and Add a service (how many minutes it takes and its price).'],
      ['Book a slot', 'Tap New appointment: the customer, the service, with whom and the day. Only free times are offered, 15 minutes apart; pick one.'],
      ['Remind them', 'On the appointment, Remind on WhatsApp opens a message with the service, day and time.'],
      ['On the day', 'Tap Arrived when they come, and Done and bill when it is over: the service is billed as a draft order.']
    ],
    ifs: [
      ['A time is not offered', 'It is outside the person\'s hours, on a day they do not work, already past today, or runs into another appointment of theirs.'],
      ['They did not come, or cancelled', 'Open the appointment and tap Did not come or Cancel with a reason; the time is free again.', ['apptView:apt.edit']],
      ['Arrived or Done is missing', 'They show from the appointment\'s day, to people who handle appointments; Remind shows while it is booked and has a mobile.', ['apptView:apt.arrived', 'apptView:apt.done', 'apptView:apt.remind', '*right']],
      ['New appointment or Add a person is missing', 'Booking shows once there is a person and a service; setting them up to sales managers and the GM.', ['appointments:apt.new', 'appointments:apt.new_provider']]
    ],
    tips: ['Change the time from the appointment while it is still booked: it keeps its number.'] },
  hi: { t: 'अपॉइंटमेंट', kw: 'अपॉइंटमेंट स्लॉट क्लिनिक डॉक्टर सैलून स्पा पार्लर परामर्श बुकिंग समय याद WhatsApp नहीं आए',
    sum: 'सेवा देने वाले लोग, उनके दिन और घंटे; खाली स्लॉट में बुक अपॉइंटमेंट, WhatsApp पर याद, और पूरा होने पर बिल।',
    steps: [
      ['लोग और सेवाएँ', 'लोग और सेवाएँ में व्यक्ति जोड़ें (काम के दिन और घंटे) और सेवा जोड़ें (कितने मिनट और कीमत) दबाएँ।'],
      ['स्लॉट बुक करें', 'नया अपॉइंटमेंट दबाएँ: ग्राहक, सेवा, किसके साथ और दिन। सिर्फ़ खाली समय, 15 मिनट के अंतर पर, दिखते हैं; एक चुनें।'],
      ['याद दिलाएँ', 'अपॉइंटमेंट पर WhatsApp पर याद दिलाएँ सेवा, दिन और समय के साथ संदेश खोलता है।'],
      ['उस दिन', 'आने पर आ गए, और खत्म होने पर हो गया और बिल दबाएँ: सेवा का ड्राफ़्ट ऑर्डर बनता है।']
    ],
    ifs: [
      ['कोई समय नहीं दिख रहा', 'वह व्यक्ति के घंटों से बाहर है, उनके छुट्टी के दिन है, आज बीत चुका है, या उनके दूसरे अपॉइंटमेंट से टकराता है।'],
      ['नहीं आए, या रद्द किया', 'अपॉइंटमेंट खोलें और कारण के साथ नहीं आए या रद्द करें दबाएँ; समय फिर खाली हो जाता है।'],
      ['आ गए या हो गया नहीं दिख रहा', 'ये अपॉइंटमेंट के दिन से अपॉइंटमेंट संभालने वालों को दिखते हैं; याद दिलाना बुक रहने और मोबाइल होने पर दिखता है।'],
      ['नया अपॉइंटमेंट या व्यक्ति जोड़ें नहीं दिख रहा', 'बुकिंग एक व्यक्ति और एक सेवा होने पर दिखती है; उन्हें जोड़ना बिक्री प्रबंधकों और GM को।']
    ],
    tips: ['बुक रहते अपॉइंटमेंट से समय बदलें: नंबर वही रहता है।'] },
  ml: { t: 'അപ്പോയിന്റ്മെന്റുകൾ', kw: 'അപ്പോയിന്റ്മെന്റ് സ്ലോട്ട് ക്ലിനിക് ഡോക്ടർ സലൂൺ സ്പാ പാർലർ കൺസൾട്ടേഷൻ ബുക്കിംഗ് സമയം ഓർമ്മപ്പെടുത്തൽ WhatsApp വന്നില്ല',
    sum: 'സേവനം നൽകുന്നവർ, അവരുടെ ദിവസങ്ങളും സമയവും; ഒഴിവ് സ്ലോട്ടുകളിൽ ബുക്ക് ചെയ്യുന്ന അപ്പോയിന്റ്മെന്റുകൾ, WhatsApp ഓർമ്മപ്പെടുത്തൽ, കഴിഞ്ഞാൽ ബിൽ.',
    steps: [
      ['ആളുകളും സേവനങ്ങളും', 'ആളുകളും സേവനങ്ങളും എന്നതിൽ ഒരാളെ ചേർക്കുക (ജോലി ദിവസങ്ങളും സമയവും), സേവനം ചേർക്കുക (എത്ര മിനിറ്റ്, വില) അമർത്തുക.'],
      ['സ്ലോട്ട് ബുക്ക് ചെയ്യുക', 'പുതിയ അപ്പോയിന്റ്മെന്റ് അമർത്തുക: ഉപഭോക്താവ്, സേവനം, ആരോടൊപ്പം, ദിവസം. ഒഴിവ് സമയങ്ങൾ മാത്രം, 15 മിനിറ്റ് ഇടവിട്ട്; ഒന്ന് തിരഞ്ഞെടുക്കുക.'],
      ['ഓർമ്മിപ്പിക്കുക', 'അപ്പോയിന്റ്മെന്റിൽ WhatsApp-ൽ ഓർമ്മിപ്പിക്കുക സേവനം, ദിവസം, സമയം എന്നിവയോടെ സന്ദേശം തുറക്കും.'],
      ['അന്നേ ദിവസം', 'വന്നാൽ എത്തി, കഴിഞ്ഞാൽ കഴിഞ്ഞു, ബിൽ ചെയ്യുക അമർത്തുക: സേവനം ഡ്രാഫ്റ്റ് ഓർഡറായി ബിൽ ചെയ്യും.']
    ],
    ifs: [
      ['ഒരു സമയം കാണിക്കുന്നില്ല', 'അത് ആ ആളുടെ സമയത്തിന് പുറത്താണ്, അവർ ജോലി ചെയ്യാത്ത ദിവസമാണ്, ഇന്ന് കഴിഞ്ഞുപോയതാണ്, അല്ലെങ്കിൽ അവരുടെ മറ്റൊരു അപ്പോയിന്റ്മെന്റുമായി കൂട്ടിമുട്ടുന്നു.'],
      ['വന്നില്ല, അല്ലെങ്കിൽ റദ്ദാക്കി', 'അപ്പോയിന്റ്മെന്റ് തുറന്ന് കാരണം പറഞ്ഞ് വന്നില്ല അല്ലെങ്കിൽ റദ്ദാക്കുക അമർത്തുക; സമയം വീണ്ടും ഒഴിവാകും.'],
      ['എത്തി അല്ലെങ്കിൽ കഴിഞ്ഞു കാണുന്നില്ല', 'അപ്പോയിന്റ്മെന്റിന്റെ ദിവസം മുതൽ അവ കൈകാര്യം ചെയ്യുന്നവർക്ക് കാണും; ബുക്ക് ചെയ്തിരിക്കുകയും മൊബൈൽ ഉണ്ടാവുകയും ചെയ്താൽ ഓർമ്മിപ്പിക്കൽ കാണും.'],
      ['പുതിയ അപ്പോയിന്റ്മെന്റോ ഒരാളെ ചേർക്കലോ കാണുന്നില്ല', 'ഒരാളും ഒരു സേവനവും ഉണ്ടെങ്കിൽ ബുക്കിംഗ് കാണും; അവ ചേർക്കൽ സെയിൽസ് മാനേജർമാർക്കും GM-നും.']
    ],
    tips: ['ബുക്ക് ചെയ്തിരിക്കുമ്പോൾ അപ്പോയിന്റ്മെന്റിൽ നിന്ന് സമയം മാറ്റുക: നമ്പർ മാറില്ല.'] }
}];
