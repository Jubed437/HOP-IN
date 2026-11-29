import { LanguageCode, useLanguageStore } from '../stores/useLanguageStore';

export const LANGUAGE_OPTIONS: { code: LanguageCode; label: string; shortLabel: string }[] = [
  { code: 'en', label: 'English', shortLabel: 'EN' },
  { code: 'hi', label: 'हिन्दी', shortLabel: 'हिं' },
  { code: 'te', label: 'తెలుగు', shortLabel: 'తె' },
];

export const translations = {
  en: {
    // Navbar & Portal Banner
    safety: 'Safety',
    signIn: 'Sign In',
    quickPortalPreview: 'QUICK PORTAL PREVIEW',
    rolePassenger: 'Passenger',
    roleDriver: 'Driver',
    roleAdmin: 'Admin',
    languageLabel: 'Language',

    // Hero
    heroTag: "India's Unified Urban & Highway Ride App",
    heroTitlePart1: 'Beat city traffic.',
    heroTitlePart2: 'Share the journey',
    heroTitlePart3: 'on highways.',
    heroSubtitle:
      'Hop on a Rapido-style Bike or Auto for daily rush, or carpool BlaBlaCar-style with verified drivers for affordable intercity trips.',

    // Booking Widget
    cityRidesTab: 'City Rides',
    intercityCarpoolTab: 'Intercity Carpool',
    pickupLabel: 'Pickup Location',
    pickupPlaceholder: 'Enter pickup point',
    destinationLabel: 'Destination',
    destinationPlaceholder: 'Where are you hopping to?',
    departureCityLabel: 'Departure City',
    departureCityPlaceholder: 'Leaving from...',
    destinationCityLabel: 'Destination City',
    destinationCityPlaceholder: 'Going to...',
    modeBike: 'Bike',
    modeBikePrice: 'from ₹35',
    modeAuto: 'Auto',
    modeAutoPrice: 'from ₹50',
    modeCab: 'Cab',
    modeCabPrice: 'from ₹90',
    seeAvailableRides: 'See Available Rides & Fares',
    searchSharedRides: 'Search Shared Rides',

    // Proof Stats
    statTimeValue: '3 Mins',
    statTimeLabel: 'Avg. City Pickup',
    statFeeValue: '₹0',
    statFeeLabel: 'Hidden Fees',
    statVerifiedValue: '100%',
    statVerifiedLabel: 'Govt ID Verified',

    // Mobility Categories
    dualMobilityBadge: 'Dual Mobility System',
    oneAppTitle: 'One App. Every Travel Need.',
    oneAppSub: 'Slice through office rush or book comfortable intercity seats in seconds.',
    startsAt: 'Starts at',
    book: 'Book',
    rideOptions: {
      bike: {
        title: 'GOHOP Bike',
        description: 'Fastest through traffic. Helmet provided.',
        tag: 'Quickest & Budget',
      },
      auto: {
        title: 'GOHOP Auto',
        description: 'Direct doorstep pickup, no meters or hassles.',
        tag: 'Most Popular',
      },
      cab_economy: {
        title: 'GOHOP Mini Cab',
        description: 'Affordable compact AC cars for daily commute.',
        tag: '',
      },
      cab_premium: {
        title: 'GOHOP Prime Sedan',
        description: 'Top-rated drivers, premium sedans with extra legroom.',
        tag: 'Extra Comfort',
      },
    },

    // Highway Carpool
    highwayCarpoolBadge: 'Highway Carpool',
    popularRoutesTitle: 'Popular Verified Routes',
    popularRoutesSub: 'Travel in private cars at a fraction of bus or flight fares.',
    verified: 'Verified',
    perSeat: '/seat',
    seatsLeft: 'seats left',
    selectThisRide: 'Select This Ride',

    // Partner CTA
    partnerBadge: 'Partner with GOHOP',
    partnerTitle: 'Have a bike, auto, or driving out of town? Earn on every trip.',
    partnerDesc:
      'Zero commission daily pilot earnings or recover highway fuel costs with verified co-passengers.',
    perkPayouts: 'Daily Instant Payouts',
    perkInsurance: '₹5L Accidental Cover',
    openDriverHub: 'Open Driver Partner Hub',
    publishRoute: 'Publish Highway Route',

    // Footer
    footerTagline: 'Fast urban rides & trusted highway carpooling across India.',
    footerQuickLinks: 'Quick Links',
    footerSupport: 'Account & Language',
    footerCopyright: '© 2026 GOHOP Mobility. All rights reserved.',
    footerCityRides: 'City Rides',
    footerIntercityPool: 'Intercity Pool',
    footerSafety: 'Safety',
    footerProfile: 'Profile',

    // Intercity Banner on City Screen
    intercityPromoTitle: 'Planning an outstation trip?',
    intercityPromoDesc:
      'Switch to our dedicated Intercity Carpool screen to browse verified drivers, highway routes, and seat prices.',
    exploreIntercityPool: 'Open Intercity Carpool',

    // Navigation Tabs
    tabCityRide: 'City Ride',
    tabCarpool: 'Carpool',
    tabMyTrips: 'My Trips',
    tabSafety: 'Safety',
    tabProfile: 'Profile',
    tabCockpit: 'Cockpit',
    tabOfferCarpool: 'Offer Carpool',
    tabEarnings: 'Earnings',

    // HeaderBar
    switchPortal: 'Switch Portal',

    // Profile Screen
    profileTitle: 'My Profile & Settings',
    guestUser: 'GOHOP Traveler',
    verifiedRider: 'Govt ID Verified',
    editProfile: 'Edit Profile',
    saveChanges: 'Save Changes',
    cancel: 'Cancel',
    fullName: 'Full Name',
    phoneNumber: 'Phone Number',
    emailAddress: 'Email Address',
    emergencyContact: 'Emergency SOS Contact',
    totalRides: 'Total Rides',
    ratingLabel: 'Rating',
    walletBalance: 'GOHOP Wallet',
    myRidesTitle: 'My Rides & Bookings',
    viewAllRides: 'View All Rides',
    languageSettings: 'App Language',
    chooseLanguage: 'Choose your preferred language (updates the entire app)',
    savedPlaces: 'Saved Places',
    homeLabel: 'Home',
    workLabel: 'Work',
    paymentMethods: 'Payment Methods',
    primaryPayment: 'UPI / GPay (Default)',
    cashPayment: 'Cash & GOHOP Wallet',
    ridePreferences: 'Ride Preferences',
    helmetReminder: 'Helmet & Safety Check Reminder',
    acPreference: 'Prefer AC Cabs & Carpools',
    liveTripSharing: 'Auto-share Live Trip with SOS Contact',
    safetyAndSos: 'Safety & SOS Center',
    openSafetyCenter: 'Open 24/7 Safety Center',
    signOut: 'Sign Out',
    signInNow: 'Sign In / Switch Account',
  },
  hi: {
    // Navbar & Portal Banner
    safety: 'सुरक्षा',
    signIn: 'साइन इन',
    quickPortalPreview: 'त्वरित पोर्टल पूर्वावलोकन',
    rolePassenger: 'यात्री',
    roleDriver: 'ड्राइवर',
    roleAdmin: 'एडमिन',
    languageLabel: 'भाषा',

    // Hero
    heroTag: 'भारत का एकीकृत शहरी और हाईवे राइड ऐप',
    heroTitlePart1: 'शहर के ट्रैफ़िक को मात दें।',
    heroTitlePart2: 'यात्रा साझा करें',
    heroTitlePart3: 'हाईवे पर।',
    heroSubtitle:
      'रोज़मर्रा की भीड़ के लिए रैपिडो-स्टाइल बाइक या ऑटो लें, या किफ़ायती इंटरसिटी यात्राओं के लिए सत्यापित ड्राइवरों के साथ ब्लाब्लाकार-स्टाइल कारपूल करें।',

    // Booking Widget
    cityRidesTab: 'सिटी राइड्स',
    intercityCarpoolTab: 'इंटरसिटी कारपूल',
    pickupLabel: 'पिकअप लोकेशन',
    pickupPlaceholder: 'पिकअप स्थान दर्ज करें',
    destinationLabel: 'गंतव्य',
    destinationPlaceholder: 'आप कहाँ जाना चाहते हैं?',
    departureCityLabel: 'प्रस्थान शहर',
    departureCityPlaceholder: 'कहाँ से निकल रहे हैं...',
    destinationCityLabel: 'गंतव्य शहर',
    destinationCityPlaceholder: 'कहाँ जा रहे हैं...',
    modeBike: 'बाइक',
    modeBikePrice: '₹35 से शुरू',
    modeAuto: 'ऑटो',
    modeAutoPrice: '₹50 से शुरू',
    modeCab: 'कैब',
    modeCabPrice: '₹90 से शुरू',
    seeAvailableRides: 'उपलब्ध राइड्स और किराया देखें',
    searchSharedRides: 'शेयर्ड राइड्स खोजें',

    // Proof Stats
    statTimeValue: '3 मिनट',
    statTimeLabel: 'औसत सिटी पिकअप',
    statFeeValue: '₹0',
    statFeeLabel: 'कोई छिपा शुल्क नहीं',
    statVerifiedValue: '100%',
    statVerifiedLabel: 'सरकारी आईडी सत्यापित',

    // Mobility Categories
    dualMobilityBadge: 'डुअल मोबिलिटी सिस्टम',
    oneAppTitle: 'एक ऐप। हर यात्रा की ज़रूरत।',
    oneAppSub: 'ऑफ़िस की भीड़ से निकलें या सेकंडों में आरामदायक इंटरसिटी सीट बुक करें।',
    startsAt: 'शुरुआती किराया',
    book: 'बुक करें',
    rideOptions: {
      bike: {
        title: 'GOHOP बाइक',
        description: 'ट्रैफ़िक में सबसे तेज़। हेलमेट साथ मिलेगा।',
        tag: 'सबसे तेज़ और किफ़ायती',
      },
      auto: {
        title: 'GOHOP ऑटो',
        description: 'सीधे दरवाज़े से पिकअप, बिना मीटर या झंझट के।',
        tag: 'सबसे लोकप्रिय',
      },
      cab_economy: {
        title: 'GOHOP मिनी कैब',
        description: 'रोज़ाना सफ़र के लिए किफ़ायती कॉम्पैक्ट एसी कारें।',
        tag: '',
      },
      cab_premium: {
        title: 'GOHOP प्राइम सेडान',
        description: 'टॉप-रेटेड ड्राइवर, ज़्यादा लेगरूम वाली प्रीमियम सेडान।',
        tag: 'अतिरिक्त आराम',
      },
    },

    // Highway Carpool
    highwayCarpoolBadge: 'हाईवे कारपूल',
    popularRoutesTitle: 'लोकप्रिय सत्यापित रूट्स',
    popularRoutesSub: 'बस या फ़्लाइट के मुकाबले बहुत कम किराए में प्राइवेट कार से सफ़र करें।',
    verified: 'सत्यापित',
    perSeat: '/सीट',
    seatsLeft: 'सीटें बची हैं',
    selectThisRide: 'यह राइड चुनें',

    // Partner CTA
    partnerBadge: 'GOHOP के साथ जुड़ें',
    partnerTitle: 'बाइक, ऑटो है या शहर से बाहर जा रहे हैं? हर ट्रिप पर कमाएं।',
    partnerDesc:
      'शून्य कमीशन पर दैनिक कमाई करें या सत्यापित सह-यात्रियों के साथ हाईवे ईंधन खर्च बचाएं।',
    perkPayouts: 'दैनिक तुरंत भुगतान',
    perkInsurance: '₹5 लाख दुर्घटना बीमा',
    openDriverHub: 'ड्राइवर पार्टनर हब खोलें',
    publishRoute: 'हाईवे रूट पब्लिश करें',

    // Footer
    footerTagline: 'पूरे भारत में तेज़ शहरी राइड्स और भरोसेमंद हाईवे कारपूलिंग।',
    footerQuickLinks: 'त्वरित लिंक',
    footerSupport: 'अकाउंट और भाषा',
    footerCopyright: '© 2026 GOHOP मोबिलिटी। सर्वाधिकार सुरक्षित।',
    footerCityRides: 'सिटी राइड्स',
    footerIntercityPool: 'इंटरसिटी पूल',
    footerSafety: 'सुरक्षा',
    footerProfile: 'प्रोफ़ाइल',

    // Intercity Banner on City Screen
    intercityPromoTitle: 'बाहर जाने की योजना बना रहे हैं?',
    intercityPromoDesc:
      'सत्यापित ड्राइवरों, हाईवे रूट्स और सीट किराए देखने के लिए हमारी अलग इंटरसिटी कारपूल स्क्रीन पर जाएं।',
    exploreIntercityPool: 'इंटरसिटी कारपूल खोलें',

    // Navigation Tabs
    tabCityRide: 'सिटी राइड',
    tabCarpool: 'कारपूल',
    tabMyTrips: 'मेरी यात्राएं',
    tabSafety: 'सुरक्षा',
    tabProfile: 'प्रोफ़ाइल',
    tabCockpit: 'कॉकपिट',
    tabOfferCarpool: 'कारपूल दें',
    tabEarnings: 'कमाई',

    // HeaderBar
    switchPortal: 'पोर्टल बदलें',

    // Profile Screen
    profileTitle: 'मेरी प्रोफ़ाइल और सेटिंग्स',
    guestUser: 'GOHOP यात्री',
    verifiedRider: 'सरकारी आईडी सत्यापित',
    editProfile: 'प्रोफ़ाइल संपादित करें',
    saveChanges: 'बदलाव सहेजें',
    cancel: 'रद्द करें',
    fullName: 'पूरा नाम',
    phoneNumber: 'फ़ोन नंबर',
    emailAddress: 'ईमेल पता',
    emergencyContact: 'आपातकालीन SOS संपर्क',
    totalRides: 'कुल राइड्स',
    ratingLabel: 'रेटिंग',
    walletBalance: 'GOHOP वॉलेट',
    myRidesTitle: 'मेरी राइड्स और बुकिंग्स',
    viewAllRides: 'सभी राइड्स देखें',
    languageSettings: 'ऐप की भाषा',
    chooseLanguage: 'अपनी पसंदीदा भाषा चुनें (पूरा ऐप तुरंत बदल जाएगा)',
    savedPlaces: 'सहेजे गए स्थान',
    homeLabel: 'घर',
    workLabel: 'ऑफ़िस',
    paymentMethods: 'भुगतान के तरीके',
    primaryPayment: 'UPI / GPay (डिफ़ॉल्ट)',
    cashPayment: 'कैश और GOHOP वॉलेट',
    ridePreferences: 'राइड प्राथमिकताएं',
    helmetReminder: 'हेलमेट और सुरक्षा जांच रिमाइंडर',
    acPreference: 'AC कैब और कारपूल पसंद करें',
    liveTripSharing: 'SOS संपर्क के साथ लाइव ट्रिप ऑटो-शेयर करें',
    safetyAndSos: 'सुरक्षा और SOS केंद्र',
    openSafetyCenter: '24/7 सुरक्षा केंद्र खोलें',
    signOut: 'साइन आउट',
    signInNow: 'साइन इन / अकाउंट बदलें',
  },
  te: {
    // Navbar & Portal Banner
    safety: 'భద్రత',
    signIn: 'సైన్ ఇన్',
    quickPortalPreview: 'త్వరిత పోర్టల్ ప్రివ్యూ',
    rolePassenger: 'ప్రయాణికుడు',
    roleDriver: 'డ్రైవర్',
    roleAdmin: 'అడ్మిన్',
    languageLabel: 'భాష',

    // Hero
    heroTag: 'భారతదేశపు సమగ్ర నగర & హైవే రైడ్ యాప్',
    heroTitlePart1: 'నగర ట్రాఫిక్‌ను దాటండి.',
    heroTitlePart2: 'ప్రయాణాన్ని పంచుకోండి',
    heroTitlePart3: 'హైవేల మీద.',
    heroSubtitle:
      'రోజువారీ రద్దీ కోసం రాపిడో-స్టైల్ బైక్ లేదా ఆటో ఎక్కండి, లేదా తక్కువ ధరలో ఇంటర్‌సిటీ ప్రయాణాల కోసం ధృవీకరించిన డ్రైవర్లతో బ్లాబ్లాకార్-స్టైల్ కార్పూల్ చేయండి.',

    // Booking Widget
    cityRidesTab: 'సిటీ రైడ్స్',
    intercityCarpoolTab: 'ఇంటర్‌సిటీ కార్పూల్',
    pickupLabel: 'పికప్ స్థలం',
    pickupPlaceholder: 'పికప్ ప్రాంతాన్ని నమోదు చేయండి',
    destinationLabel: 'గమ్యస్థానం',
    destinationPlaceholder: 'మీరు ఎక్కడికి వెళ్లాలనుకుంటున్నారు?',
    departureCityLabel: 'బయలుదేరే నగరం',
    departureCityPlaceholder: 'ఎక్కడి నుండి బయలుదేరుతున్నారు...',
    destinationCityLabel: 'గమ్య నగరం',
    destinationCityPlaceholder: 'ఎక్కడికి వెళ్తున్నారు...',
    modeBike: 'బైక్',
    modeBikePrice: '₹35 నుండి',
    modeAuto: 'ఆటో',
    modeAutoPrice: '₹50 నుండి',
    modeCab: 'క్యాబ్',
    modeCabPrice: '₹90 నుండి',
    seeAvailableRides: 'అందుబాటులో ఉన్న రైడ్స్ & ధరలు చూడండి',
    searchSharedRides: 'షేర్డ్ రైడ్స్ వెతకండి',

    // Proof Stats
    statTimeValue: '3 నిమిషాలు',
    statTimeLabel: 'సగటు సిటీ పికప్',
    statFeeValue: '₹0',
    statFeeLabel: 'దాచిన ఛార్జీలు లేవు',
    statVerifiedValue: '100%',
    statVerifiedLabel: 'ప్రభుత్వ ID ధృవీకరించబడింది',

    // Mobility Categories
    dualMobilityBadge: 'డ్యూయల్ మొబిలిటీ సిస్టమ్',
    oneAppTitle: 'ఒకే యాప్. ప్రతి ప్రయాణ అవసరం.',
    oneAppSub: 'ఆఫీస్ రద్దీని సులభంగా దాటండి లేదా క్షణాల్లో సౌకర్యవంతమైన ఇంటర్‌సిటీ సీట్లు బుక్ చేయండి.',
    startsAt: 'ప్రారంభ ధర',
    book: 'బుక్ చేయండి',
    rideOptions: {
      bike: {
        title: 'GOHOP బైక్',
        description: 'ట్రాఫిక్‌లో అత్యంత వేగవంతమైనది. హెల్మెట్ ఇవ్వబడుతుంది.',
        tag: 'వేగవంతం & బడ్జెట్',
      },
      auto: {
        title: 'GOHOP ఆటో',
        description: 'నేరుగా ఇంటి వద్ద పికప్, మీటర్ లేదా ఇబ్బందులు లేవు.',
        tag: 'అత్యంత ప్రజాదరణ',
      },
      cab_economy: {
        title: 'GOHOP మినీ క్యాబ్',
        description: 'రోజువారీ ప్రయాణానికి తక్కువ ధరలో కాంపాక్ట్ AC కార్లు.',
        tag: '',
      },
      cab_premium: {
        title: 'GOHOP ప్రైమ్ సెడాన్',
        description: 'టాప్-రేటెడ్ డ్రైవర్లు, అదనపు లెగ్‌రూమ్‌తో ప్రీమియం సెడాన్లు.',
        tag: 'అదనపు సౌకర్యం',
      },
    },

    // Highway Carpool
    highwayCarpoolBadge: 'హైవే కార్పూల్',
    popularRoutesTitle: 'ప్రముఖ ధృవీకరించిన రూట్లు',
    popularRoutesSub: 'బస్సు లేదా విమాన ధరలలో కొంత భాగంతోనే ప్రైవేట్ కార్లలో ప్రయాణించండి.',
    verified: 'ధృవీకరించబడింది',
    perSeat: '/సీటు',
    seatsLeft: 'సీట్లు మిగిలి ఉన్నాయి',
    selectThisRide: 'ఈ రైడ్ ఎంచుకోండి',

    // Partner CTA
    partnerBadge: 'GOHOP తో భాగస్వామి అవ్వండి',
    partnerTitle: 'బైక్, ఆటో ఉందా లేదా ఊరు వెళ్తున్నారా? ప్రతి ట్రిప్‌లో సంపాదించండి.',
    partnerDesc:
      'జీరో కమీషన్‌తో రోజువారీ సంపాదన పొందండి లేదా ధృవీకరించిన సహ-ప్రయాణికులతో హైవే ఇంధన ఖర్చులను ఆదా చేయండి.',
    perkPayouts: 'రోజువారీ తక్షణ చెల్లింపులు',
    perkInsurance: '₹5 లక్షల ప్రమాద బీమా',
    openDriverHub: 'డ్రైవర్ పార్ట్‌నర్ హబ్ తెరవండి',
    publishRoute: 'హైవే రూట్ పబ్లిష్ చేయండి',

    // Footer
    footerTagline: 'భారతదేశం అంతటా వేగవంతమైన సిటీ రైడ్స్ & నమ్మకమైన హైవే కార్పూలింగ్.',
    footerQuickLinks: 'త్వరిత లింక్‌లు',
    footerSupport: 'ఖాతా & భాష',
    footerCopyright: '© 2026 GOHOP మొబిలిటీ. సర్వ హక్కులు ప్రత్యేకించబడినవి.',
    footerCityRides: 'సిటీ రైడ్స్',
    footerIntercityPool: 'ఇంటర్‌సిటీ పూల్',
    footerSafety: 'భద్రత',
    footerProfile: 'ప్రొఫైల్',

    // Intercity Banner on City Screen
    intercityPromoTitle: 'వేరే ఊరికి ప్రయాణం ప్లాన్ చేస్తున్నారా?',
    intercityPromoDesc:
      'ధృవీకరించిన డ్రైవర్లు, హైవే రూట్లు మరియు సీటు ధరలను చూడటానికి మా ప్రత్యేక ఇంటర్‌సిటీ కార్పూల్ స్క్రీన్‌కు వెళ్లండి.',
    exploreIntercityPool: 'ఇంటర్‌సిటీ కార్పూల్ తెరవండి',

    // Navigation Tabs
    tabCityRide: 'సిటీ రైడ్',
    tabCarpool: 'కార్పూల్',
    tabMyTrips: 'నా ట్రిప్పులు',
    tabSafety: 'భద్రత',
    tabProfile: 'ప్రొఫైల్',
    tabCockpit: 'కాక్‌పిట్',
    tabOfferCarpool: 'కార్పూల్ ఇవ్వండి',
    tabEarnings: 'సంపాదన',

    // HeaderBar
    switchPortal: 'పోర్టల్ మార్చండి',

    // Profile Screen
    profileTitle: 'నా ప్రొఫైల్ & సెట్టింగ్స్',
    guestUser: 'GOHOP ప్రయాణికుడు',
    verifiedRider: 'ప్రభుత్వ ID ధృవీకరించబడింది',
    editProfile: 'ప్రొఫైల్ సవరించండి',
    saveChanges: 'మార్పులను సేవ్ చేయండి',
    cancel: 'రద్దు చేయండి',
    fullName: 'పూర్తి పేరు',
    phoneNumber: 'ఫోన్ నంబర్',
    emailAddress: 'ఇమెయిల్ చిరునామా',
    emergencyContact: 'అత్యవసర SOS నంబర్',
    totalRides: 'మొత్తం రైడ్స్',
    ratingLabel: 'రేటింగ్',
    walletBalance: 'GOHOP వాలెట్',
    myRidesTitle: 'నా రైడ్స్ & బుకింగ్స్',
    viewAllRides: 'అన్ని రైడ్స్ చూడండి',
    languageSettings: 'యాప్ భాష',
    chooseLanguage: 'మీకు నచ్చిన భాషను ఎంచుకోండి (యాప్ మొత్తం మారుతుంది)',
    savedPlaces: 'సేవ్ చేసిన స్థలాలు',
    homeLabel: 'ఇల్లు',
    workLabel: 'ఆఫీస్',
    paymentMethods: 'చెల్లింపు పద్ధతులు',
    primaryPayment: 'UPI / GPay (డిఫాల్ట్)',
    cashPayment: 'నగదు & GOHOP వాలెట్',
    ridePreferences: 'రైడ్ ప్రాధాన్యతలు',
    helmetReminder: 'హెల్మెట్ & భద్రతా తనిఖీ రిమైండర్',
    acPreference: 'AC క్యాబ్స్ & కార్పూల్స్ ఎంచుకోండి',
    liveTripSharing: 'SOS నంబర్‌కు లైవ్ ట్రిప్ ఆటో-షేర్ చేయండి',
    safetyAndSos: 'భద్రత & SOS కేంద్రం',
    openSafetyCenter: '24/7 భద్రతా కేంద్రం తెరవండి',
    signOut: 'సైన్ అవుట్',
    signInNow: 'సైన్ ఇన్ / ఖాతా మార్చండి',
  },
} as const;

export function useTranslation() {
  const { language, setLanguage } = useLanguageStore();
  return {
    language,
    setLanguage,
    t: translations[language] ?? translations.en,
  };
}
