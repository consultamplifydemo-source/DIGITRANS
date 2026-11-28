// Drop 18.3 Help content: sales (orders, quotations, leads, delivery, bills, credit notes, counter, commission, agreements,
// tickets, service jobs). Applied with the Help content builder; kept here as the record of what was written and why.
const E = (en, hi, ml, keys) => ({ en, hi, ml, keys });
module.exports = {
  topics: {
    pos: { add: [E(
      ['"Set up the counter" is missing', 'Only the manager who looks after the counter sets it up. Ask your manager.'],
      ['"काउंटर सेट करें" नहीं दिख रहा', 'काउंटर केवल उसकी देखभाल करने वाले मैनेजर सेट करते हैं। अपने मैनेजर से पूछें।'],
      ['"കൗണ്ടർ ക്രമീകരിക്കുക" കാണുന്നില്ല', 'കൗണ്ടർ നോക്കുന്ന മാനേജർ മാത്രമേ അത് ക്രമീകരിക്കൂ. മാനേജരോട് ചോദിക്കുക.'],
      ['*right', 'pos:x.setup'])] },
    commission: { add: [E(
      ['A button is missing', 'New shows only for people who set commission plans. Work out again and Cancel show while the month is not approved, to people who work it out. Approve shows to someone else. Record the payment shows to Accounts once it is approved. Ask your manager.'],
      ['कोई बटन नहीं दिख रहा', 'नया केवल उन्हें दिखता है जो कमीशन योजनाएँ बनाते हैं। फिर से निकालें और रद्द करें तब तक दिखते हैं जब तक महीना मंज़ूर न हो, निकालने वालों को। मंज़ूर करें किसी दूसरे को दिखता है। भुगतान दर्ज करें मंज़ूरी के बाद लेखा विभाग को दिखता है। अपने मैनेजर से पूछें।'],
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'കമ്മീഷൻ പ്ലാനുകൾ ഉണ്ടാക്കുന്നവർക്ക് മാത്രമേ പുതിയത് കാണൂ. മാസം അംഗീകരിക്കുന്നതുവരെ, കണക്കാക്കുന്നവർക്ക് വീണ്ടും കണക്കാക്കുക, റദ്ദാക്കുക എന്നിവ കാണും. അംഗീകരിക്കുക മറ്റൊരാൾക്ക് കാണും. അംഗീകരിച്ച ശേഷം പണമടവ് രേഖപ്പെടുത്തുക അക്കൗണ്ട്സിന് കാണും. മാനേജരോട് ചോദിക്കുക.'],
      ['*right', 'commissionRun:x.pay', 'commissionRun:x.again'])] },
    leads: {
      keys: {
        'I cannot see a lead': ['leads:x.owner', 'leadView:x.give', 'leadForm:x.owner'],
        'They did not buy': ['leadView:x.lost', 'leadView:x.reopen'],
        'The same phone is already here': ['leadForm:action.open']
      },
      add: [E(
        ['A button is missing on a lead', 'Record a contact and Make a quotation show while the lead is open, for people allowed to follow up and to quote. Make a customer shows until the lead is a customer, and Add as a new customer needs the right to add customers; otherwise pick the customer they already are. Ask whoever looks after users (your Super admin).'],
        ['लीड पर कोई बटन नहीं दिख रहा', 'संपर्क दर्ज करें और कोटेशन बनाएँ तब दिखते हैं जब लीड खुली हो, उन्हें जिन्हें फ़ॉलो-अप और कोटेशन की अनुमति है। ग्राहक बनाएँ तब तक दिखता है जब तक लीड ग्राहक न बने, और नया ग्राहक जोड़ें के लिए ग्राहक जोड़ने की अनुमति चाहिए; नहीं तो वह ग्राहक चुनें जो वे पहले से हैं। अपने सुपर एडमिन से पूछें।'],
        ['ലീഡിൽ ഒരു ബട്ടൺ കാണുന്നില്ല', 'ലീഡ് തുറന്നിരിക്കുമ്പോൾ, ഫോളോ-അപ്പിനും ക്വട്ടേഷനും അനുമതിയുള്ളവർക്ക് ബന്ധപ്പെട്ടത് രേഖപ്പെടുത്തുക, ക്വട്ടേഷൻ ഉണ്ടാക്കുക എന്നിവ കാണും. ലീഡ് ഉപഭോക്താവാകുന്നതുവരെ ഉപഭോക്താവാക്കുക കാണും; പുതിയ ഉപഭോക്താവായി ചേർക്കുക എന്നതിന് ഉപഭോക്താക്കളെ ചേർക്കാനുള്ള അനുമതി വേണം; ഇല്ലെങ്കിൽ അവർ ഇതിനകം ആയ ഉപഭോക്താവിനെ തിരഞ്ഞെടുക്കുക. സൂപ്പർ അഡ്മിനോട് ചോദിക്കുക.'],
        ['*right', 'leadView:x.record', 'leadView:x.offer', 'leadView:x.make_customer', 'leadView:x.new_customer', 'custView:x.record', 'custView:x.new', 'custView:x.offer'])] },
    quotes: { keys: { 'It is for a lead': ['quoteView:x.order'] } },
    order: {
      add: [
        E(['Selling in another currency', 'For an export, pick the currency and give the rupees for one unit of it in Rupees for one. The currency choice shows only when your company buys and sells in other currencies; ask your manager.'],
          ['दूसरी मुद्रा में बिक्री', 'निर्यात के लिए मुद्रा चुनें और एक इकाई के रुपये में उसके लिए रुपये भरें। मुद्रा का विकल्प तभी दिखता है जब आपकी कंपनी दूसरी मुद्राओं में खरीद-बिक्री करती है; अपने मैनेजर से पूछें।'],
          ['മറ്റൊരു കറൻസിയിൽ വിൽപ്പന', 'കയറ്റുമതിക്ക് കറൻസി തിരഞ്ഞെടുത്ത് ഒന്നിന് എത്ര രൂപ എന്നതിൽ അതിന്റെ ഒരു യൂണിറ്റിനുള്ള രൂപ നൽകുക. നിങ്ങളുടെ കമ്പനി മറ്റ് കറൻസികളിൽ വാങ്ങുകയും വിൽക്കുകയും ചെയ്യുമ്പോൾ മാത്രമേ കറൻസി തിരഞ്ഞെടുക്കൽ കാണൂ; മാനേജരോട് ചോദിക്കുക.'],
          ['orderForm:x.rate']),
        E(['Adding a customer or an item from the order', 'Tap Customer not in the list? Add it, or Item not in the list? Add it, and fill the short form. The Selling rate box shows only for people allowed to set prices; leave it for them. Accounts checks a new item\'s GST before it can be sold.'],
          ['ऑर्डर से ग्राहक या वस्तु जोड़ना', 'ग्राहक सूची में नहीं? जोड़ें, या वस्तु सूची में नहीं? जोड़ें दबाएँ और छोटा फ़ॉर्म भरें। बिक्री दर का बॉक्स केवल उन्हें दिखता है जिन्हें दाम तय करने की अनुमति है; उसे उनके लिए छोड़ दें। बेचने से पहले लेखा विभाग नई वस्तु का GST जाँचता है।'],
          ['ഓർഡറിൽ നിന്ന് ഉപഭോക്താവിനെയോ ഇനത്തെയോ ചേർക്കൽ', 'ഉപഭോക്താവ് പട്ടികയിൽ ഇല്ലേ? ചേർക്കുക, അല്ലെങ്കിൽ ഇനം പട്ടികയിൽ ഇല്ലേ? ചേർക്കുക തൊട്ട് ചെറിയ ഫോം പൂരിപ്പിക്കുക. വിൽപ്പന നിരക്ക് ബോക്സ് വില നിശ്ചയിക്കാൻ അനുമതിയുള്ളവർക്ക് മാത്രമേ കാണൂ; അത് അവർക്ക് വിടുക. വിൽക്കുന്നതിന് മുമ്പ് പുതിയ ഇനത്തിന്റെ GST അക്കൗണ്ട്സ് പരിശോധിക്കും.'],
          ['orderForm:field.supplies_as', 'orderForm:field.rate']),
        E(['An order from a group company', 'When a group company sends us its purchase order, it shows under Orders from group companies. Tap Make the sales order: a draft opens with their items and prices. Check it and send it as any order. This shows only when your company has group companies linked.'],
          ['समूह कंपनी से ऑर्डर', 'जब कोई समूह कंपनी अपना खरीद आदेश भेजती है, वह समूह कंपनियों के ऑर्डर में दिखता है। बिक्री आदेश बनाएँ दबाएँ: उनकी वस्तुओं और दामों के साथ एक ड्राफ़्ट खुलता है। उसे जाँचें और किसी भी ऑर्डर की तरह भेजें। यह तभी दिखता है जब आपकी कंपनी से समूह कंपनियाँ जुड़ी हों।'],
          ['ഗ്രൂപ്പ് കമ്പനിയിൽ നിന്നുള്ള ഓർഡർ', 'ഒരു ഗ്രൂപ്പ് കമ്പനി അതിന്റെ പർച്ചേസ് ഓർഡർ അയയ്ക്കുമ്പോൾ, അത് ഗ്രൂപ്പ് കമ്പനികളിൽ നിന്നുള്ള ഓർഡറുകൾ എന്നതിൽ കാണും. സെയിൽസ് ഓർഡർ ഉണ്ടാക്കുക തൊടുക: അവരുടെ ഇനങ്ങളും വിലകളുമായി ഒരു ഡ്രാഫ്റ്റ് തുറക്കും. അത് പരിശോധിച്ച് ഏത് ഓർഡറും പോലെ അയയ്ക്കുക. നിങ്ങളുടെ കമ്പനിയുമായി ഗ്രൂപ്പ് കമ്പനികൾ ബന്ധിപ്പിച്ചിരിക്കുമ്പോൾ മാത്രമേ ഇത് കാണൂ.'],
          ['orders:ic.make_order'])
      ] },
    contracts2: { add: [E(
      ['A button is missing', 'New agreement shows only for people allowed to make agreements. On project billing, Billing agreement, Hours and Reached show to people who look after the project\'s billing, and Make the order to people who may make orders. Ask your manager.'],
      ['कोई बटन नहीं दिख रहा', 'नया अनुबंध केवल उन्हें दिखता है जिन्हें अनुबंध बनाने की अनुमति है। प्रोजेक्ट बिलिंग में बिलिंग अनुबंध, घंटे और पहुँचा उन्हें दिखते हैं जो प्रोजेक्ट की बिलिंग देखते हैं, और ऑर्डर बनाएँ उन्हें जो ऑर्डर बना सकते हैं। अपने मैनेजर से पूछें।'],
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'കരാറുകൾ ഉണ്ടാക്കാൻ അനുമതിയുള്ളവർക്ക് മാത്രമേ പുതിയ കരാർ കാണൂ. പ്രോജക്ട് ബില്ലിങ്ങിൽ ബില്ലിങ് കരാർ, മണിക്കൂറുകൾ, എത്തി എന്നിവ പ്രോജക്ടിന്റെ ബില്ലിങ് നോക്കുന്നവർക്കും, ഓർഡർ ഉണ്ടാക്കുക ഓർഡറുകൾ ഉണ്ടാക്കാവുന്നവർക്കും കാണും. മാനേജരോട് ചോദിക്കുക.'],
      ['*right', 'projectBill:x.reach', 'projectBill:x.order', 'projectBill:x.hours', 'projectBill:x.deal'])] },
    tickets: { add: [E(
      ['A button is missing', 'New ticket shows only for people allowed to open tickets. Who looks after it shows when opening a ticket, to the manager who gives tickets out; otherwise tap Take it later. Ask your manager.'],
      ['कोई बटन नहीं दिख रहा', 'नया टिकट केवल उन्हें दिखता है जिन्हें टिकट खोलने की अनुमति है। कौन देखेगा टिकट खोलते समय उस मैनेजर को दिखता है जो टिकट बाँटते हैं; नहीं तो बाद में ले लें दबाएँ। अपने मैनेजर से पूछें।'],
      ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'ടിക്കറ്റ് തുറക്കാൻ അനുമതിയുള്ളവർക്ക് മാത്രമേ പുതിയ ടിക്കറ്റ് കാണൂ. ആര് നോക്കും എന്നത് ടിക്കറ്റ് തുറക്കുമ്പോൾ ടിക്കറ്റുകൾ ഏൽപ്പിക്കുന്ന മാനേജർക്ക് കാണും; ഇല്ലെങ്കിൽ പിന്നീട് ഏറ്റെടുക്കുക തൊടുക. മാനേജരോട് ചോദിക്കുക.'],
      ['*right', 'ticketForm:x.who'])] },
    service_jobs: {
      keys: { 'It is not under warranty but free': ['jobWork2:x.free_why'] },
      add: [E(
        ['"New service job" is missing', 'It shows only for people allowed to take in service jobs. Ask your manager.'],
        ['"नया सर्विस काम" नहीं दिख रहा', 'यह केवल उन्हें दिखता है जिन्हें सर्विस काम लेने की अनुमति है। अपने मैनेजर से पूछें।'],
        ['"പുതിയ സർവീസ് ജോലി" കാണുന്നില്ല', 'സർവീസ് ജോലികൾ സ്വീകരിക്കാൻ അനുമതിയുള്ളവർക്ക് മാത്രമേ ഇത് കാണൂ. മാനേജരോട് ചോദിക്കുക.'],
        ['*right'])] },
    credit_notes: {
      keys: {
        'It says the GST time limit has passed': ['creditForm:msg.reduce_gst'],
        'A debit note from a group company': ['creditView:icn.their_note']
      },
      add: [E(
        ['A button is missing', 'New shows to people who take orders, make bills or collect payments. Post shows on a draft to someone other than the person who raised it, once returned goods are counted in, for people allowed to post credit notes (usually Accounts). Ask your manager.'],
        ['कोई बटन नहीं दिख रहा', 'नया उन्हें दिखता है जो ऑर्डर लेते, बिल बनाते या भुगतान वसूलते हैं। पोस्ट करें ड्राफ़्ट पर, लौटा माल गिने जाने के बाद, बनाने वाले के अलावा किसी और को दिखता है जिसे क्रेडिट नोट पोस्ट करने की अनुमति हो (आमतौर पर लेखा विभाग)। अपने मैनेजर से पूछें।'],
        ['ഒരു ബട്ടൺ കാണുന്നില്ല', 'ഓർഡർ എടുക്കുന്നവർക്കും ബില്ലുണ്ടാക്കുന്നവർക്കും പണം പിരിക്കുന്നവർക്കും പുതിയത് കാണും. തിരിച്ചുവന്ന സാധനങ്ങൾ എണ്ണിക്കഴിഞ്ഞാൽ, ഡ്രാഫ്റ്റിൽ, ഉണ്ടാക്കിയ ആളല്ലാത്ത, ക്രെഡിറ്റ് നോട്ട് പോസ്റ്റ് ചെയ്യാൻ അനുമതിയുള്ള ഒരാൾക്ക് (സാധാരണ അക്കൗണ്ട്സ്) പോസ്റ്റ് ചെയ്യുക കാണും. മാനേജരോട് ചോദിക്കുക.'],
        ['*right', 'creditNotes:action.new', 'creditView:action.post'])] }
  },
  howto: [
    ['h_new_order', 'order', 'Start an order', 'How do I take a customer\'s order?', 'order customer new sale',
      'ग्राहक का ऑर्डर कैसे लूँ?', 'ऑर्डर ग्राहक बिक्री', 'ഉപഭോക്താവിന്റെ ഓർഡർ എങ്ങനെ എടുക്കാം?', 'ഓർഡർ ഉപഭോക്താവ് വിൽപ്പന'],
    ['h_order_wait', 'order', 'The discount is above my limit, or the price is below the floor', 'My order is waiting for approval', 'approval waiting discount stuck',
      'मेरा ऑर्डर मंज़ूरी की प्रतीक्षा में है', 'मंज़ूरी छूट रुका', 'എന്റെ ഓർഡർ അംഗീകാരത്തിനായി കാത്തിരിക്കുന്നു', 'അംഗീകാരം കിഴിവ്'],
    ['h_credit_hold', 'order', 'The customer is over the credit limit or has overdue bills', 'Why is my order on credit hold?', 'credit hold limit overdue',
      'मेरा ऑर्डर क्रेडिट होल्ड पर क्यों है?', 'क्रेडिट होल्ड सीमा', 'എന്റെ ഓർഡർ ക്രെഡിറ്റ് ഹോൾഡിൽ ആയത് എന്തുകൊണ്ട്?', 'ക്രെഡിറ്റ് ഹോൾഡ് പരിധി'],
    ['h_quote', 'quotes', 'Start', 'How do I send a quotation?', 'quotation quote price offer send',
      'कोटेशन कैसे भेजूँ?', 'कोटेशन दाम भेजें', 'ക്വട്ടേഷൻ എങ്ങനെ അയയ്ക്കാം?', 'ക്വട്ടേഷൻ വില അയയ്ക്കുക'],
    ['h_better_price', 'quotes', 'They ask for a better price', 'The customer wants a better price on a quotation', 'better price revision revise',
      'ग्राहक कोटेशन पर बेहतर दाम चाहता है', 'बेहतर दाम संशोधन', 'ക്വട്ടേഷനിൽ ഉപഭോക്താവിന് മെച്ചപ്പെട്ട വില വേണം', 'മെച്ചപ്പെട്ട വില പുതുക്കൽ'],
    ['h_lead', 'leads', 'Add a lead', 'Someone asked about our products: where do I note it?', 'enquiry lead prospect inquiry',
      'किसी ने हमारे उत्पादों के बारे में पूछा: कहाँ दर्ज करूँ?', 'पूछताछ लीड', 'ആരോ ഞങ്ങളുടെ ഉൽപ്പന്നങ്ങളെക്കുറിച്ച് ചോദിച്ചു: എവിടെ രേഖപ്പെടുത്താം?', 'അന്വേഷണം ലീഡ്'],
    ['h_deliver', 'deliver', 'Open Deliver', 'How do I send goods to a customer?', 'deliver dispatch send goods vehicle',
      'ग्राहक को माल कैसे भेजूँ?', 'डिलीवरी भेजें माल', 'ഉപഭോക്താവിന് സാധനങ്ങൾ എങ്ങനെ അയയ്ക്കാം?', 'ഡെലിവറി അയയ്ക്കുക'],
    ['h_bill', 'bill', 'Open Bill', 'How do I make a bill for goods sent?', 'bill invoice tax invoice',
      'भेजे गए माल का बिल कैसे बनाऊँ?', 'बिल इनवॉइस', 'അയച്ച സാധനങ്ങൾക്ക് ബിൽ എങ്ങനെ ഉണ്ടാക്കാം?', 'ബിൽ ഇൻവോയ്സ്'],
    ['h_wrong_bill', 'bill', 'The bill is wrong', 'A bill was made wrongly', 'wrong bill mistake correct invoice',
      'बिल गलत बन गया', 'गलत बिल', 'ബിൽ തെറ്റായി ഉണ്ടാക്കി', 'തെറ്റായ ബിൽ'],
    ['h_return_in', 'credit_notes', 'Start a note', 'A customer sent goods back', 'return customer goods back credit note',
      'ग्राहक ने माल वापस भेजा', 'वापसी क्रेडिट नोट', 'ഉപഭോക്താവ് സാധനം തിരിച്ചയച്ചു', 'തിരിച്ചുവരവ് ക്രെഡിറ്റ് നോട്ട്'],
    ['h_counter', 'pos', 'Sell', 'How do I sell at the counter?', 'counter shop cash sale pos',
      'काउंटर पर कैसे बेचूँ?', 'काउंटर नकद बिक्री', 'കൗണ്ടറിൽ എങ്ങനെ വിൽക്കാം?', 'കൗണ്ടർ പണം വിൽപ്പന'],
    ['h_complaint', 'tickets', 'Open a ticket', 'A customer has a complaint', 'complaint problem ticket customer',
      'ग्राहक की शिकायत है', 'शिकायत टिकट', 'ഉപഭോക്താവിന് പരാതിയുണ്ട്', 'പരാതി ടിക്കറ്റ്'],
    ['h_repair', 'service_jobs', 'Receive it', 'A customer brought something to repair', 'repair service fix warranty',
      'ग्राहक कुछ मरम्मत के लिए लाया', 'मरम्मत सर्विस', 'ഉപഭോക്താവ് നന്നാക്കാൻ എന്തോ കൊണ്ടുവന്നു', 'അറ്റകുറ്റപ്പണി സർവീസ്']
  ],
  allow: {
    'pos:x.number': 'asked only for items kept by serial number',
    'leadView:x.won_value': 'shown once a lead is won',
    'leadView:msg.none': 'a note on a planned follow-up with nothing written yet',
    'leadView:x.late': 'a mark on follow-ups past their day',
    'custView:x.late': 'a mark on follow-ups past their day',
    'leadView:field.supplies_as': 'asked only when the new party is a vendor too',
    'leadForm:field.state': 'asked for addresses in India (the step Add a lead names it)',
    'quoteForm:field.unit': 'asked only for items with more than one unit',
    'quoteForm:x.line_note': 'the step Add the items names it',
    'orderForm:field.unit': 'asked only for items with more than one unit',
    'orderForm:x.line_note': 'drawn on the quotation form only, never on an order',
    'orderForm:field.customer': 'the customer can be changed only while the order can be edited (draft or sent back)',
    'orderForm:msg.archived': 'the archive banner on archived orders (Archive topic)',
    'orderForm:x.from': 'a link back to the quotation on orders made from one',
    'contractView2:x.raise': 'shown only for agreements that bill again and again',
    'contractForm2:x.raise': 'asked only for agreements that bill again and again',
    'contractForm2:x.arrears': 'asked only for agreements that bill again and again',
    'projectBillForm:x.value': 'asked only for a fixed price',
    'jobView2:x.ok_by': 'asked when starting the work (the step Look and estimate names it)',
    'jobView2:x.got_by': 'asked when handing over (the step Bill and hand over names it)',
    'jobForm2:x.visit': 'asked only for work at the customer\'s place (the step Plan names it)',
    'jobForm2:field.address': 'asked only for work at the customer\'s place',
    'deliver:field.document_ref': 'asked only for checklist points that need a document or photo',
    'creditForm:field.bill': 'asked once the customer is picked',
    'creditView:field.goes_to': 'asked of the store when the company lets returned goods go straight back to stock; otherwise they wait in quarantine (the step Store counts the goods in)'
  }
};
