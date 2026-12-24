export type LangCode = string;

export interface LangInfo {
  code: LangCode;
  nativeName: string;
  englishName: string;
  rtl?: boolean;
}

export const LANGUAGES: LangInfo[] = [
  { code: 'en', nativeName: 'English', englishName: 'English' },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish' },
  { code: 'fr', nativeName: 'Français', englishName: 'French' },
  { code: 'de', nativeName: 'Deutsch', englishName: 'German' },
  { code: 'pt', nativeName: 'Português', englishName: 'Portuguese' },
  { code: 'it', nativeName: 'Italiano', englishName: 'Italian' },
  { code: 'ru', nativeName: 'Русский', englishName: 'Russian' },
  { code: 'ja', nativeName: '日本語', englishName: 'Japanese' },
  { code: 'ko', nativeName: '한국어', englishName: 'Korean' },
  { code: 'zh', nativeName: '中文 (简体)', englishName: 'Chinese (Simplified)' },
  { code: 'zh-TW', nativeName: '中文 (繁體)', englishName: 'Chinese (Traditional)' },
  { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', rtl: true },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali' },
  { code: 'ur', nativeName: 'اردو', englishName: 'Urdu', rtl: true },
  { code: 'pa', nativeName: 'ਪੰਜਾਬੀ', englishName: 'Punjabi' },
  { code: 'tr', nativeName: 'Türkçe', englishName: 'Turkish' },
  { code: 'vi', nativeName: 'Tiếng Việt', englishName: 'Vietnamese' },
  { code: 'id', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian' },
  { code: 'ms', nativeName: 'Bahasa Melayu', englishName: 'Malay' },
  { code: 'tl', nativeName: 'Filipino / Tagalog', englishName: 'Filipino' },
  { code: 'th', nativeName: 'ไทย', englishName: 'Thai' },
  { code: 'pl', nativeName: 'Polski', englishName: 'Polish' },
  { code: 'nl', nativeName: 'Nederlands', englishName: 'Dutch' },
  { code: 'uk', nativeName: 'Українська', englishName: 'Ukrainian' },
  { code: 'ro', nativeName: 'Română', englishName: 'Romanian' },
  { code: 'el', nativeName: 'Ελληνικά', englishName: 'Greek' },
  { code: 'cs', nativeName: 'Čeština', englishName: 'Czech' },
  { code: 'sv', nativeName: 'Svenska', englishName: 'Swedish' },
  { code: 'hu', nativeName: 'Magyar', englishName: 'Hungarian' },
  { code: 'da', nativeName: 'Dansk', englishName: 'Danish' },
  { code: 'no', nativeName: 'Norsk', englishName: 'Norwegian' },
  { code: 'fi', nativeName: 'Suomi', englishName: 'Finnish' },
  { code: 'he', nativeName: 'עברית', englishName: 'Hebrew', rtl: true },
  { code: 'fa', nativeName: 'فارسی', englishName: 'Persian (Farsi)', rtl: true },
  { code: 'sw', nativeName: 'Kiswahili', englishName: 'Swahili' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu' },
  { code: 'mr', nativeName: 'मराठी', englishName: 'Marathi' },
  { code: 'gu', nativeName: 'ગુજરાતી', englishName: 'Gujarati' },
  { code: 'kn', nativeName: 'ಕನ್ನಡ', englishName: 'Kannada' },
  { code: 'ml', nativeName: 'മലയാളം', englishName: 'Malayalam' },
  { code: 'or', nativeName: 'ଓଡ଼ିଆ', englishName: 'Odia' },
  { code: 'as', nativeName: 'অসমীয়া', englishName: 'Assamese' },
  { code: 'si', nativeName: 'සිංහල', englishName: 'Sinhala' },
  { code: 'ne', nativeName: 'नेपाली', englishName: 'Nepali' },
  { code: 'my', nativeName: 'မြန်မာဘာသာ', englishName: 'Burmese' },
  { code: 'km', nativeName: 'ភាសាខ្មែរ', englishName: 'Khmer' },
  { code: 'lo', nativeName: 'ລາວ', englishName: 'Lao' },
  { code: 'jv', nativeName: 'Basa Jawa', englishName: 'Javanese' },
  { code: 'su', nativeName: 'Basa Sunda', englishName: 'Sundanese' },
  { code: 'sk', nativeName: 'Slovenčina', englishName: 'Slovak' },
  { code: 'bg', nativeName: 'Български', englishName: 'Bulgarian' },
  { code: 'sr', nativeName: 'Српски', englishName: 'Serbian' },
  { code: 'hr', nativeName: 'Hrvatski', englishName: 'Croatian' },
  { code: 'bs', nativeName: 'Bosanski', englishName: 'Bosnian' },
  { code: 'sl', nativeName: 'Slovenščina', englishName: 'Slovenian' },
  { code: 'sq', nativeName: 'Shqip', englishName: 'Albanian' },
  { code: 'mk', nativeName: 'Македонски', englishName: 'Macedonian' },
  { code: 'be', nativeName: 'Беларуская', englishName: 'Belarusian' },
  { code: 'lt', nativeName: 'Lietuvių', englishName: 'Lithuanian' },
  { code: 'lv', nativeName: 'Latviešu', englishName: 'Latvian' },
  { code: 'et', nativeName: 'Eesti', englishName: 'Estonian' },
  { code: 'is', nativeName: 'Íslenska', englishName: 'Icelandic' },
  { code: 'ga', nativeName: 'Gaeilge', englishName: 'Irish' },
  { code: 'cy', nativeName: 'Cymraeg', englishName: 'Welsh' },
  { code: 'gd', nativeName: 'Gàidhlig', englishName: 'Scottish Gaelic' },
  { code: 'br', nativeName: 'Brezhoneg', englishName: 'Breton' },
  { code: 'ca', nativeName: 'Català', englishName: 'Catalan' },
  { code: 'eu', nativeName: 'Euskara', englishName: 'Basque' },
  { code: 'gl', nativeName: 'Galego', englishName: 'Galician' },
  { code: 'oc', nativeName: 'Occitan', englishName: 'Occitan' },
  { code: 'co', nativeName: 'Corsu', englishName: 'Corsican' },
  { code: 'mt', nativeName: 'Malti', englishName: 'Maltese' },
  { code: 'lb', nativeName: 'Lëtzebuergesch', englishName: 'Luxembourgish' },
  { code: 'fy', nativeName: 'Frysk', englishName: 'Western Frisian' },
  { code: 'fo', nativeName: 'Føroyskt', englishName: 'Faroese' },
  { code: 'af', nativeName: 'Afrikaans', englishName: 'Afrikaans' },
  { code: 'am', nativeName: 'አማርኛ', englishName: 'Amharic' },
  { code: 'ti', nativeName: 'ትግርኛ', englishName: 'Tigrinya' },
  { code: 'om', nativeName: 'Afaan Oromoo', englishName: 'Oromo' },
  { code: 'so', nativeName: 'Soomaali', englishName: 'Somali' },
  { code: 'ha', nativeName: 'Hausa', englishName: 'Hausa' },
  { code: 'yo', nativeName: 'Yorùbá', englishName: 'Yoruba' },
  { code: 'ig', nativeName: 'Igbo', englishName: 'Igbo' },
  { code: 'zu', nativeName: 'isiZulu', englishName: 'Zulu' },
  { code: 'xh', nativeName: 'isiXhosa', englishName: 'Xhosa' },
  { code: 'st', nativeName: 'Sesotho', englishName: 'Southern Sotho' },
  { code: 'tn', nativeName: 'Setswana', englishName: 'Tswana' },
  { code: 'sn', nativeName: 'chiShona', englishName: 'Shona' },
  { code: 'rw', nativeName: 'Ikinyarwanda', englishName: 'Kinyarwanda' },
  { code: 'lg', nativeName: 'Luganda', englishName: 'Luganda' },
  { code: 'ny', nativeName: 'Chichewa', englishName: 'Chichewa' },
  { code: 'mg', nativeName: 'Malagasy', englishName: 'Malagasy' },
  { code: 'ka', nativeName: 'ქართული', englishName: 'Georgian' },
  { code: 'hy', nativeName: 'Հայերեն', englishName: 'Armenian' },
  { code: 'az', nativeName: 'Azərbaycan dili', englishName: 'Azerbaijani' },
  { code: 'kk', nativeName: 'Қазақ тілі', englishName: 'Kazakh' },
  { code: 'uz', nativeName: 'Oʻzbekcha', englishName: 'Uzbek' },
  { code: 'ky', nativeName: 'Кыргызча', englishName: 'Kyrgyz' },
  { code: 'tg', nativeName: 'Тоҷикӣ', englishName: 'Tajik' },
  { code: 'tk', nativeName: 'Türkmençe', englishName: 'Turkmen' },
  { code: 'mn', nativeName: 'Монгол', englishName: 'Mongolian' },
  { code: 'ps', nativeName: 'پښتو', englishName: 'Pashto', rtl: true },
  { code: 'ku', nativeName: 'Kurdî / کوردی', englishName: 'Kurdish' },
  { code: 'sd', nativeName: 'سنڌي', englishName: 'Sindhi', rtl: true },
  { code: 'yi', nativeName: 'ייִדיש', englishName: 'Yiddish', rtl: true },
  { code: 'bo', nativeName: 'བོད་ཡིག', englishName: 'Tibetan' },
  { code: 'ug', nativeName: 'ئۇيغۇرچە', englishName: 'Uyghur', rtl: true },
  { code: 'mi', nativeName: 'Te Reo Māori', englishName: 'Maori' },
  { code: 'haw', nativeName: 'ʻŌlelo Hawaiʻi', englishName: 'Hawaiian' },
  { code: 'sm', nativeName: 'Gagana Samoa', englishName: 'Samoan' },
  { code: 'ht', nativeName: 'Kreyòl Ayisyen', englishName: 'Haitian Creole' },
  { code: 'qu', nativeName: 'Runasimi', englishName: 'Quechua' },
  { code: 'gn', nativeName: 'Avañeʼẽ', englishName: 'Guarani' },
  { code: 'eo', nativeName: 'Esperanto', englishName: 'Esperanto' },
  { code: 'la', nativeName: 'Latina', englishName: 'Latin' },
];

export interface TranslationBundle {
  // Title & Menu
  gameTitleLine1: string;
  gameTitleLine2: string;
  newGame: string;
  continueGame: string;
  floorMap: string;
  settings: string;
  howToPlay: string;
  languageLabel: string;
  menuFooter: string;
  howToPlayText: string;
  nightLabel: string;
  // Intro CRT
  introCamText: string;
  introAwakeText: string;
  clickOrKeySkip: string;
  clickOrEscSkip: string;
  skipBtn: string;
  // HUD & Controls
  powerLabel: string;
  usageLabel: string;
  ammoLabel: string;
  reloadingTag: string;
  leftDoorBtn: string;
  rightDoorBtn: string;
  leftLightBtn: string;
  rightLightBtn: string;
  camerasBtn: string;
  closeCamerasBtn: string;
  equipGunBtn: string;
  unequipGunBtn: string;
  flashlightBtn: string;
  reloadBtn: string;
  actBtn: string;
  pauseBtn: string;
  fireBtn: string;
  mapBtn: string;
  goOutsideBtn: string;
  goBackInBtn: string;
  clockAm: string;
  clockPm: string;
  // Day shift & tasks
  dayShiftTitle: string;
  choreTrash: string;
  choreTables: string;
  choreAnimatronics: string;
  choreScrap: string;
  chorePower: string;
  choreDoors: string;
  choreHint: string;
  homeTitle: string;
  homeNightProgress: string;
  moneyLabel: string;
  shopHint: string;
  // Shop items
  shopSnack: string;
  shopAmmo: string;
  shopScrap: string;
  // Pause & Settings
  pausedTitle: string;
  resumeBtn: string;
  leaveMenuBtn: string;
  backBtn: string;
  volumeLabel: string;
  sensitivityLabel: string;
  qualityLabel: string;
  qualityLow: string;
  qualityBalanced: string;
  qualityHigh: string;
  // Time Card
  timeCardEmployer: string;
  timeCardRole: string;
  timeCardNightOf: string;
  timeCardWage: string;
  timeCardHours: string;
  timeCardPayRate: string;
  timeCardClockedIn: string;
  timeCardStatus1: string;
  timeCardStatus2: string;
  timeCardStatus3: string;
  timeCardStatus4: string;
  tipPrefix: string;
  tips: [string, string, string, string, string];
  // Toasts
  toastRefueled: string;
  toastNeedScrap: string;
  toastDoorReinforced: string;
  toastDoorMaxed: string;
  toastLeftSide: string;
  toastRightSide: string;
  toastAllChores: string;
  toastDayStart: string;
  toastNightStart: string;
  toastNightBonus: string;
  toastOutside: string;
  toastNotEnoughMoney: string;
  toastBought: string;
  toastHomeNight: string;
  toastAnimShutdown: string;
  // Rooms & Cams
  camStage: string;
  camDining: string;
  camWestHall: string;
  camEastHall: string;
  camNapRoom: string;
  camPartsService: string;
  camKitchen: string;
  camOffice: string;
  youMarker: string;
  mapLegendTitle: string;
  mapLegendClose: string;
  // Animatronics
  animPip: string;
  animTutor: string;
  animGideon: string;
  animBeatrice: string;
  animRuinedPip: string;
  animClancy: string;
  animOona: string;
  weaponNone: string;
  weaponPistol: string;
  weaponShotgun: string;
  shellAmmoLabel: string;
  // Cinematics
  cineMainHall: string;
  cineCarousel: string;
  cineStage: string;
  cineOffice: string;
  cineIntro1: string;
  cineIntro2: string;
  cineIntro3: string;
  cineIntro4: string;
  cineIntro5: string;
  cineIntro6: string;
  cineDay1: string;
  cineWin1: string;
  cineWin2: string;
  cineWin3: string;
  // Story Header & 10 scenes
  storyHeader: string;
  storyScenes: [string, string, string, string, string, string, string, string, string, string];
  // Death & Win
  caughtTitle: string;
  caughtBody: string;
  tryAgainBtn: string;
  survivedTitle: string;
  survivedBody: string;
  backToMenuBtn: string;
  // 3D Map Signs & Animatronic Props
  signPipsPlayhouse: string;
  signKindergarten: string;
  signStoryTime: string;
  signCornerShop: string;
  signDoorQ: string;
  signDoorE: string;
  signPosterRules: string;
  tutorBoardLetters: string;
  tutorBoardWords: string;
  // 3D Cutscene Papers & Props
  cinePropJobsHeader: string;
  cinePropResume: string;
  cinePropLicenseTitle: string;
  cinePropLicenseSub: string;
  cinePropClosed: string;
  cinePropCheckIssuer: string;
  cinePropCheckNo: string;
  cinePropCheckPayTo: string;
  cinePropCheckMemo: string;
  cinePropCheckStamp: string;
  cinePropHospHeader: string;
  cinePropHospPatient: string;
  cinePropHospCare: string;
  cinePropHospPastDue: string;
  cinePropHospFinal: string;
  cinePropEvictLine1: string;
  cinePropEvictLine2: string;
  cinePropEvictPay: string;
  cinePropEvictTenant: string;
  cinePropEvictApt: string;
  cinePropHelpWanted: string;
  cinePropGuardRole: string;
  cinePropStartTonight: string;
  cinePropPerHr: string;
  cinePropNoExp: string;
  cinePropCall: string;
  cinePropHiringOpen: string;
  // Map rooms additional
  roomPlayArea: string;
  roomBallPit: string;
  roomClassroom: string;
  roomSnackCorner: string;
  cctvPowerLeft: string;
  cctvUsage: string;
  cctvRec: string;
  // Search, Entry door & Post-Night-5 2-Day Shift
  searchLanguage: string;
  noLanguageFound: string;
  entryDoorPrompt: string;
  enterKindergartenPrompt: string;
  postNight5DayLabel: string;
  finishDayBtn: string;
  toastDay1of2Done: string;
  signEntrance: string;
  signWelcome: string;
  // City Map & Landmarks
  cityMapBtn: string;
  cityMapTitle: string;
  cityMapTab: string;
  floorplanTab: string;
  cityPlayerHere: string;
  citySelectHint: string;
  cityStatusLabel: string;
  cityDistrictLabel: string;
  mapDragHint: string;
  cityParkLabel: string;
  cityCanalLabel: string;
  cityMainStLabel: string;
  cityMapleStLabel: string;
  cityElmStLabel: string;
  cityNorthAveLabel: string;
  cityIndustrialRdLabel: string;
  cityHwy9Label: string;
  lmKindergartenDistrict: string;
  lmKindergartenStatusNight: string;
  lmKindergartenStatusDay: string;
  lmKindergartenStatusIdle: string;
  lmKindergartenDetail: string;
  lmShopDistrict: string;
  lmShopStatusOpen: string;
  lmShopStatusIdle: string;
  lmShopDetail: string;
  lmHomeName: string;
  lmHomeDistrict: string;
  lmHomeStatusHome: string;
  lmHomeStatusIdle: string;
  lmHomeDetail: string;
  lmHospitalName: string;
  lmHospitalDistrict: string;
  lmHospitalStatus: string;
  lmHospitalDetail: string;
  lmLaundromatName: string;
  lmLaundromatDistrict: string;
  lmLaundromatStatus: string;
  lmLaundromatDetail: string;
  lmWarehouseName: string;
  lmWarehouseDistrict: string;
  lmWarehouseStatus: string;
  lmWarehouseDetail: string;
  lmHighwayName: string;
  lmHighwayDistrict: string;
  lmHighwayStatus: string;
  lmHighwayDetail: string;
}

export const EN: TranslationBundle = {
  gameTitleLine1: 'Five Nights at Pip’s',
  gameTitleLine2: 'Kindergarten',
  newGame: 'New Game',
  continueGame: 'Continue',
  floorMap: 'Floorplan Map',
  settings: 'Settings',
  howToPlay: 'How to Play',
  languageLabel: 'Language',
  menuFooter: 'An original survival-horror experience. Watch the halls, manage power, and survive until 6 AM.',
  howToPlayText:
    'Survive from 12 AM to 6 AM. WASD moves, Shift sprints, Mouse / Arrow keys look. Equip weapons with V (9mm Pistol), H (12G Shotgun), or G (Unequip/Holster); fire with Click / J / Enter, R reloads, F toggles flashlight. Press Space or 1–6 for CCTV cameras (WASD or hold-press pans). Q/E closes doors, Z/X flashes hall lights. After 6 AM complete chores (E / Click), refuel the generator, reinforce doors with scrap, or visit the Corner Shop [O]. Esc pauses.',
  nightLabel: 'Night',
  introCamText: 'CAM 01 · SHOW STAGE · MOTION DETECTED',
  introAwakeText: 'IT IS AWAKE.',
  clickOrKeySkip: 'Click or press any key to skip',
  clickOrEscSkip: 'Click or press Esc to skip',
  skipBtn: 'SKIP',
  powerLabel: 'Power',
  usageLabel: 'Usage',
  ammoLabel: 'Ammo',
  reloadingTag: 'reloading',
  leftDoorBtn: 'Left Door [Q]',
  rightDoorBtn: 'Right Door [E]',
  leftLightBtn: 'Left Light [Z]',
  rightLightBtn: 'Right Light [X]',
  camerasBtn: 'Cameras [Space]',
  closeCamerasBtn: 'Close Cams [Space]',
  equipGunBtn: 'Equip Gun [G]',
  unequipGunBtn: 'Holster [G]',
  flashlightBtn: 'Flashlight [F]',
  reloadBtn: 'Reload [R]',
  actBtn: 'Interact [E]',
  pauseBtn: 'Pause [Esc]',
  fireBtn: 'FIRE',
  mapBtn: 'Map [M]',
  goOutsideBtn: 'Go Outside [O]',
  goBackInBtn: 'Back Inside [O]',
  clockAm: 'AM',
  clockPm: 'PM',
  dayShiftTitle: 'Day Shift',
  choreTrash: 'Trash',
  choreTables: 'Tables',
  choreAnimatronics: 'Service Bots',
  choreScrap: 'Scrap',
  chorePower: 'Gen Power',
  choreDoors: 'Doors',
  choreHint: 'E / Click: do chore · N: start next night',
  homeTitle: 'Lucas Benjamin Reed',
  homeNightProgress: 'Home · Night {n} of 2 — Walk to your bed to rest',
  moneyLabel: 'Cash',
  shopHint: 'Corner Shop · Press 1, 2 or 3 to buy',
  shopSnack: 'Energy Snack (+15% power)',
  shopAmmo: 'Ammo Pack (+8 9mm / +4 Shells)',
  shopScrap: 'Steel Door Scrap (+1)',
  pausedTitle: 'PAUSED',
  resumeBtn: 'Resume Shift',
  leaveMenuBtn: 'Leave to Main Menu',
  backBtn: 'Back',
  volumeLabel: 'Master Volume',
  sensitivityLabel: 'Look Sensitivity',
  qualityLabel: 'Graphics Quality',
  qualityLow: 'Performance',
  qualityBalanced: 'Balanced',
  qualityHigh: 'High Detail',
  timeCardEmployer: 'PIP’S KINDERGARTEN & PLAYHOUSE',
  timeCardRole: 'SECURITY NIGHT SHIFT · LUCAS REED',
  timeCardNightOf: 'Night {n} of 5',
  timeCardWage: 'Pay Rate',
  timeCardHours: 'Shift Hours',
  timeCardPayRate: '$35.00 / HR',
  timeCardClockedIn: 'CLOCKED IN',
  timeCardStatus1: 'Checking blast door seals…',
  timeCardStatus2: 'Calibrating CCTV feeds…',
  timeCardStatus3: 'Powering stage servos…',
  timeCardStatus4: 'Good luck, Lucas.',
  tipPrefix: 'Tip:',
  tips: [
    'Gideon the Goat freezes in place while you watch him on a CCTV camera.',
    'Flash your hall lights or flashlight beam in their eyes to make them back off.',
    'Three pistol hits shut an animatronic offline for 18 seconds.',
    'Reinforce blast doors during the day shift—each level costs 2 scrap.',
    'Search the classrooms, halls, and storage rooms for spare ammo boxes.',
  ],
  toastRefueled: 'Generator refueled: power at {pw}%',
  toastNeedScrap: 'Need 2 scrap to reinforce this door. Collect trash bags or service animatronics.',
  toastDoorReinforced: '{side} blast door reinforced (Level {lvl} of 5)',
  toastDoorMaxed: '{side} door is already at maximum armor.',
  toastLeftSide: 'Left',
  toastRightSide: 'Right',
  toastAllChores: 'All chores finished! Bonus ammo earned. Press N to begin tonight’s shift.',
  toastDayStart: '6 AM! You survived the night. Complete daytime chores until midnight or press N.',
  toastNightStart: 'Night {n}: Survive until 6 AM.',
  toastNightBonus: 'Night {n}: +{b} bonus ammo from chores. Survive until 6 AM.',
  toastOutside: 'Outside. Walk up to the Corner Shop counter to buy supplies.',
  toastNotEnoughMoney: 'Not enough cash.',
  toastBought: 'Purchased: {item}',
  toastHomeNight: 'Home — Night {n} of 2. Look around your apartment, then walk to your bed.',
  toastAnimShutdown: '{name} knocked offline!',
  camStage: 'Show Stage',
  camDining: 'Main Dining & Carousel',
  camWestHall: 'West Hallway',
  camEastHall: 'East Hallway',
  camNapRoom: 'Nap Room',
  camPartsService: 'Parts & Service',
  camKitchen: 'Snack Kitchen',
  camOffice: 'Security Office',
  youMarker: 'YOU',
  mapLegendTitle: 'PIP’S KINDERGARTEN · SECURITY FLOORPLAN',
  mapLegendClose: 'Click anywhere or press [M] to close',
  animPip: 'Pip the Platypus',
  animTutor: 'Tutor-Bot',
  animGideon: 'Gideon the Goat',
  animBeatrice: 'Beatrice the Beaver',
  animRuinedPip: 'Ruined Pip',
  animClancy: 'Clancy the Crocodile',
  animOona: 'Oona the Owl',
  weaponNone: 'Unarmed [G]',
  weaponPistol: '9mm Pistol [V]',
  weaponShotgun: '12G Shotgun [H]',
  shellAmmoLabel: 'Shells',
  cineMainHall: 'MAIN HALL',
  cineCarousel: 'CAROUSEL',
  cineStage: 'SHOW STAGE',
  cineOffice: 'SECURITY OFFICE',
  cineIntro1: 'Manager Voicemail: “Welcome aboard, Lucas. Front entry doors are locked—you’re on the night guard clock now.”',
  cineIntro2: '“The main dining hall and carousel are quiet after hours, so do a quick visual sweep on the cameras.”',
  cineIntro3: '“Pip, Tutor-Bot, Gideon and Beatrice are powered for stage rehearsal—don’t let their servos get near the office.”',
  cineIntro4: '“And stay sharp near the storage wing. One early prototype still wanders when nobody’s watching.”',
  cineIntro5: '“You’ve got blast doors on Q and E, hall lights on Z and X, and backup power on the meter.”',
  cineIntro6: '“Watch the halls, survive until 6 AM, and clock out for your daytime shift and $35/hr paycheck.”',
  cineDay1: '6:00 AM. The animatronic eyes dim. Time for the day shift.',
  cineWin1: '6:00 AM. The carousel slows and the music finally winds down.',
  cineWin2: 'Pip, Tutor-Bot, Gideon and Beatrice power down one by one.',
  cineWin3: 'You survived all five nights at Pip’s Kindergarten.',
  storyHeader: 'PRE-NAPK PERSONNEL FILE · LUCAS BENJAMIN REED',
  storyScenes: [
    'Six months before he ever stepped inside Pip’s Kindergarten, Lucas Benjamin Reed thought he had his life mapped out.',
    'Twenty-four years old. A cramped third-floor studio, a full-time warehouse shift, and night classes for an electrical certificate.',
    'Then everything collapsed inside three weeks. The warehouse folded overnight, and his final paycheck bounced.',
    'A flooded pothole in the rain snapped his front axle and fried his alternator. The tow driver handed him a $340 bill on the curb.',
    'No car meant no way to reach the outer factories. His savings vanished in ten days, followed by a hospital notice stamped FINAL.',
    'A yellow eviction warning slid under his door. Five days to come up with $1,450 or leave everything behind.',
    'He walked block after block filling out paper applications. Nobody was hiring. Soaked and down to eleven dollars, he ducked inside to dry off.',
    'That’s when he saw the flyer pinned beside the detergent machine.',
    'Thirty-five dollars an hour. One week would stop the eviction. Two would get his car out of the shop.',
    'He dropped his last quarter into the payphone and dialed before he could talk himself out of it.',
  ],
  caughtTitle: 'CAUGHT',
  caughtBody: 'You were caught by {name} at {hour}. Keep watching the halls and manage your power.',
  tryAgainBtn: 'Try Night Again',
  survivedTitle: 'YOU SURVIVED',
  survivedBody: '6:00 AM. Lucas Benjamin Reed finished five nights at the kindergarten and two quiet nights at home. The locks click open and morning light pours in. Thank you for playing!',
  backToMenuBtn: 'Back to Main Menu',
  signPipsPlayhouse: 'PIP’S PLAYHOUSE',
  signKindergarten: 'PIP’S KINDERGARTEN',
  signStoryTime: 'STORY TIME!',
  signCornerShop: 'CORNER SHOP',
  signDoorQ: 'DOOR Q',
  signDoorE: 'DOOR E',
  signPosterRules: 'RULES: STAY ALERT',
  tutorBoardLetters: 'A  B  C',
  tutorBoardWords: 'BE GOOD',
  cinePropJobsHeader: 'LOCAL JOBS · 0 CALLBACKS',
  cinePropResume: 'RESUME',
  cinePropLicenseTitle: 'STATE ELECTRICAL LICENSE',
  cinePropLicenseSub: 'HIGH VOLTAGE · INDUSTRIAL',
  cinePropClosed: 'CLOSED',
  cinePropCheckIssuer: 'ATLAS LOGISTICS CORP. PAYROLL',
  cinePropCheckNo: 'CHECK NO. 004192',
  cinePropCheckPayTo: 'PAY TO: LUCAS B. REED             $742.50',
  cinePropCheckMemo: 'MEMO: FINAL WAREHOUSE SHIFT',
  cinePropCheckStamp: 'BOUNCED',
  cinePropHospHeader: 'MERCY GENERAL HOSPITAL · BILLING DEPT.',
  cinePropHospPatient: 'PATIENT ACCOUNT: REED, LUCAS B.',
  cinePropHospCare: 'EMERGENCY CARE & LAB SERVICES',
  cinePropHospPastDue: 'PAST DUE BALANCE: $1,820.00',
  cinePropHospFinal: 'FINAL NOTICE',
  cinePropEvictLine1: 'EVICTION',
  cinePropEvictLine2: 'NOTICE',
  cinePropEvictPay: 'FINAL 5 DAYS TO PAY',
  cinePropEvictTenant: 'TENANT: L. REED',
  cinePropEvictApt: 'APT 3B · LOCKOUT PENDING',
  cinePropHelpWanted: 'HELP WANTED',
  cinePropGuardRole: 'NIGHT + DAY SHIFT GUARD',
  cinePropStartTonight: 'START TONIGHT · FULL TIME',
  cinePropPerHr: '$35 / HR',
  cinePropNoExp: 'NO EXPERIENCE NEEDED',
  cinePropCall: 'CALL 555-0194',
  cinePropHiringOpen: 'NOW HIRING · OPEN',
  roomPlayArea: 'Play Area',
  roomBallPit: 'Ball Pit',
  roomClassroom: 'Classroom',
  roomSnackCorner: 'Snack Bar',
  cctvPowerLeft: 'Power Left',
  cctvUsage: 'Usage',
  cctvRec: 'REC',
  searchLanguage: 'Search any language…',
  noLanguageFound: 'No matching language found',
  entryDoorPrompt: '[E] Front Entry Door · Step Outside',
  enterKindergartenPrompt: '[E] Enter Pip’s Kindergarten',
  postNight5DayLabel: 'Final Week · Day {d} of 2',
  finishDayBtn: '[N] Finish Day {d}',
  toastDay1of2Done: 'Day 1 of 2 complete! Day 2 starts — families are arriving outside.',
  signEntrance: 'ENTRANCE · OPEN',
  signWelcome: 'WELCOME TO PIP’S',
  cityMapBtn: 'City Map',
  cityMapTitle: 'OAKRIDGE MUNICIPAL · CITY MAP',
  cityMapTab: 'City Map',
  floorplanTab: 'Building Floorplan',
  cityPlayerHere: 'YOU ARE HERE',
  citySelectHint: 'Click any landmark on the map to inspect district info and route notes',
  cityStatusLabel: 'Status',
  cityDistrictLabel: 'District',
  mapDragHint: 'Drag to move · Scroll to zoom',
  cityParkLabel: 'OAKRIDGE PARK',
  cityCanalLabel: 'MILL CANAL',
  cityMainStLabel: 'MAIN ST / KINDERGARTEN LN',
  cityMapleStLabel: 'MAPLE ST',
  cityElmStLabel: 'ELM ST',
  cityNorthAveLabel: 'NORTH AVE',
  cityIndustrialRdLabel: 'INDUSTRIAL RD',
  cityHwy9Label: 'HWY 9 BYPASS',
  lmKindergartenDistrict: 'Old Mill District · 412 Kindergarten Ln',
  lmKindergartenStatusNight: 'Active Night Shift · Night {n} · Power {pw}%',
  lmKindergartenStatusDay: 'Day Shift Open · Chores & Generator Access',
  lmKindergartenStatusIdle: 'Workplace · $35/hr Night Security',
  lmKindergartenDetail: 'Main two-wing playhouse, show stage, carousel, and fortified security office. Front glass entry opens onto Main Street after 6 AM.',
  lmShopDistrict: 'Main Street Courtyard · Across from Pip’s',
  lmShopStatusOpen: 'Open Counter · Cash ${m}',
  lmShopStatusIdle: 'Open Daytime · Supplies & Ammo',
  lmShopDetail: 'Neighborhood convenience store selling Energy Snacks (+15% power, $5), Ammo Packs ($8), and Steel Door Scrap ($10).',
  lmHomeName: 'Oakwood Apartments · Apt 3B',
  lmHomeDistrict: 'East Elmwood · 88 Elm St',
  lmHomeStatusHome: 'At Home · Final Two Nights',
  lmHomeStatusIdle: 'Lucas Reed’s Studio · Rent Due ($1,450)',
  lmHomeDetail: 'Cramped third-floor studio apartment overlooking East Elmwood. After surviving Night 5, Lucas spends two quiet nights here.',
  lmHospitalName: 'Mercy General Hospital',
  lmHospitalDistrict: 'North Midtown · 1200 North Ave',
  lmHospitalStatus: 'Final Notice · $1,820 Balance',
  lmHospitalDetail: 'Midtown medical center north of the canal. Unpaid emergency room notice pushed Lucas’s finances past the breaking point.',
  lmLaundromatName: '24H Spin & Dry Laundromat',
  lmLaundromatDistrict: 'Maple Street · Coin Wash & Payphone',
  lmLaundromatStatus: 'Help Wanted Flyer · Payphone Dialed',
  lmLaundromatDetail: 'Corner coin laundry where Lucas dried off from the rain, spotted the $35/hr Pip’s flyer by the detergent machine, and dialed.',
  lmWarehouseName: 'Atlas Logistics Warehouse',
  lmWarehouseDistrict: 'South Industrial · Dock 4',
  lmWarehouseStatus: 'Closed Overnight · Bounced Payroll',
  lmWarehouseDetail: 'Lucas’s former full-time warehouse employer south of the Mill Canal. Bankrupted overnight, leaving a stamped NSF final check.',
  lmHighwayName: 'Highway 9 West Bypass',
  lmHighwayDistrict: 'West Ridge · Milepost 14',
  lmHighwayStatus: 'Storm Washout · $340 Tow Bill',
  lmHighwayDetail: 'Flooded rain bypass where a deep pothole snapped Lucas’s front axle and fried his alternator, stranding him without a commute.',
};

type ChunkName =
  | 'core'
  | 'west_eu'
  | 'celtic_nordic'
  | 'east_eu_north'
  | 'east_eu_south'
  | 'mena_rtl'
  | 'south_asia'
  | 'se_asia'
  | 'caucasus_central'
  | 'africa_east'
  | 'africa_west_south'
  | 'americas_pacific';

const LANG_TO_CHUNK: Record<string, ChunkName> = {
  es: 'core',
  fr: 'core',
  de: 'core',
  pt: 'core',
  it: 'core',
  ru: 'core',
  ja: 'core',
  ko: 'core',
  zh: 'core',
  'zh-TW': 'core',
  nl: 'west_eu',
  ca: 'west_eu',
  gl: 'west_eu',
  eu: 'west_eu',
  oc: 'west_eu',
  co: 'west_eu',
  lb: 'west_eu',
  fy: 'west_eu',
  af: 'west_eu',
  mt: 'west_eu',
  br: 'west_eu',
  la: 'west_eu',
  sv: 'celtic_nordic',
  no: 'celtic_nordic',
  nb: 'celtic_nordic',
  da: 'celtic_nordic',
  fi: 'celtic_nordic',
  is: 'celtic_nordic',
  fo: 'celtic_nordic',
  ga: 'celtic_nordic',
  cy: 'celtic_nordic',
  gd: 'celtic_nordic',
  et: 'celtic_nordic',
  pl: 'east_eu_north',
  uk: 'east_eu_north',
  be: 'east_eu_north',
  lt: 'east_eu_north',
  lv: 'east_eu_north',
  cs: 'east_eu_north',
  sk: 'east_eu_north',
  hu: 'east_eu_north',
  ro: 'east_eu_north',
  el: 'east_eu_south',
  bg: 'east_eu_south',
  sr: 'east_eu_south',
  hr: 'east_eu_south',
  bs: 'east_eu_south',
  sl: 'east_eu_south',
  sq: 'east_eu_south',
  mk: 'east_eu_south',
  ar: 'mena_rtl',
  he: 'mena_rtl',
  fa: 'mena_rtl',
  ur: 'mena_rtl',
  tr: 'mena_rtl',
  ps: 'mena_rtl',
  ku: 'mena_rtl',
  sd: 'mena_rtl',
  yi: 'mena_rtl',
  ug: 'mena_rtl',
  hi: 'south_asia',
  bn: 'south_asia',
  pa: 'south_asia',
  ta: 'south_asia',
  te: 'south_asia',
  mr: 'south_asia',
  gu: 'south_asia',
  kn: 'south_asia',
  ml: 'south_asia',
  or: 'south_asia',
  as: 'south_asia',
  si: 'south_asia',
  ne: 'south_asia',
  vi: 'se_asia',
  id: 'se_asia',
  ms: 'se_asia',
  tl: 'se_asia',
  fil: 'se_asia',
  th: 'se_asia',
  my: 'se_asia',
  km: 'se_asia',
  lo: 'se_asia',
  jv: 'se_asia',
  su: 'se_asia',
  ka: 'caucasus_central',
  hy: 'caucasus_central',
  az: 'caucasus_central',
  kk: 'caucasus_central',
  uz: 'caucasus_central',
  ky: 'caucasus_central',
  tg: 'caucasus_central',
  tk: 'caucasus_central',
  mn: 'caucasus_central',
  bo: 'caucasus_central',
  sw: 'africa_east',
  am: 'africa_east',
  ti: 'africa_east',
  om: 'africa_east',
  so: 'africa_east',
  rw: 'africa_east',
  lg: 'africa_east',
  ny: 'africa_east',
  mg: 'africa_east',
  ha: 'africa_west_south',
  yo: 'africa_west_south',
  ig: 'africa_west_south',
  zu: 'africa_west_south',
  xh: 'africa_west_south',
  st: 'africa_west_south',
  tn: 'africa_west_south',
  sn: 'africa_west_south',
  mi: 'americas_pacific',
  haw: 'americas_pacific',
  sm: 'americas_pacific',
  ht: 'americas_pacific',
  qu: 'americas_pacific',
  gn: 'americas_pacific',
  eo: 'americas_pacific',
};

export const TRANSLATIONS: Record<string, TranslationBundle> = {
  en: EN,
};

const chunkLoaders: Record<ChunkName, () => Promise<{ default: Record<string, TranslationBundle> }>> = {
  core: () => import('./chunks/core'),
  west_eu: () => import('./chunks/west_eu'),
  celtic_nordic: () => import('./chunks/celtic_nordic'),
  east_eu_north: () => import('./chunks/east_eu_north'),
  east_eu_south: () => import('./chunks/east_eu_south'),
  mena_rtl: () => import('./chunks/mena_rtl'),
  south_asia: () => import('./chunks/south_asia'),
  se_asia: () => import('./chunks/se_asia'),
  caucasus_central: () => import('./chunks/caucasus_central'),
  africa_east: () => import('./chunks/africa_east'),
  africa_west_south: () => import('./chunks/africa_west_south'),
  americas_pacific: () => import('./chunks/americas_pacific'),
};

const chunkCache = new Map<ChunkName, Promise<void>>();

export function normalizeLangCode(lang: LangCode): string {
  if (lang === 'nb') return 'no';
  if (lang === 'fil') return 'tl';
  if (TRANSLATIONS[lang] || LANG_TO_CHUNK[lang]) return lang;
  const base = lang.split('-')[0];
  if (TRANSLATIONS[base] || LANG_TO_CHUNK[base]) return base;
  return 'en';
}

export async function loadBundle(lang: LangCode): Promise<TranslationBundle> {
  const code = normalizeLangCode(lang);
  if (TRANSLATIONS[code]) return TRANSLATIONS[code];
  const chunkName = LANG_TO_CHUNK[code];
  if (!chunkName) return EN;

  let pending = chunkCache.get(chunkName);
  if (!pending) {
    pending = chunkLoaders[chunkName]().then((mod) => {
      Object.assign(TRANSLATIONS, mod.default);
    });
    chunkCache.set(chunkName, pending);
  }
  await pending;
  return TRANSLATIONS[code] || EN;
}

export function getBundle(lang: LangCode): TranslationBundle {
  const code = normalizeLangCode(lang);
  return TRANSLATIONS[code] || EN;
}

export function formatText(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return Object.entries(vars).reduce(
    (acc, [k, v]) => acc.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v)),
    template,
  );
}
