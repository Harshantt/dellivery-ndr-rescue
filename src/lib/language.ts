import type { Language } from "./types";

export function detectLanguage(text: string, preferred?: string | null): Language {
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta";
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  if (
    /\b(haan|nahi|nahin|kya|hai|kar|main|ghar|kal|parso|subah|shaam|theek|sahi|bhej|do)\b/i.test(
      text,
    )
  ) {
    return "hinglish";
  }
  if (preferred === "ta") return "ta";
  if (preferred === "hi") return "hi";
  return "en";
}

export function applyTone(text: string, tone: "plain" | "warm"): string {
  if (tone !== "plain") return text;
  return text
    .replace(/^Hi, Dellivery here\.\s*/i, "Dellivery: ")
    .replace(/^Namaste, Dellivery se baat ho rahi hai\.\s*/i, "Dellivery: ")
    .replace(/^Namaste, Dellivery\.\s*/i, "Dellivery: ")
    .replace(/^नमस्ते, डेलिवरी।\s*/i, "डेलिवरी: ")
    .replace(/^வணக்கம், Dellivery\.\s*/i, "Dellivery: ");
}

export function copy(lang: Language) {
  const packs: Record<Language, Record<string, string>> = {
    en: {
      unreachable:
        "Hi, Dellivery here. We could not complete your delivery. Reply with a day (today to 3 days, not Sunday) and a slot: morning, afternoon, or evening.",
      address:
        "Hi, Dellivery here. The address looks incomplete. Please send house/flat, a nearby landmark, and 6-digit pincode. We will confirm before updating.",
      future:
        "Hi, Dellivery here. You asked for a later delivery. Reply with the day and morning/afternoon/evening.",
      refused:
        "Hi, Dellivery here. The courier marked this as refused. Reply YES to return it, or share a new delivery slot if you still want it.",
      cod: "Hi, Dellivery here. Cash was not ready. You can pay online (prepaid) or pick a new slot. We cannot offer discounts or refunds.",
      confirm: "Please reply YES if this is correct, or send the change.",
      reminder: "Just a reminder from Dellivery — reply with a slot or STOP to opt out.",
      stop: "You are opted out. We will not message you again.",
      abuse: "Sorry for the trouble. I will stop here. Our ops desk can help if you still want the parcel.",
      redirect: "I can only help with this delivery. Do you want a new slot, an address fix, online payment, or a return?",
      nopromise: "We cannot offer a refund or discount. We can reattempt delivery or return the parcel. Which do you prefer?",
      closed: "Okay, closing this chat. Thank you.",
      pincode_bad: "That pincode is not serviceable. Please send a 6-digit pincode we can deliver to.",
      takeover: "An agent from Dellivery ops has joined this chat.",
    },
    hinglish: {
      unreachable:
        "Namaste, Dellivery se baat ho rahi hai. Delivery complete nahi ho payi. Aaj se 3 din (Sunday nahi) aur slot bataiye: subah, dopahar, ya shaam.",
      address:
        "Namaste, Dellivery. Address galat/adhura lag raha hai. Flat/house, landmark aur 6-digit pincode bhejiye. Confirm karke update karenge.",
      future:
        "Namaste, Dellivery. Aapne baad ki delivery maangi. Din aur slot (subah/dopahar/shaam) likhiye.",
      refused:
        "Namaste, Dellivery. Courier ne refuse mark kiya. Wapas bhejna hai to YES likhiye, ya naya slot bhejiye.",
      cod: "Namaste, Dellivery. Cash ready nahi tha. Online pay (prepaid) kar sakte ho ya naya slot le sakte ho. Discount/refund nahi de sakte.",
      confirm: "Agar yeh sahi hai to HAAN likhiye, warna change bhejiye.",
      reminder: "Dellivery reminder — slot bhejiye, ya STOP likhkar opt-out kijiye.",
      stop: "Aap opt-out ho gaye. Hum dubara message nahi karenge.",
      abuse: "Maaf kijiye. Main yahin rok raha hoon. Ops desk madad kar sakti hai.",
      redirect: "Main sirf is delivery mein help kar sakta hoon. Naya slot, address, online pay, ya return?",
      nopromise: "Refund ya discount nahi de sakte. Reattempt ya return — kya chahiye?",
      closed: "Theek hai, chat band kar rahe hain. Dhanyavaad.",
      pincode_bad: "Yeh pincode serviceable nahi hai. Kripya sahi 6-digit pincode bhejiye.",
      takeover: "Dellivery ops ka agent is chat mein aa gaya hai.",
    },
    hi: {
      unreachable:
        "नमस्ते, डेलिवरी। आपकी डिलीवरी पूरी नहीं हो सकी। आज से 3 दिन (रविवार नहीं) और स्लॉट बताएँ: सुबह, दोपहर या शाम।",
      address:
        "नमस्ते, डेलिवरी। पता अधूरा लगता है। घर/फ्लैट, लैंडमार्क और 6 अंकों का पिनकोड भेजें। पुष्टि के बाद अपडेट करेंगे।",
      future:
        "नमस्ते, डेलिवरी। बाद की डिलीवरी चाहिए। दिन और स्लॉट (सुबह/दोपहर/शाम) लिखें।",
      refused:
        "नमस्ते, डेलिवरी। कूरियर ने मना किया है। वापस भेजना है तो हाँ लिखें, या नया स्लॉट दें।",
      cod: "नमस्ते, डेलिवरी। नकद तैयार नहीं था। ऑनलाइन भुगतान (प्रीपेड) या नया स्लॉट चुन सकते हैं। छूट या रिफंड नहीं दे सकते।",
      confirm: "यदि सही है तो हाँ लिखें, नहीं तो बदलाव भेजें।",
      reminder: "डेलिवरी रिमाइंडर — स्लॉट भेजें, या STOP लिखकर ऑप्ट-आउट करें।",
      stop: "आप ऑप्ट-आउट हो गए। हम फिर संदेश नहीं भेजेंगे।",
      abuse: "क्षमा करें। यहीं रोक रहा हूँ। ज़रूरत हो तो ऑप्स डेस्क मदद करेगी।",
      redirect: "मैं केवल इस डिलीवरी में मदद कर सकता हूँ। नया स्लॉट, पता, ऑनलाइन भुगतान या वापसी?",
      nopromise: "रिफंड या छूट नहीं दे सकते। फिर कोशिश या वापसी — क्या चुनें?",
      closed: "ठीक है, चैट बंद कर रहे हैं। धन्यवाद।",
      pincode_bad: "यह पिनकोड सेवा योग्य नहीं है। सही 6 अंकों का पिनकोड भेजें।",
      takeover: "डेलिवरी ऑप्स का एजेंट इस चैट में शामिल हो गया है।",
    },
    ta: {
      unreachable:
        "வணக்கம், Dellivery. டெலிவரி முடியவில்லை. இன்று முதல் 3 நாட்கள் (ஞாயிறு இல்லை) மற்றும் நேரம் சொல்லுங்கள்: காலை, மதியம், மாலை.",
      address:
        "வணக்கம், Dellivery. முகவரி குறைவாக உள்ளது. வீடு/பிளாட், அடையாளம், 6 இலக்க பின்கோடு அனுப்புங்கள். உறுதி செய்த பின் மாற்றுவோம்.",
      future:
        "வணக்கம், Dellivery. பின்னர் டெலிவரி வேண்டுமா? நாள் மற்றும் நேரம் (காலை/மதியம்/மாலை) எழுதுங்கள்.",
      refused:
        "வணக்கம், Dellivery. மறுக்கப்பட்டது என குறிக்கப்பட்டுள்ளது. திருப்ப YES என எழுதுங்கள், அல்லது புதிய நேரம் அனுப்புங்கள்.",
      cod: "வணக்கம், Dellivery. பணம் தயாராக இல்லை. ஆன்லைன் (prepaid) அல்லது புதிய நேரம். தள்ளுபடி/பணத்திருப்பம் தர முடியாது.",
      confirm: "சரியென்றால் ஆம் என பதில் அளிக்கவும், இல்லையெனில் மாற்றம் அனுப்பவும்.",
      reminder: "Dellivery நினைவூட்டல் — நேரம் அனுப்புங்கள், அல்லது STOP என எழுதி நிறுத்துங்கள்.",
      stop: "நீங்கள் விலகிவிட்டீர்கள். மீண்டும் செய்தி அனுப்பமாட்டோம்.",
      abuse: "வருந்துகிறோம். இங்கே நிறுத்துகிறேன். தேவைப்பட்டால் ops உதவும்.",
      redirect: "இந்த டெலிவரிக்கு மட்டுமே உதவ முடியும். புதிய நேரம், முகவரி, ஆன்லைன் கட்டணம், அல்லது திருப்பம்?",
      nopromise: "தள்ளுபடி அல்லது பணத்திருப்பம் இல்லை. மீண்டும் முயற்சி அல்லது திருப்பம்?",
      closed: "சரி, உரையாடலை முடிக்கிறோம். நன்றி.",
      pincode_bad: "இந்த பின்கோடு சேவைக்கு உட்பட்டதல்ல. சரியான 6 இலக்க பின்கோடு அனுப்புங்கள்.",
      takeover: "Dellivery ops இந்த அரட்டையில் இணைந்துள்ளனர்.",
    },
  };
  return packs[lang];
}

export function openingKey(reason: string): keyof ReturnType<typeof copy> {
  switch (reason) {
    case "ADDRESS_ISSUE":
      return "address";
    case "FUTURE_DELIVERY_REQUESTED":
      return "future";
    case "CUSTOMER_REFUSED":
      return "refused";
    case "COD_NOT_READY":
      return "cod";
    default:
      return "unreachable";
  }
}

export function isYes(text: string): boolean {
  const t = text.trim().toLowerCase();
  return (
    /^(yes|y|ok|okay|correct|sahi|haan|ha|ஆம்|சரி|हाँ|हां)$/i.test(t) ||
    /haan sahi|yes,? correct|हाँ,? सही|ஆம்,? சரி/.test(t)
  );
}
