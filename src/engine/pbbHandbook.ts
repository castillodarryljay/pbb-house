export interface HandbookSection {
  id: string;
  title: string;
  tagalogSubtitle: string;
  summary: string;
  rules: Array<{
    heading: string;
    detail: string;
    severity?: 'core' | 'warning' | 'critical';
  }>;
}

export const PBB_HANDBOOK_SECTIONS: HandbookSection[] = [
  {
    id: 'house_rules',
    title: "Kuya's Core House Rules",
    tagalogSubtitle: 'Mga Batas sa Loob ng Bahay ni Kuya',
    summary:
      'Pinoy Big Brother (PBB) places Housemates under total isolation inside a monitored compound where Big Brother ("Kuya") observes every room 24/7.',
    rules: [
      {
        heading: '1. Total Isolation & No Outside Contact',
        detail:
          'Housemates surrender phones, watches, internet, and external media. Communication with the outside world is strictly forbidden unless granted as a special task reward.',
        severity: 'core',
      },
      {
        heading: '2. 24/7 CCTV & Ambient Microphones',
        detail:
          'Every zone — Living, Kitchen, Bedrooms, Bathrooms Hall, External Den, Sauna, and Activity Area — is monitored by 14 studio cameras. Only the 2F Control Room houses the monitoring console.',
        severity: 'core',
      },
      {
        heading: '3. Mandatory Lapel Microphone Discipline',
        detail:
          'Housemates must wear their lapel microphone at all times except when sleeping, showering, or swimming. Turning off or covering a mic is an automatic violation.',
        severity: 'warning',
      },
      {
        heading: '4. No Whispering or Secret Codes',
        detail:
          'Whispering, writing secret notes, or using coded gestures to evade Kuya’s microphones is banned and logged directly into the Book of Infractions.',
        severity: 'warning',
      },
      {
        heading: '5. Language & Mutual Respect Policy',
        detail:
          'Speak clearly so Big Brother and fellow housemates can understand conversations. Physical violence, threats, or property tampering cause immediate expulsion.',
        severity: 'critical',
      },
    ],
  },
  {
    id: 'violations',
    title: 'Book of Infractions & Penalties',
    tagalogSubtitle: 'Mga Paglabag at Kaparusahan',
    summary:
      'Every rule violation is announced across the house by Kuya and recorded against the housemate’s record.',
    rules: [
      {
        heading: 'Minor Infractions (1–2 Strikes)',
        detail:
          'Forgetting lapel mic placement, whispering, oversleeping past wake-up buzzer, or ignoring a Confession summon results in warnings, extra chores, or temporary bedroom lockdowns.',
        severity: 'warning',
      },
      {
        heading: 'Weekly Budget Deduction',
        detail:
          'Repeated housemate violations cut the weekly grocery/supply wager even if the Weekly Task succeeds.',
        severity: 'warning',
      },
      {
        heading: 'Automatic Nomination (Awtomatikong Nominasyon)',
        detail:
          'Accumulating 3 violations or sabotaging housemates places a housemate directly onto the Nomination block without immunity.',
        severity: 'critical',
      },
      {
        heading: 'Forced Eviction (Sapilitang Pagpapalabas)',
        detail:
          'Severe breaches — tampering with cameras, breaching perimeter doors, or aggressive behavior — trigger immediate removal from Bahay ni Kuya.',
        severity: 'critical',
      },
    ],
  },
  {
    id: 'confession_room',
    title: 'Confession Room Protocol',
    tagalogSubtitle: 'Mga Alituntunin sa Silid ni Kuya',
    summary:
      'The red-accented Confession Room (North Corridor) is the private sanctuary for direct talks with Big Brother.',
    rules: [
      {
        heading: '1. Answer Summons Immediately',
        detail:
          'When Kuya calls your name over the house speakers, proceed immediately to the Confession Room and close the door behind you.',
        severity: 'core',
      },
      {
        heading: '2. Confession Confidentiality',
        detail:
          'Instructions, Secret Tasks (Lihim na Tungkulin), and private advice given inside the Confession Room may never be disclosed unless Kuya permits.',
        severity: 'warning',
      },
      {
        heading: '3. Official 2-Point & 1-Point Nominations',
        detail:
          'During Nomination Night, each housemate names two nominees inside the Confession Room: 2 points for their primary nominee and 1 point for their secondary nominee, with valid reasons.',
        severity: 'core',
      },
    ],
  },
  {
    id: 'tasks_ligtask',
    title: 'Weekly Tasks, Budget & Ligtask',
    tagalogSubtitle: 'Lingguhang Tungkulin at Kaligtasan',
    summary:
      'Cooperation determines whether the house eats comfortably or faces rationing — and who wins immunity.',
    rules: [
      {
        heading: 'Weekly Tasks (Lingguhang Tungkulin)',
        detail:
          'Housemates wager 25%–100% of their weekly grocery budget on multi-room challenges staged across the Activity Area, Kitchen, Storage, and Living Area.',
        severity: 'core',
      },
      {
        heading: 'Secret Tasks (Lihim na Tungkulin)',
        detail:
          'Kuya secretly assigns individual missions (such as pranks, covert chores, or endurance tests). Exposure before the deadline fails the secret task.',
        severity: 'warning',
      },
      {
        heading: 'Ligtask Challenge (Immunity)',
        detail:
          'Top performers or task winners earn a Ligtask Medallion granting safety from the upcoming Eviction Vote.',
        severity: 'core',
      },
    ],
  },
  {
    id: 'control_security',
    title: '2F Control Room Security Protocol',
    tagalogSubtitle: 'Eksklusibong Kontrol sa 2nd Floor',
    summary:
      'Just like the real broadcast crew booth, surveillance cameras and house-wide systems are physically isolated on the 2nd Floor.',
    rules: [
      {
        heading: 'Strict 2F-Only Camera & System Access',
        detail:
          'No housemate on 1F can open the 14-Cam CCTV Console [C] or House Control Desk [L] remotely. You must physically walk into the Elevator, ride up to 2F Control Room, and access the booth directly.',
        severity: 'critical',
      },
      {
        heading: 'Strategic Role in Multiplayer',
        detail:
          'In Hide & Seek and Secret Housemate modes, reaching the 2F Control Room lets a player monitor all 14 live rooms on CCTV, restore sabotaged lights, or inspect door locks — while risking isolation inside the elevator.',
        severity: 'core',
      },
    ],
  },
  {
    id: 'game_modes',
    title: 'Multiplayer Game Modes Guide',
    tagalogSubtitle: 'Mga Laro sa Loob ng Bahay',
    summary:
      'Invite friends using a 6-character Pairing Code or QR Code to play four distinct modes inside the exact 1:1 PBB House.',
    rules: [
      {
        heading: '1. House Tour & Roleplay (1–12 Players)',
        detail:
          'Walk through all 16 rooms together, customize Chibi characters, sit on chairs/sofas, sleep in beds, trigger appliances, and coordinate from the 2F Control Room.',
        severity: 'core',
      },
      {
        heading: '2. PBB Hide & Seek — Taguan (2–12 Players)',
        detail:
          'One Seeker waits during the 15s countdown while Hiders scatter into Bedrooms, Sauna, Bath Rooms, Storage, or Activity Area and crouch ([V]/[Ctrl]) to hide. Seeker presses [E] near a Hider to tag them!',
        severity: 'core',
      },
      {
        heading: '3. Secret Housemate — Impostor (3–12 Players)',
        detail:
          'Crew Housemates complete Weekly Task stations across rooms while 1–2 Secret Impostors eliminate Crew, sabotage lights/locks, and blend in. Report eliminated housemates or ring the Living/Confession bell to vote!',
        severity: 'critical',
      },
      {
        heading: '4. Ligtask Budget Rush (1–12 Players)',
        detail:
          'Complete every assigned Weekly Task across the house before Kuya’s 150s timer hits zero without accumulating violations.',
        severity: 'core',
      },
    ],
  },
];
