/*
 * ─────────────────────────────────────────────────────────────
 *  Design & Marketing Hub – settings
 *  The only file you normally need to edit.
 * ─────────────────────────────────────────────────────────────
 */
window.HUB_CONFIG = {
  title: "Design & Marketing Hub",
  org: "Nordic Group",

  // Where data lives. "auto" picks for you:
  //   on claude.ai  -> the artifact's shared database (everyone's changes are signed)
  //   on Railway    -> the hub's own server (/api), with logins and passwords
  //   anywhere else -> demo mode, saved in this browser only
  backend: "auto",

  // The team's tools. The catalogue and the signature studio live inside the hub
  // (folders cat/ and sig/) and open as pages of their own.
  links: {
    signature: "sig/index.html",
    catalogue: "cat/index.html",
  },

  // Give the Event Materials catalogue its own page in the menu.
  catalogueInMenu: true,

  // Requests from sales colleagues also go here (shown on the request form)
  requestEmail: "se@nordicgroup.eu",

  // Choices used across the hub
  // The team, and what each person's Overview focuses on.
  //   design   – design jobs, print, requests        lead     – events, strategy, the whole team
  //   social   – plans the social calendar           maker    – makes the social posts
  //   approver – signs work off
  people: [
    { name: "Gabby", focus: "design", role: "Designer" },
    { name: "Claudia", focus: "design", role: "Designer" },
    { name: "Ros", focus: "social", role: "Marketing and social media" },
    { name: "Frida", focus: "maker", role: "Makes the social media content" },
    { name: "Anne Catherine", short: "AC", focus: "approver", role: "Signs off social media and copy" },
    { name: "Suzy", focus: "lead", role: "Head of marketing: events and strategy" },
  ],
  socialChannels: ["Instagram", "LinkedIn", "Facebook", "YouTube", "X", "Newsletter", "Website"],
  socialStatuses: ["Idea", "Briefed", "In design", "Ready for sign-off", "Changes needed", "Approved", "Scheduled", "Posted"],
  sections: ["Priorities", "Hold-ups", "Events", "Files and admin", "Translations", "Flyers, cheat sheets and online", "Other projects"],
  taskStatuses: ["To do", "In progress", "Waiting", "In review", "Done"],
  // Translators: add each one with the languages they translate into. They log in with the "translator" role.
  translators: [
    // { name: "Anna", languages: ["German"], email: "anna@example.com" },
  ],
  translationLanguages: [
    "English",
    "German",
    "Danish",
    "Swedish",
    "Norwegian",
    "Finnish",
    "Portuguese",
    "Spanish",
    "Russian",
    "Czech",
    "Serbian",
    "Bulgarian",
    "Turkish",
    "Dutch",
    "French",
  ],
  translationStatuses: ["To translate", "In translation", "Ready for check", "Changes needed", "Approved", "Laid out", "Done"],
  translationEmail: "se@nordicgroup.eu",
  // Hand-offs: changing a status passes the item to the next person.
  // "@approver", "@maker", "@owner" mean that item's own sign-off person, maker or planner.
  handoff: {
    tasks: { "In review": "@approver" },
    social: { "In design": "@maker", "Ready for sign-off": "@approver", "Changes needed": "@maker", Approved: "@owner" },
    print: { "Design review": "@approver" },
  },
  printStatuses: [
    "To print",
    "Waiting for changes",
    "Design review",
    "Approved",
    "Quoted",
    "Ordered",
    "Proof approved",
    "Printing",
    "Dispatched",
    "Problem (ongoing)",
    "Halted",
    "Delivered",
    "Delivered with problem",
    "Picked up",
    "Cancelled",
  ],
  eventTypes: ["The Nordic Conference", "dnalife Certification Course", "Masterclass & testing basics", "External", "Training", "Dinner"],
  eventStatuses: ["Idea", "Planning", "Confirmed", "Packing", "Shipped", "Completed", "Cancelled"],
  stockWarnAt: 200, // "may be low" at or below this (printed paper items only)
  stockReorderAt: 100, // "reorder" at or below this (printed paper items only)
  eventRequestEmail: "se@nordicgroup.eu",
  printerInfo: [
    {
      name: "Drukwerkdeal",
      country: "Netherlands",
      website: "https://www.drukwerkdeal.nl/",
      notes:
        "used for biohackers (brochures & Banners) and portugal maternal conf (8pp brochure printing) - next day delivery. \ncompetitive pricing.\n\nShipped to Holland warehouse then on from there. We should use this probably for all printing in Europe",
    },
    { name: "Law Print", country: "South Africa", website: "https://lawprint.co.za/", notes: "24 hours (apparently) Monday to Friday." },
    {
      name: "Tikkurilan Paino",
      country: "Finland",
      website: "www.tikkurilanpaino.fi",
      notes:
        "Contact: Harri Strandell (harri.strandell@tikkurilanpaino.fi). Printed for Biohackers July 2024, sent to print Friday for delivery Monday",
    },
    { name: "Vistaprint", country: "UK", website: "www.vistaprint.co.uk", notes: "Business cards" },
    {
      name: "Newman Business Solutions",
      country: "UK",
      website: "https://www.newmanbs.co.uk/",
      notes:
        "4-28pp A4 stapled brochures\nA4 and A3 posters,\nA3-A5 flyers (some laminated),\npostcards,\nroll-up banners\nLED Fabric Lightboxes,\nPlus, letterheads, business cards, comp slips, greetings cards, large format posters.",
    },
    {
      name: "Digital Printing Ireland",
      country: "Ireland",
      website: "DigitalPrintingIreland.ie",
      notes:
        "Account number: DP2983508 (had issue with both -  metal damaged in cassette meaning banners couldn't be rolled back in fully)",
    },
    {
      name: "nej-rollup.cz (part of Print Promotion)",
      country: "Czech Republic",
      notes: "obchod@nej-rollup.cz (Kate's go-to banner printer in Prague. Pay invoice after delivery)",
    },
    { name: "Pinnacle Banner", country: "UK", website: "https://pinnaclebanner.co.uk/", notes: "Ordered via Alex on chat. London" },
    {
      name: "Knockout, Tunbridge Wells",
      country: "UK",
      website: "knockoutprint.co.uk",
      notes: "Ian, info@knockoutprint.co.uk, 01892 823540",
    },
    {
      name: "Print Evolved, Tunbridge Wells",
      country: "UK",
      website: "printevolved.co.uk",
      notes: "info@printevolved.co.uk, 01732 373138, Print Evolved 19 Decimus Park Kingstanding Way Tunbridge Wells TN2 3GP",
    },
    { name: "WFM Print", country: "UK", website: "wfmprint.co.uk", notes: "info@wfmprint.co.uk, Ross Fowler, ross@wfmprint.co.uk" },
    { name: "Cotton Bag Co", country: "UK", website: "cottonbagco.co.uk", notes: "Did our first totes" },
    {
      name: "Printed 4 You",
      country: "UK",
      website: "www.printed4you.co.uk",
      notes: "Bags, lanyards, pens, bottles, clothes, misc. PRICE MATCH",
    },
    { name: "Ecoduka", country: "UK", website: "ecoduka.com", notes: "Bottles and bags" },
    { name: "Supreme Creations", country: "UK", website: "www.supreme-creations.co.uk", notes: "Bottles, bags, clothing" },
    {
      name: "4 Elements",
      country: "Germany",
      website: "https://www.4elements.at/",
      notes:
        "Sepp Kast-Gasse 6-8, 2293 Marchegg, Österreich\noffice@4elements.at\n+43 6991 99 44 060\nMain Contact: Semir Berger +43 699 11065016 (mobile)\nsemirberger@4elements.at",
    },
    { name: "Green Shirts", country: "Germany", website: "www.green-shirts.com", notes: "Bags and clothes" },
    {
      name: "Tienda Rollup Madrid",
      country: "Spain",
      website: "https://tiendarollupmadrid.es/en/roll-up-barato/roll-up-85-barato/",
      notes: "Offices: Paseo de la Castellana 141\n28046 – Madrid\ninfo@tiendarollupmadrid.es\n+34 91 826 18 45",
    },
    {
      name: "eprint / ebanner",
      country: "Honk Kong",
      website: "https://www.e-print.com.hk/",
      notes: "WhatsApp with their username: @eprint\nRoll up banner $109",
    },
  ],
  hubAdmin: "Gabby", // the person who sees backup and spreadsheet import
  printDone: ["Delivered", "Delivered with problem", "Picked up", "Cancelled"],
  printCategories: [
    "Brochures",
    "Booklets",
    "A6 leaflets",
    "A5 leaflets",
    "A4 leaflets",
    "A3 handout",
    "Posters",
    "Roll-up banners",
    "Backdrop banner",
    "Business cards",
    "Premium Business Cards",
    "Supplement labels",
    "Test kit instructions",
    "Test box sleeves",
    "Shipping cards",
    "Vouchers",
    "Folders",
    "Notebooks",
    "Lanyards",
    "Pens",
    "Paper bags",
    "Tote bags",
    "Flyer bags",
    "Aprons",
    "Table cloth",
    "German Marketing Materials",
    "Other",
  ],
  printers: [
    "123printen",
    "Allegra Marketing Ottawa",
    "Carrier Bag Shop",
    "Copier Center Haase",
    "DoxDirect.com",
    "Drukwerkdeal",
    "Hello Print",
    "Instantprint",
    "KallKwik",
    "Knockout",
    "Label Solutions",
    "Longridge",
    "Mail Boxes Etc",
    "Media Tek",
    "Minuteman Ottawa",
    "Mixam",
    "Mohammad (Dubai)",
    "Newman BS Crowborough",
    "OK PRINT",
    "Paper Bag Co.",
    "Pens Unlimited",
    "PixartPrinting",
    "Print Evolved",
    "Printed.com",
    "Printzipia",
    "Pure Print",
    "S&P Print",
    "Solopress",
    "Staples Canada",
    "TC Branding",
    "Tradeprint",
    "Vistaprint",
    "Vistaprint Canada",
    "WFM Print",
    "XL Displays",
  ],
  currencies: ["GBP", "EUR", "USD", "CAD", "AED"],
  requestTypes: ["New design", "Reprint", "Event materials", "Translation", "Digital / social", "Update to existing", "Other"],
  regions: [
    "UK",
    "Denmark",
    "Sweden",
    "Finland",
    "Germany",
    "Netherlands",
    "Portugal",
    "Canada",
    "Australia / NZ",
    "Asia",
    "International",
  ],
  stockLocations: [
    "UK office",
    "Denmark",
    "Finland",
    "Finland lab",
    "Germany (partner office)",
    "Portugal",
    "Spain",
    "Canada",
    "Dubai",
    "Event kit",
    "Printer (held)",
    "To confirm",
  ],
};
