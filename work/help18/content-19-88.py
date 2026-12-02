# Drop 19.88: the vendor's statement and dispatch notices on the portal; matching a vendor's statement. (title, text, hi, hi, ml, ml, keys)
PORTAL = ("What vendors see and send on their page",
  "On their page a vendor also sees their Statement of account (our bills, what we paid them, what we still owe and which bills are unpaid) and, on an order with goods still due, can tell us goods are on the way: the day sent, when they should arrive, the vehicle, the LR number, the transporter and how much of each line. The person who raised the order is told; the gate and the order show it as On the way.",
  "विक्रेता अपने पेज पर क्या देखते और भेजते हैं",
  "अपने पेज पर विक्रेता अपना खाते का विवरण भी देखते हैं (हमारे बिल, हमने क्या भुगतान किया, अभी कितना देना है और कौन से बिल बाकी हैं) और जिस ऑर्डर का माल अभी बाकी है, उस पर बता सकते हैं कि माल रास्ते में है: भेजने का दिन, पहुँचने की तिथि, वाहन, एलआर नंबर, ट्रांसपोर्टर और हर लाइन की मात्रा। ऑर्डर बनाने वाले को बताया जाता है; गेट और ऑर्डर पर रास्ते में दिखता है।",
  "വെണ്ടർമാർ അവരുടെ പേജിൽ കാണുന്നതും അയയ്ക്കുന്നതും",
  "അവരുടെ പേജിൽ വെണ്ടർമാർ അക്കൗണ്ട് സ്റ്റേറ്റ്മെന്റും കാണുന്നു (ഞങ്ങളുടെ ബില്ലുകൾ, ഞങ്ങൾ നൽകിയത്, ഇനിയും നൽകാനുള്ളത്, നൽകാത്ത ബില്ലുകൾ), സാധനങ്ങൾ ഇനിയും വരാനുള്ള ഓർഡറിൽ സാധനങ്ങൾ വഴിയിലാണെന്ന് അറിയിക്കാം: അയച്ച ദിവസം, എത്തുന്ന ദിവസം, വാഹനം, എൽആർ നമ്പർ, ട്രാൻസ്പോർട്ടർ, ഓരോ ലൈനിന്റെയും അളവ്. ഓർഡർ ഉണ്ടാക്കിയയാളെ അറിയിക്കും; ഗേറ്റിലും ഓർഡറിലും വഴിയിൽ എന്ന് കാണിക്കും.")
GATE = ("An order shows On the way",
  "When the vendor has sent a dispatch notice from their page, the order under Expected shows On the way with the day sent, the vehicle and the LR number, so the guard knows which vehicle to expect.",
  "ऑर्डर पर रास्ते में दिखता है",
  "जब विक्रेता ने अपने पेज से प्रेषण सूचना भेजी हो, तो अपेक्षित में ऑर्डर पर भेजने का दिन, वाहन और एलआर नंबर के साथ रास्ते में दिखता है, ताकि गार्ड को पता रहे कि कौन सा वाहन आना है।",
  "ഓർഡറിൽ വഴിയിൽ എന്ന് കാണിക്കുന്നു",
  "വെണ്ടർ അവരുടെ പേജിൽ നിന്ന് ഡിസ്പാച്ച് അറിയിപ്പ് അയച്ചാൽ, പ്രതീക്ഷിക്കുന്നവയിലെ ഓർഡറിൽ അയച്ച ദിവസം, വാഹനം, എൽആർ നമ്പർ എന്നിവയോടെ വഴിയിൽ എന്ന് കാണിക്കും, ഏത് വാഹനമാണ് വരേണ്ടതെന്ന് ഗാർഡിന് അറിയാം.")
MATCH = ("Matching a vendor's own statement",
  "On a vendor's statement (To pay), Match the vendor's statement takes the CSV file the vendor sent, with the columns date, document, debit and credit (their debit is a bill to us, their credit what we paid). Each line is matched with ours by its amount and document number (a payment also by its bank reference): the screen shows what agrees, what is only on their statement, what is only in our books, and both balances and how far apart they are.",
  "विक्रेता का अपना विवरण मिलाना",
  "विक्रेता के विवरण (देना है) पर, विक्रेता का विवरण मिलाएं विक्रेता द्वारा भेजी गई date, document, debit और credit कॉलम वाली CSV फ़ाइल लेता है (उनका डेबिट हमें बिल, उनका क्रेडिट हमारा भुगतान)। हर पंक्ति राशि और दस्तावेज़ नंबर से हमारी पंक्ति से मिलाई जाती है (भुगतान बैंक संदर्भ से भी): स्क्रीन दिखाती है क्या मेल खाता है, क्या केवल उनके विवरण में है, क्या केवल हमारी किताबों में, और दोनों शेष तथा उनका अंतर।",
  "വെണ്ടറുടെ സ്വന്തം സ്റ്റേറ്റ്മെന്റ് ഒത്തുനോക്കൽ",
  "ഒരു വെണ്ടറുടെ സ്റ്റേറ്റ്മെന്റിൽ (നൽകാനുള്ളത്), വെണ്ടറുടെ സ്റ്റേറ്റ്മെന്റ് ഒത്തുനോക്കുക എന്നത് വെണ്ടർ അയച്ച date, document, debit, credit കോളങ്ങളുള്ള CSV ഫയൽ എടുക്കുന്നു (അവരുടെ ഡെബിറ്റ് ഞങ്ങൾക്കുള്ള ബിൽ, ക്രെഡിറ്റ് ഞങ്ങൾ നൽകിയത്). ഓരോ വരിയും തുകയും രേഖാ നമ്പറും വച്ച് ഞങ്ങളുടേതുമായി ഒത്തുനോക്കും (പണമടയ്ക്കൽ ബാങ്ക് റഫറൻസ് വച്ചും): ഒത്തുവരുന്നവ, അവരുടെ സ്റ്റേറ്റ്മെന്റിൽ മാത്രമുള്ളവ, ഞങ്ങളുടെ പുസ്തകങ്ങളിൽ മാത്രമുള്ളവ, രണ്ട് ബാക്കികളും അവയുടെ വ്യത്യാസവും സ്ക്രീൻ കാണിക്കും.")
IFS = {'vendors': [PORTAL + ([],)], 'gate': [GATE + ([],)], 'statements': [MATCH + ([],)], 'buy': [PORTAL + ([],)]}
