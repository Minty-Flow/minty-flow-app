import type { FC } from "react"
import type { SvgProps } from "react-native-svg"

// Entries are getters that call require, so an icon module is evaluated the first
// time it is used. A top-level import would be required as soon as the map loads.
const ICON_MAP = {
  // UI & Navigation
  get "arrow-down-left-outline"() {
    return require("./outline/ArrowDownLeft").default
  },
  get "arrow-narrow-left-outline"() {
    return require("./outline/ArrowNarrowLeft").default
  },
  get "arrow-narrow-right-outline"() {
    return require("./outline/ArrowNarrowRight").default
  },
  get "arrow-up-right-outline"() {
    return require("./outline/ArrowUpRight").default
  },
  get "arrow-narrow-up-outline"() {
    return require("./outline/ArrowNarrowUp").default
  },
  get "arrow-narrow-down-outline"() {
    return require("./outline/ArrowNarrowDown").default
  },
  get "arrow-down-outline"() {
    return require("./outline/ArrowDown").default
  },
  get "arrow-up-outline"() {
    return require("./outline/ArrowUp").default
  },
  get "arrow-up-circle"() {
    return require("./filled/ArrowUpCircle").default
  },
  get "arrow-down-circle"() {
    return require("./filled/ArrowDownCircle").default
  },
  get "arrows-transfer-up-down-outline"() {
    return require("./outline/ArrowsTransferUpDown").default
  },
  get "chevron-down-outline"() {
    return require("./outline/ChevronDown").default
  },
  get "chevron-up-outline"() {
    return require("./outline/ChevronUp").default
  },
  get "chevron-left-outline"() {
    return require("./outline/ChevronLeft").default
  },
  get "chevron-right-outline"() {
    return require("./outline/ChevronRight").default
  },
  get "chevrons-down-outline"() {
    return require("./outline/ChevronsDown").default
  },
  get "chevrons-up-outline"() {
    return require("./outline/ChevronsUp").default
  },
  get "transfer-outline"() {
    return require("./outline/Transfer").default
  },
  get "search-outline"() {
    return require("./outline/Search").default
  },

  get "arrows-up-down-outline"() {
    return require("./outline/ArrowsUpDown").default
  },
  get "arrows-right-left-outline"() {
    return require("./outline/ArrowsRightLeft").default
  },

  get eye() {
    return require("./filled/Eye").default
  },
  get "eye-off-outline"() {
    return require("./outline/EyeOff").default
  },

  // Status & Alerts
  get "alert-triangle"() {
    return require("./filled/AlertTriangle").default
  },
  get "alert-circle"() {
    return require("./filled/AlertCircle").default
  },
  get check() {
    return require("./filled/Check").default
  },
  get "checks-outline"() {
    return require("./outline/Checks").default
  },
  get "info-circle"() {
    return require("./filled/InfoCircle").default
  },
  get "shield-exclamation-outline"() {
    return require("./outline/ShieldExclamation").default
  },

  // Shapes & Layout
  get circle() {
    return require("./filled/Circle").default
  },
  get "circle-dot"() {
    return require("./filled/CircleDot").default
  },
  get "square-outline"() {
    return require("./outline/Square").default
  },
  get "square-check-outline"() {
    return require("./outline/SquareCheck").default
  },
  get "category-outline"() {
    return require("./outline/Category").default
  },
  get "category-2-outline"() {
    return require("./outline/Category2").default
  },
  get "category-plus-outline"() {
    return require("./outline/CategoryPlus").default
  },
  get triangle() {
    return require("./filled/Triangle").default
  },
  get "chart-bar-outline"() {
    return require("./outline/ChartBar").default
  },
  get "chart-area-line"() {
    return require("./filled/ChartAreaLine").default
  },
  get "chart-pie"() {
    return require("./filled/ChartPie").default
  },
  get "chart-dots"() {
    return require("./filled/ChartDots").default
  },
  get "chart-histogram-outline"() {
    return require("./outline/ChartHistogram").default
  },
  get "page-break-outline"() {
    return require("./outline/PageBreak").default
  },
  get "list-details"() {
    return require("./filled/ListDetails").default
  },

  // Food & Drink
  get pizza() {
    return require("./filled/Pizza").default
  },
  get headphones() {
    return require("./filled/Headphones").default
  },
  get "coffee-outline"() {
    return require("./outline/Coffee").default
  },
  get flask() {
    return require("./filled/Flask").default
  },
  get droplet() {
    return require("./filled/Droplet").default
  },

  // Media & Visual
  get camera() {
    return require("./filled/Camera").default
  },
  get photo() {
    return require("./filled/Photo").default
  },
  get "library-photo-outline"() {
    return require("./outline/LibraryPhoto").default
  },

  // File types
  get file() {
    return require("./filled/File").default
  },
  get "file-x-outline"() {
    return require("./outline/FileX").default
  },
  get files() {
    return require("./filled/Files").default
  },
  get "file-description"() {
    return require("./filled/FileDescription").default
  },
  get "file-type-jpg-outline"() {
    return require("./outline/FileTypeJpg").default
  },
  get video() {
    return require("./filled/Video").default
  },
  get "file-analytics"() {
    return require("./filled/FileAnalytics").default
  },
  get presentation() {
    return require("./filled/Presentation").default
  },
  get palette() {
    return require("./filled/Palette").default
  },
  get "color-swatch-outline"() {
    return require("./outline/ColorSwatch").default
  },
  get "file-zip-outline"() {
    return require("./outline/FileZip").default
  },
  get "file-type-pdf-outline"() {
    return require("./outline/FileTypePdf").default
  },
  get "file-type-csv-outline"() {
    return require("./outline/FileTypeCsv").default
  },

  // Text & Editing
  get clipboard() {
    return require("./filled/Clipboard").default
  },
  get pencil() {
    return require("./filled/Pencil").default
  },
  get "eraser-outline"() {
    return require("./outline/Eraser").default
  },
  get puzzle() {
    return require("./filled/Puzzle").default
  },
  get "paperclip-outline"() {
    return require("./outline/Paperclip").default
  },
  get "language-outline"() {
    return require("./outline/Language").default
  },

  // Math & Calculator
  get calculator() {
    return require("./filled/Calculator").default
  },
  get plus() {
    return require("./filled/Plus").default
  },
  get "minus-outline"() {
    return require("./outline/Minus").default
  },
  get "percentage-outline"() {
    return require("./outline/Percentage").default
  },
  get "divide-outline"() {
    return require("./outline/Divide").default
  },
  get "equal-outline"() {
    return require("./outline/Equal").default
  },
  get "plus-minus-outline"() {
    return require("./outline/PlusMinus").default
  },
  get "circle-plus"() {
    return require("./filled/CirclePlus").default
  },

  // Finance & Commerce
  get briefcase() {
    return require("./filled/Briefcase").default
  },
  get "wallet-outline"() {
    return require("./outline/Wallet").default
  },
  get "credit-card"() {
    return require("./filled/CreditCard").default
  },
  get "currency-dollar-outline"() {
    return require("./outline/CurrencyDollar").default
  },
  get "currency-outline"() {
    return require("./outline/Currency").default
  },
  get "cash-banknote"() {
    return require("./filled/CashBanknote").default
  },
  get "pig-money-outline"() {
    return require("./outline/PigMoney").default
  },
  get pig() {
    return require("./filled/Pig").default
  },
  get tag() {
    return require("./filled/Tag").default
  },
  get tags() {
    return require("./filled/Tags").default
  },
  get "tag-plus-outline"() {
    return require("./outline/TagPlus").default
  },
  get "coin-pound"() {
    return require("./filled/CoinPound").default
  },
  get "cart-outline"() {
    return require("./outline/ShoppingCart").default
  },
  get "shopping-cart"() {
    return require("./filled/ShoppingCart").default
  },
  get gift() {
    return require("./filled/Gift").default
  },
  get basket() {
    return require("./filled/Basket").default
  },
  get "cash-banknote-plus-outline"() {
    return require("./outline/CashBanknotePlus").default
  },
  get "building-bank-outline"() {
    return require("./outline/BuildingBank").default
  },

  // Devices & System
  get "plug-outline"() {
    return require("./outline/Plug").default
  },
  get "database-outline"() {
    return require("./outline/Database").default
  },
  get database() {
    return require("./filled/Database").default
  },
  get "database-export-outline"() {
    return require("./outline/DatabaseExport").default
  },
  get "database-import-outline"() {
    return require("./outline/DatabaseImport").default
  },
  get dialpad() {
    return require("./filled/Dialpad").default
  },
  get "device-desktop"() {
    return require("./filled/DeviceDesktop").default
  },
  get settings() {
    return require("./filled/Settings").default
  },
  get "device-mobile-vibration-outline"() {
    return require("./outline/DeviceMobileVibration").default
  },
  get "device-mobile-off-outline"() {
    return require("./outline/DeviceMobileOff").default
  },
  get "device-mobile"() {
    return require("./filled/DeviceMobile").default
  },
  get "refresh-outline"() {
    return require("./outline/Refresh").default
  },
  get "restore-outline"() {
    return require("./outline/Restore").default
  },

  // Security
  get lock() {
    return require("./filled/Lock").default
  },
  get "lock-open-outline"() {
    return require("./outline/LockOpen").default
  },
  get "fingerprint-outline"() {
    return require("./outline/Fingerprint").default
  },
  get "fingerprint-scan"() {
    return require("./outline/FingerprintScan").default
  },
  get "password-fingerprint"() {
    return require("./outline/PasswordFingerprint").default
  },
  get "password-mobile-phone-outline"() {
    return require("./outline/PasswordMobilePhone").default
  },

  // People & Social
  get "home-cog-outline"() {
    return require("./outline/HomeCog").default
  },
  get "home-dollar-outline"() {
    return require("./outline/HomeDollar").default
  },
  get "perfume-outline"() {
    return require("./outline/Perfume").default
  },
  get "ping-pong-outline"() {
    return require("./outline/PingPong").default
  },
  get "hand-sanitizer-outline"() {
    return require("./outline/HandSanitizer").default
  },
  get "heart-handshake-outline"() {
    return require("./outline/HeartHandshake").default
  },
  get heart() {
    return require("./filled/Heart").default
  },
  get "activity-outline"() {
    return require("./outline/Activity").default
  },
  get "device-heart-monitor"() {
    return require("./filled/DeviceHeartMonitor").default
  },
  get user() {
    return require("./filled/User").default
  },
  get "user-outline"() {
    return require("./outline/User").default
  },
  get "user-plus-outline"() {
    return require("./outline/UserPlus").default
  },
  get "user-question-outline"() {
    return require("./outline/UserQuestion").default
  },
  get "users-outline"() {
    return require("./outline/Users").default
  },

  // Places
  get "map-pin"() {
    return require("./filled/MapPin").default
  },
  get "world-pin-outline"() {
    return require("./outline/WorldPin").default
  },
  get "current-location"() {
    return require("./filled/CurrentLocation").default
  },
  get "building-outline"() {
    return require("./outline/Building").default
  },
  get "building-bridge-2"() {
    return require("./filled/BuildingBridge2").default
  },
  get school() {
    return require("./filled/School").default
  },
  get car() {
    return require("./filled/Car").default
  },
  get "map-outline"() {
    return require("./outline/Map").default
  },
  get "world-map-outline"() {
    return require("./outline/WorldMap").default
  },

  // Misc
  get backspace() {
    return require("./filled/Backspace").default
  },
  get bell() {
    return require("./filled/Bell").default
  },
  get trash() {
    return require("./filled/Trash").default
  },
  get "target-outline"() {
    return require("./outline/Target").default
  },
  get clock() {
    return require("./filled/Clock").default
  },
  get "clock-bolt-outline"() {
    return require("./outline/ClockBolt").default
  },
  get calendar() {
    return require("./filled/Calendar").default
  },
  get "calendar-repeat-outline"() {
    return require("./outline/CalendarRepeat").default
  },
  get "calendar-event"() {
    return require("./filled/CalendarEvent").default
  },
  get "calendar-week"() {
    return require("./filled/CalendarWeek").default
  },
  get "calendar-month"() {
    return require("./filled/CalendarMonth").default
  },
  get "clock-hour-4"() {
    return require("./filled/ClockHour4").default
  },
  get "anchor-outline"() {
    return require("./outline/Anchor").default
  },
  get archive() {
    return require("./filled/Archive").default
  },
  get "archive-off-outline"() {
    return require("./outline/ArchiveOff").default
  },
  get star() {
    return require("./filled/Star").default
  },
  get "trending-up-outline"() {
    return require("./outline/TrendingUp").default
  },
  get "trending-down-outline"() {
    return require("./outline/TrendingDown").default
  },
  get filter() {
    return require("./filled/Filter").default
  },
  get "filter-off-outline"() {
    return require("./outline/FilterOff").default
  },
  get "filter-2-outline"() {
    return require("./outline/Filter2").default
  },
  get "filter-2-x-outline"() {
    return require("./outline/Filter2X").default
  },
  get "filter-2-search-outline"() {
    return require("./outline/Filter2Search").default
  },

  get "external-link"() {
    return require("./filled/ExternalLink").default
  },
  get "asterisk-outline"() {
    return require("./outline/Asterisk").default
  },
  get "square-asterisk"() {
    return require("./filled/SquareAsterisk").default
  },
  get adjustments() {
    return require("./filled/Adjustments").default
  },
  get circles() {
    return require("./filled/Circles").default
  },
  get "trash-off-outline"() {
    return require("./outline/TrashOff").default
  },
  get "repeat-outline"() {
    return require("./outline/Repeat").default
  },
  get "playlist-x-outline"() {
    return require("./outline/PlaylistX").default
  },
  get "affiliate-outline"() {
    return require("./outline/Affiliate").default
  },
  get "hash-outline"() {
    return require("./outline/Hash").default
  },
  get "grip-horizontal-outline"() {
    return require("./outline/GripHorizontal").default
  },
  get "question-mark-outline"() {
    return require("./outline/QuestionMark").default
  },
  get "arrow-move-vertical-outline"() {
    return require("./outline/ArrowsMoveVertical").default
  },
  get "alert-square-rounded-outline"() {
    return require("./outline/AlertSquareRounded").default
  },
  get "address-book-outline"() {
    return require("./outline/AddressBook").default
  },
  get "switch-horizontal-outline"() {
    return require("./outline/SwitchHorizontal").default
  },
  get "arrows-diff-outline"() {
    return require("./outline/ArrowsDiff").default
  },
  get "home-share-outline"() {
    return require("./outline/HomeShare").default
  },
  get "share-outline"() {
    return require("./outline/Share").default
  },
  get "scale-outline"() {
    return require("./outline/Scale").default
  },
  get "caret-down-outline"() {
    return require("./outline/CaretDown").default
  },
  get "caret-up-outline"() {
    return require("./outline/CaretUp").default
  },
  get "history-toggle-outline"() {
    return require("./outline/HistoryToggle").default
  },
  get copy() {
    return require("./filled/Copy").default
  },
  get "receipt-outline"() {
    return require("./outline/Receipt").default
  },

  // Social & Brands
  get "brand-paypal"() {
    return require("./filled/BrandPaypal").default
  },
  get "brand-stripe"() {
    return require("./filled/BrandStripe").default
  },
  get "brand-whatsapp"() {
    return require("./filled/BrandWhatsapp").default
  },
  get "brand-facebook"() {
    return require("./filled/BrandFacebook").default
  },
  get "brand-instagram"() {
    return require("./filled/BrandInstagram").default
  },
  get "brand-twitter"() {
    return require("./filled/BrandTwitter").default
  },
  get "brand-youtube"() {
    return require("./filled/BrandYoutube").default
  },
  get "brand-spotify"() {
    return require("./filled/BrandSpotify").default
  },
  get "brand-linkedin"() {
    return require("./filled/BrandLinkedin").default
  },
  get "brand-google"() {
    return require("./filled/BrandGoogle").default
  },
  get "brand-apple"() {
    return require("./filled/BrandApple").default
  },

  // Food & Drink
  get beer() {
    return require("./filled/Beer").default
  },
  get bowl() {
    return require("./filled/Bowl").default
  },
  get "bowl-spoon"() {
    return require("./filled/BowlSpoon").default
  },
  get "bowl-chopsticks"() {
    return require("./filled/BowlChopsticks").default
  },
  get bread() {
    return require("./filled/Bread").default
  },
  get mug() {
    return require("./filled/Mug").default
  },
  get milk() {
    return require("./filled/Milk").default
  },
  get egg() {
    return require("./filled/Egg").default
  },
  get "egg-fried"() {
    return require("./filled/EggFried").default
  },
  get salad() {
    return require("./filled/Salad").default
  },
  get soup() {
    return require("./filled/Soup").default
  },
  get "chef-hat"() {
    return require("./filled/ChefHat").default
  },
  get "tools-kitchen-2"() {
    return require("./filled/ToolsKitchen2").default
  },
  get dumpling() {
    return require("./filled/Dumpling").default
  },
  get bottle() {
    return require("./filled/Bottle").default
  },
  get cookie() {
    return require("./filled/Cookie").default
  },
  get cherry() {
    return require("./filled/Cherry").default
  },
  get apple() {
    return require("./filled/Apple").default
  },
  get melon() {
    return require("./filled/Melon").default
  },
  get glass() {
    return require("./filled/Glass").default
  },
  get "glass-full"() {
    return require("./filled/GlassFull").default
  },

  // Health & Medical
  get pill() {
    return require("./filled/Pill").default
  },
  get "medical-cross"() {
    return require("./filled/MedicalCross").default
  },
  get bandage() {
    return require("./filled/Bandage").default
  },
  get "face-mask"() {
    return require("./filled/FaceMask").default
  },
  get nurse() {
    return require("./filled/Nurse").default
  },
  get lungs() {
    return require("./filled/Lungs").default
  },
  get "hospital-circle"() {
    return require("./filled/HospitalCircle").default
  },
  get microscope() {
    return require("./filled/Microscope").default
  },
  get "device-watch"() {
    return require("./filled/DeviceWatch").default
  },

  // Home & Living
  get bed() {
    return require("./filled/Bed").default
  },
  get "bed-flat"() {
    return require("./filled/BedFlat").default
  },
  get bath() {
    return require("./filled/Bath").default
  },
  get home() {
    return require("./filled/Home").default
  },
  get "home-2"() {
    return require("./filled/Home2").default
  },
  get flower() {
    return require("./filled/Flower").default
  },
  get leaf() {
    return require("./filled/Leaf").default
  },
  get seedling() {
    return require("./filled/Seedling").default
  },
  get candle() {
    return require("./filled/Candle").default
  },
  get blender() {
    return require("./filled/Blender").default
  },
  get microwave() {
    return require("./filled/Microwave").default
  },
  get "garden-cart"() {
    return require("./filled/GardenCart").default
  },
  get elevator() {
    return require("./filled/Elevator").default
  },

  // Travel & Transport
  get plane() {
    return require("./filled/Plane").default
  },
  get "plane-arrival"() {
    return require("./filled/PlaneArrival").default
  },
  get "plane-departure"() {
    return require("./filled/PlaneDeparture").default
  },
  get bus() {
    return require("./filled/Bus").default
  },
  get train() {
    return require("./filled/Train").default
  },
  get truck() {
    return require("./filled/Truck").default
  },
  get ferry() {
    return require("./filled/Ferry").default
  },
  get motorbike() {
    return require("./filled/Motorbike").default
  },
  get bike() {
    return require("./filled/Bike").default
  },
  get compass() {
    return require("./filled/Compass").default
  },
  get "gas-station"() {
    return require("./filled/GasStation").default
  },
  get "steering-wheel"() {
    return require("./filled/SteeringWheel").default
  },
  get caravan() {
    return require("./filled/Caravan").default
  },
  get "car-suv"() {
    return require("./filled/CarSuv").default
  },
  get "car-4wd"() {
    return require("./filled/Car4Wd").default
  },
  get speedboat() {
    return require("./filled/Speedboat").default
  },

  // Entertainment & Leisure
  get binoculars() {
    return require("./filled/Binoculars").default
  },
  get "dice-outline"() {
    return require("./outline/Dice").default
  },
  get "wand-outline"() {
    return require("./outline/Wand").default
  },
  get headset() {
    return require("./filled/Headset").default
  },
  get ticket() {
    return require("./filled/Ticket").default
  },
  get trophy() {
    return require("./filled/Trophy").default
  },
  get award() {
    return require("./filled/Award").default
  },
  get golf() {
    return require("./filled/Golf").default
  },
  get barbell() {
    return require("./filled/Barbell").default
  },
  get sparkles() {
    return require("./filled/Sparkles").default
  },
  get "sparkles-2"() {
    return require("./filled/Sparkles2").default
  },
  get microphone() {
    return require("./filled/Microphone").default
  },
  get "player-play"() {
    return require("./filled/PlayerPlay").default
  },
  get "player-pause"() {
    return require("./filled/PlayerPause").default
  },
  get playlist() {
    return require("./filled/Playlist").default
  },
  get "device-tv"() {
    return require("./filled/DeviceTv").default
  },
  get "device-gamepad"() {
    return require("./filled/DeviceGamepad").default
  },
  get "ball-bowling"() {
    return require("./filled/BallBowling").default
  },

  // Finance extras
  get "receipt-dollar"() {
    return require("./filled/ReceiptDollar").default
  },
  get "receipt-euro"() {
    return require("./filled/ReceiptEuro").default
  },
  get "receipt-pound"() {
    return require("./filled/ReceiptPound").default
  },
  get "receipt-rupee"() {
    return require("./filled/ReceiptRupee").default
  },
  get "receipt-yen"() {
    return require("./filled/ReceiptYen").default
  },
  get "receipt-yuan"() {
    return require("./filled/ReceiptYuan").default
  },
  get "report-money"() {
    return require("./filled/ReportMoney").default
  },
  get "report-analytics"() {
    return require("./filled/ReportAnalytics").default
  },
  get discount() {
    return require("./filled/Discount").default
  },
  get "rosette-discount"() {
    return require("./filled/RosetteDiscount").default
  },
  get "rosette-discount-check"() {
    return require("./filled/RosetteDiscountCheck").default
  },
  get "zoom-money"() {
    return require("./filled/ZoomMoney").default
  },
  get "coin-bitcoin"() {
    return require("./filled/CoinBitcoin").default
  },
  get "coin-euro"() {
    return require("./filled/CoinEuro").default
  },
  get "coin-rupee"() {
    return require("./filled/CoinRupee").default
  },
  get "coin-yen"() {
    return require("./filled/CoinYen").default
  },
  get "coin-yuan"() {
    return require("./filled/CoinYuan").default
  },
  get coin() {
    return require("./filled/Coin").default
  },
  get "coins-outline"() {
    return require("./outline/Coins").default
  },
  get "file-invoice"() {
    return require("./filled/FileInvoice").default
  },
  get "file-dollar"() {
    return require("./filled/FileDollar").default
  },
  get exchange() {
    return require("./filled/Exchange").default
  },
  get "math-symbols-outline"() {
    return require("./outline/MathSymbols").default
  },

  // Communication
  get phone() {
    return require("./filled/Phone").default
  },
  get "phone-call"() {
    return require("./filled/PhoneCall").default
  },
  get mail() {
    return require("./filled/Mail").default
  },
  get "mail-opened"() {
    return require("./filled/MailOpened").default
  },
  get message() {
    return require("./filled/Message").default
  },
  get "message-2"() {
    return require("./filled/Message2").default
  },
  get "message-circle"() {
    return require("./filled/MessageCircle").default
  },
  get "message-report"() {
    return require("./filled/MessageReport").default
  },
  get "message-chatbot"() {
    return require("./filled/MessageChatbot").default
  },
  get send() {
    return require("./filled/Send").default
  },
  get messages() {
    return require("./filled/Messages").default
  },

  // Work & Education
  get book() {
    return require("./filled/Book").default
  },
  get bookmark() {
    return require("./filled/Bookmark").default
  },
  get bookmarks() {
    return require("./filled/Bookmarks").default
  },
  get flag() {
    return require("./filled/Flag").default
  },
  get "flag-2"() {
    return require("./filled/Flag2").default
  },
  get dashboard() {
    return require("./filled/Dashboard").default
  },
  get crown() {
    return require("./filled/Crown").default
  },
  get id() {
    return require("./filled/Id").default
  },
  get writing() {
    return require("./filled/Writing").default
  },
  get "writing-sign"() {
    return require("./filled/WritingSign").default
  },
  get keyboard() {
    return require("./filled/Keyboard").default
  },
  get "briefcase-2"() {
    return require("./filled/Briefcase2").default
  },
  get library() {
    return require("./filled/Library").default
  },
  get "library-plus"() {
    return require("./filled/LibraryPlus").default
  },

  // Clothing & Fashion
  get paint() {
    return require("./filled/Paint").default
  },
  get shirt() {
    return require("./filled/Shirt").default
  },
  get "hanger-2"() {
    return require("./filled/Hanger2").default
  },
  get sunglasses() {
    return require("./filled/Sunglasses").default
  },
  get umbrella() {
    return require("./filled/Umbrella").default
  },
  get diamond() {
    return require("./filled/Diamond").default
  },

  // Nature & Weather
  get "snowflake-outline"() {
    return require("./outline/Snowflake").default
  },
  get "plant-outline"() {
    return require("./outline/Plant").default
  },
  get "brush-outline"() {
    return require("./outline/Brush").default
  },
  get sun() {
    return require("./filled/Sun").default
  },
  get moon() {
    return require("./filled/Moon").default
  },
  get "moon-stars-outline"() {
    return require("./outline/MoonStars").default
  },
  get mountain() {
    return require("./filled/Mountain").default
  },
  get flame() {
    return require("./filled/Flame").default
  },
  get cloud() {
    return require("./filled/Cloud").default
  },
  get sunrise() {
    return require("./filled/Sunrise").default
  },
  get sunset() {
    return require("./filled/Sunset").default
  },
  get campfire() {
    return require("./filled/Campfire").default
  },
  get cactus() {
    return require("./filled/Cactus").default
  },
  get bolt() {
    return require("./filled/Bolt").default
  },
  get mushroom() {
    return require("./filled/Mushroom").default
  },

  // Security & Identity
  get key() {
    return require("./filled/Key").default
  },
  get "shield-check"() {
    return require("./filled/ShieldCheck").default
  },
  get "shield-lock"() {
    return require("./filled/ShieldLock").default
  },
  get shield() {
    return require("./filled/Shield").default
  },
  get "shield-checkered-outline"() {
    return require("./outline/ShieldCheckered").default
  },

  // People & Family
  get "mood-happy"() {
    return require("./filled/MoodHappy").default
  },
  get "baby-carriage"() {
    return require("./filled/BabyCarriage").default
  },
  get man() {
    return require("./filled/Man").default
  },
  get woman() {
    return require("./filled/Woman").default
  },
  get paw() {
    return require("./filled/Paw").default
  },
  get "paw-print-outline"() {
    return require("./outline/Paw").default
  },
  get lifebuoy() {
    return require("./filled/Lifebuoy").default
  },
  get "thumb-up"() {
    return require("./filled/ThumbUp").default
  },
  get "thumb-down"() {
    return require("./filled/ThumbDown").default
  },

  // Tech & Devices extras
  get download() {
    return require("./filled/Download").default
  },
  get link() {
    return require("./filled/Link").default
  },
  get globe() {
    return require("./filled/Globe").default
  },
  get world() {
    return require("./filled/World").default
  },
  get satellite() {
    return require("./filled/Satellite").default
  },
  get "cloud-computing"() {
    return require("./filled/CloudComputing").default
  },
  get "device-tablet"() {
    return require("./filled/DeviceTablet").default
  },
  get "device-speaker"() {
    return require("./filled/DeviceSpeaker").default
  },

  // Analytics extras
  get analyze() {
    return require("./filled/Analyze").default
  },
  get graph() {
    return require("./filled/Graph").default
  },
  get "chart-candle"() {
    return require("./filled/ChartCandle").default
  },
  get "chart-funnel"() {
    return require("./filled/ChartFunnel").default
  },
  get "chart-area"() {
    return require("./filled/ChartArea").default
  },
  get "chart-donut"() {
    return require("./filled/ChartDonut").default
  },
  get "chart-bubble"() {
    return require("./filled/ChartBubble").default
  },
  get "presentation-analytics"() {
    return require("./filled/PresentationAnalytics").default
  },

  // Time & Alerts extras
  get hourglass() {
    return require("./filled/Hourglass").default
  },
  get alarm() {
    return require("./filled/Alarm").default
  },
  get "alarm-plus"() {
    return require("./filled/AlarmPlus").default
  },
  get "alarm-minus"() {
    return require("./filled/AlarmMinus").default
  },
  get "bell-ringing"() {
    return require("./filled/BellRinging").default
  },
  get "bell-plus"() {
    return require("./filled/BellPlus").default
  },
  get "bell-minus"() {
    return require("./filled/BellMinus").default
  },
  get "bell-x"() {
    return require("./filled/BellX").default
  },

  // Location & Navigation extras
  get pin() {
    return require("./filled/Pin").default
  },
  get pinned() {
    return require("./filled/Pinned").default
  },
  get navigation() {
    return require("./filled/Navigation").default
  },

  // Shopping & Celebration
  get "christmas-tree"() {
    return require("./filled/ChristmasTree").default
  },
  get trolley() {
    return require("./filled/Trolley").default
  },
  get "gift-card"() {
    return require("./filled/GiftCard").default
  },
  get rosette() {
    return require("./filled/Rosette").default
  },
  get confetti() {
    return require("./filled/Confetti").default
  },
  get balloon() {
    return require("./filled/Balloon").default
  },
  get pennant() {
    return require("./filled/Pennant").default
  },
  get "pennant-2"() {
    return require("./filled/Pennant2").default
  },

  // Misc
  get quote() {
    return require("./filled/Quote").default
  },
  get table() {
    return require("./filled/Table").default
  },
  get stack() {
    return require("./filled/Stack").default
  },
  get "timeline-event"() {
    return require("./filled/TimelineEvent").default
  },
  get bulb() {
    return require("./filled/Bulb").default
  },
  get "atom-2"() {
    return require("./filled/Atom2").default
  },
  get magnet() {
    return require("./filled/Magnet").default
  },
  get "file-text"() {
    return require("./filled/FileText").default
  },

  // Outline chrome variants (navigation, settings, preferences)
  get "bell-outline"() {
    return require("./outline/Bell").default
  },
  get "calendar-outline"() {
    return require("./outline/Calendar").default
  },
  get "calendar-cog"() {
    return require("./outline/CalendarCog").default
  },
  get "credit-card-outline"() {
    return require("./outline/CreditCard").default
  },
  get "archive-outline"() {
    return require("./outline/Archive").default
  },
  get "camera-outline"() {
    return require("./outline/Camera").default
  },
  get "circle-dot-outline"() {
    return require("./outline/CircleDot").default
  },
  get "clipboard-outline"() {
    return require("./outline/Clipboard").default
  },
  get "copy-outline"() {
    return require("./outline/Copy").default
  },
  get "files-outline"() {
    return require("./outline/Files").default
  },
  get "tag-outline"() {
    return require("./outline/Tag").default
  },
  get "x-outline"() {
    return require("./outline/X").default
  },
  get "file-outline"() {
    return require("./outline/File").default
  },
  get "basket-outline"() {
    return require("./outline/Basket").default
  },
  get "cash-banknote-outline"() {
    return require("./outline/CashBanknote").default
  },
  get "download-outline"() {
    return require("./outline/Download").default
  },
  get "lock-outline"() {
    return require("./outline/Lock").default
  },
  get "pencil-outline"() {
    return require("./outline/Pencil").default
  },
  get "star-outline"() {
    return require("./outline/Star").default
  },
  get "check-outline"() {
    return require("./outline/Check").default
  },
  get "info-circle-outline"() {
    return require("./outline/InfoCircle").default
  },
  get "arrow-up-circle-outline"() {
    return require("./outline/ArrowUpCircle").default
  },
  get "arrow-down-circle-outline"() {
    return require("./outline/ArrowDownCircle").default
  },
  get "photo-outline"() {
    return require("./outline/Photo").default
  },
  get "video-outline"() {
    return require("./outline/Video").default
  },
  get "chart-pie-outline"() {
    return require("./outline/ChartPie").default
  },
  get "circle-outline"() {
    return require("./outline/Circle").default
  },
  get "circles-outline"() {
    return require("./outline/Circles").default
  },
  get "clock-outline"() {
    return require("./outline/Clock").default
  },
  get "graph-outline"() {
    return require("./outline/Graph").default
  },
  get "list-details-outline"() {
    return require("./outline/ListDetails").default
  },
  get "bold-outline"() {
    return require("./outline/Bold").default
  },
  get "italic-outline"() {
    return require("./outline/Italic").default
  },
  get "list-outline"() {
    return require("./outline/List").default
  },
  get "list-check-outline"() {
    return require("./outline/ListCheck").default
  },
  get "list-numbers-outline"() {
    return require("./outline/ListNumbers").default
  },
  get "map-pin-outline"() {
    return require("./outline/MapPin").default
  },
  get "plus-outline"() {
    return require("./outline/Plus").default
  },
  get "puzzle-outline"() {
    return require("./outline/Puzzle").default
  },
  get "settings-outline"() {
    return require("./outline/Settings").default
  },
  get "tags-outline"() {
    return require("./outline/Tags").default
  },
  get "trash-outline"() {
    return require("./outline/Trash").default
  },
  get "receipt-refund-outline"() {
    return require("./outline/ReceiptRefund").default
  },
  get "device-gamepad-2"() {
    return require("./filled/DeviceGamepad2").default
  },
  get "first-aid-kit-outline"() {
    return require("./outline/FirstAidKit").default
  },
  get "movie-outline"() {
    return require("./outline/Movie").default
  },
  get "parking-outline"() {
    return require("./outline/Parking").default
  },
  get "tool-outline"() {
    return require("./outline/Tool").default
  },
  get "tools-kitchen-3-outline"() {
    return require("./outline/ToolsKitchen3").default
  },
} as const satisfies Record<string, FC<SvgProps>>

export type IconSvgName = keyof typeof ICON_MAP

export { ICON_MAP }
