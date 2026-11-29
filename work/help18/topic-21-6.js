// Drop 21.6 Help topic: bookings.
module.exports = [{
  id: 'bookings', g: 'sales', tiles: ['bookings'], icon: 'hotel', pages: ['bookings', 'bookingView'], by: ['ops.booking.create', 'ops.booking.edit'], rel: ['order', 'collect'],
  en: { t: 'Bookings', kw: 'reservation room hotel homestay resort hall banquet table booking check in check out advance stay night guest availability calendar',
    sum: 'Rooms, tables, halls or vehicles booked by date, with an advance; check-in, and check-out that bills the stay.',
    steps: [
      ['Add what can be booked', 'Under Rooms and halls, tap Add a room, table or hall: its name, whether it is charged a night or a day, the rate, how many people it takes and the service it is billed as.'],
      ['Book it', 'Tap New booking, or an empty day on the calendar: what, who pays, the guest, the dates and any advance taken. Something already booked for those days is refused.'],
      ['Check in', 'On the day, open the booking and tap Check in.'],
      ['Check out and bill', 'Tap Check out and bill with the day they left: the nights or days at the agreed rate become a draft order; the advance is set off against the bill.']
    ],
    ifs: [
      ['Nights or days?', 'A room charged a night counts the nights: the check-out day is free for the next guest. A hall charged a day counts every day booked.'],
      ['The guest did not come, or cancelled', 'Open the booking and tap Did not come or Cancel the booking with a reason. An advance taken stays on the customer\'s account to refund or use.', ['bookingView:res.no_show']],
      ['Check in is missing', 'It shows from the booking\'s first day, to people who handle bookings; Check out shows once they are staying.', ['bookingView:res.check_in', 'bookingView:res.check_out', '*right']],
      ['New booking or Add a room is missing', 'Booking shows to sales and the counter once something can be booked; adding rooms to sales managers and the GM.', ['bookings:res.new', 'bookings:res.new_unit']]
    ],
    tips: ['The calendar shows booked days light and stays dark; tap one to open it.'] },
  hi: { t: 'बुकिंग', kw: 'आरक्षण कमरा होटल होमस्टे रिसॉर्ट हॉल बैंक्वेट टेबल बुकिंग चेक-इन चेक-आउट अग्रिम ठहरना रात मेहमान उपलब्धता कैलेंडर',
    sum: 'तारीख से बुक कमरे, टेबल, हॉल या वाहन, अग्रिम के साथ; चेक-इन, और चेक-आउट जिससे ठहरने का बिल बनता है।',
    steps: [
      ['बुक होने वाली चीज़ें जोड़ें', 'कमरे और हॉल में कमरा, टेबल या हॉल जोड़ें दबाएँ: नाम, रात या दिन के हिसाब से, दर, कितने लोग, और बिल की सेवा।'],
      ['बुक करें', 'नई बुकिंग दबाएँ, या कैलेंडर पर खाली दिन: क्या, कौन चुकाएगा, मेहमान, तारीखें और लिया अग्रिम। उन दिनों पहले से बुक चीज़ नहीं मानी जाती।'],
      ['चेक-इन', 'उस दिन बुकिंग खोलें और चेक-इन दबाएँ।'],
      ['चेक-आउट और बिल', 'जाने के दिन के साथ चेक-आउट और बिल दबाएँ: तय दर पर रातें या दिन ड्राफ़्ट ऑर्डर बनते हैं; अग्रिम बिल में समायोजित होता है।']
    ],
    ifs: [
      ['रातें या दिन?', 'रात के हिसाब वाला कमरा रातें गिनता है: चेक-आउट का दिन अगले मेहमान के लिए खाली है। दिन के हिसाब वाला हॉल बुक हर दिन गिनता है।'],
      ['मेहमान नहीं आए, या रद्द किया', 'बुकिंग खोलें और कारण के साथ नहीं आए या बुकिंग रद्द करें दबाएँ। लिया अग्रिम ग्राहक के खाते में रहता है, लौटाने या इस्तेमाल के लिए।'],
      ['चेक-इन नहीं दिख रहा', 'यह बुकिंग के पहले दिन से बुकिंग संभालने वालों को दिखता है; ठहरने के बाद चेक-आउट दिखता है।'],
      ['नई बुकिंग या कमरा जोड़ें नहीं दिख रहा', 'कुछ बुक करने लायक होने पर बुकिंग बिक्री और काउंटर को दिखती है; कमरे जोड़ना बिक्री प्रबंधकों और GM को।']
    ],
    tips: ['कैलेंडर में बुक दिन हल्के और ठहरे दिन गहरे दिखते हैं; खोलने के लिए दबाएँ।'] },
  ml: { t: 'ബുക്കിംഗുകൾ', kw: 'റിസർവേഷൻ മുറി ഹോട്ടൽ ഹോംസ്റ്റേ റിസോർട്ട് ഹാൾ ബാങ്ക്വറ്റ് ടേബിൾ ബുക്കിംഗ് ചെക്ക്-ഇൻ ചെക്ക്-ഔട്ട് അഡ്വാൻസ് താമസം രാത്രി അതിഥി ലഭ്യത കലണ്ടർ',
    sum: 'തീയതി പ്രകാരം ബുക്ക് ചെയ്യുന്ന മുറികൾ, ടേബിളുകൾ, ഹാളുകൾ, വാഹനങ്ങൾ, അഡ്വാൻസോടെ; ചെക്ക്-ഇൻ, താമസം ബിൽ ചെയ്യുന്ന ചെക്ക്-ഔട്ട്.',
    steps: [
      ['ബുക്ക് ചെയ്യാവുന്നവ ചേർക്കുക', 'മുറികളും ഹാളുകളും എന്നതിൽ മുറി, ടേബിൾ അല്ലെങ്കിൽ ഹാൾ ചേർക്കുക അമർത്തുക: പേര്, രാത്രിക്കോ ദിവസത്തിനോ, നിരക്ക്, എത്ര പേർക്ക്, ബിൽ ചെയ്യുന്ന സേവനം.'],
      ['ബുക്ക് ചെയ്യുക', 'പുതിയ ബുക്കിംഗ് അമർത്തുക, അല്ലെങ്കിൽ കലണ്ടറിലെ ഒഴിഞ്ഞ ദിവസം: എന്ത്, ആര് പണം നൽകും, അതിഥി, തീയതികൾ, വാങ്ങിയ അഡ്വാൻസ്. ആ ദിവസങ്ങളിൽ ബുക്ക് ചെയ്തത് സ്വീകരിക്കില്ല.'],
      ['ചെക്ക്-ഇൻ', 'ആ ദിവസം ബുക്കിംഗ് തുറന്ന് ചെക്ക്-ഇൻ അമർത്തുക.'],
      ['ചെക്ക്-ഔട്ടും ബില്ലും', 'പോയ ദിവസത്തോടെ ചെക്ക്-ഔട്ടും ബില്ലും അമർത്തുക: സമ്മതിച്ച നിരക്കിൽ രാത്രികളോ ദിവസങ്ങളോ ഡ്രാഫ്റ്റ് ഓർഡറാകും; അഡ്വാൻസ് ബില്ലിൽ കുറയ്ക്കും.']
    ],
    ifs: [
      ['രാത്രികളോ ദിവസങ്ങളോ?', 'രാത്രി നിരക്കുള്ള മുറി രാത്രികൾ എണ്ണും: ചെക്ക്-ഔട്ട് ദിവസം അടുത്ത അതിഥിക്ക് ഒഴിവാണ്. ദിവസ നിരക്കുള്ള ഹാൾ ബുക്ക് ചെയ്ത ഓരോ ദിവസവും എണ്ണും.'],
      ['അതിഥി വന്നില്ല, അല്ലെങ്കിൽ റദ്ദാക്കി', 'ബുക്കിംഗ് തുറന്ന് കാരണം പറഞ്ഞ് വന്നില്ല അല്ലെങ്കിൽ ബുക്കിംഗ് റദ്ദാക്കുക അമർത്തുക. വാങ്ങിയ അഡ്വാൻസ് തിരികെ നൽകാനോ ഉപയോഗിക്കാനോ ഉപഭോക്താവിന്റെ അക്കൗണ്ടിൽ നിൽക്കും.'],
      ['ചെക്ക്-ഇൻ കാണുന്നില്ല', 'ബുക്കിംഗിന്റെ ആദ്യ ദിവസം മുതൽ ബുക്കിംഗ് കൈകാര്യം ചെയ്യുന്നവർക്ക് കാണും; താമസം തുടങ്ങിയാൽ ചെക്ക്-ഔട്ട് കാണും.'],
      ['പുതിയ ബുക്കിംഗോ മുറി ചേർക്കലോ കാണുന്നില്ല', 'ബുക്ക് ചെയ്യാവുന്നത് ഉണ്ടെങ്കിൽ ബുക്കിംഗ് സെയിൽസിനും കൗണ്ടറിനും; മുറി ചേർക്കൽ സെയിൽസ് മാനേജർമാർക്കും GM-നും.']
    ],
    tips: ['കലണ്ടറിൽ ബുക്ക് ചെയ്ത ദിവസങ്ങൾ ഇളം നിറത്തിലും താമസം കടും നിറത്തിലും; തുറക്കാൻ അമർത്തുക.'] }
}];
