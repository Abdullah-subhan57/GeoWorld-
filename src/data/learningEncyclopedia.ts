import type { EpistemicTag } from './types';

export interface EncyclopediaEntry {
  id: string;
  category: 'Civilizations & Empires' | 'Historical Leaders' | 'Treaties & Organizations' | 'Geography & Logistics' | 'Science & Institutions';
  title: string;
  period: string;
  summary: string;
  strategicLesson: string;
  epistemicTag: EpistemicTag;
  sourceName: string;
  sourceUrl: string;
}

export type QuizCategory = 'capitals' | 'countries' | 'leaders' | 'borders';
export type QuizDifficulty = 'easy' | 'hard' | 'expert';

export interface QuizQuestion {
  id: string;
  period: string;
  category: QuizCategory;
  difficulty: QuizDifficulty;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  sourceName: string;
}

export interface PeriodComparisonRow {
  era: string;
  years: string;
  governance: string;
  economy: string;
  logistics: string;
  militaryDoctrine: string;
  dataConfidence: string;
}

export const ENCYCLOPEDIA_ENTRIES: EncyclopediaEntry[] = [
  {
    id: 'enc_kadesh',
    category: 'Treaties & Organizations',
    title: 'Treaty of Kadesh (Egyptian–Hittite Peace Accord)',
    period: 'c. 1259 BCE',
    summary:
      'Concluded between Ramesses II of Egypt and Hattusili III of Hatti, this bilateral agreement established mutual non-aggression, defensive assistance, and extradition clauses.',
    strategicLesson: 'Even Bronze Age superpowers turned to structured diplomacy once military stalemate raised border logistics costs.',
    epistemicTag: 'documented_fact',
    sourceName: 'UNESCO / Istanbul Archaeology Museum',
    sourceUrl: 'https://en.wikipedia.org/wiki/Egyptian%E2%80%93Hittite_peace_treaty',
  },
  {
    id: 'enc_royal_road',
    category: 'Geography & Logistics',
    title: 'Achaemenid Royal Road',
    period: 'c. 515 BCE',
    summary:
      'A 2,700 km paved imperial highway linking Susa in Persia to Sardis on the Aegean Sea with 111 guarded relay stations.',
    strategicLesson: 'Infrastructure investment reduces administrative latency across vast territories and multiplies trade revenue.',
    epistemicTag: 'documented_fact',
    sourceName: 'Encyclopædia Britannica',
    sourceUrl: 'https://www.britannica.com/topic/Persian-Royal-Road',
  },
  {
    id: 'enc_bayt_al_hikma',
    category: 'Science & Institutions',
    title: 'Baghdad House of Wisdom & Translation Movement',
    period: '8th – 11th Century CE',
    summary:
      'Abbasid scholarly patronage coupled with rag-paper manufacturing enabled scholars to preserve, translate, and advance works in algebra, optics, astronomy, and medicine.',
    strategicLesson: 'Investing provincial surpluses in research and paper/communications ecosystems accelerates long-term technological leadership.',
    epistemicTag: 'documented_fact',
    sourceName: 'Encyclopædia Britannica',
    sourceUrl: 'https://www.britannica.com/place/Bayt-al-Hikmah',
  },
  {
    id: 'enc_suez_malacca',
    category: 'Geography & Logistics',
    title: 'Maritime Chokepoints: Suez, Gibraltar, Hormuz & Malacca',
    period: '1869 CE – Present',
    summary:
      'Narrow sea passages compress global maritime trade into defendable corridors. Suez links Europe to the Indian Ocean, while Malacca carries the majority of East–West shipping.',
    strategicLesson: 'Control or diplomatic access to maritime chokepoints sustains convoy trade routes and naval projection.',
    epistemicTag: 'documented_fact',
    sourceName: 'Britannica / UNCTAD Maritime Review',
    sourceUrl: 'https://www.britannica.com/topic/Suez-Canal',
  },
  {
    id: 'enc_chain_home',
    category: 'Science & Institutions',
    title: 'Chain Home Radar & Integrated Air Defence',
    period: '1938 – 1945 CE',
    summary:
      'Britain linked coastal radar arrays with Dowding sector control rooms, directing fighter squadrons to incoming raids without wasting fuel on continuous standing patrols.',
    strategicLesson: 'Sensor networks and industrial command integration act as force multipliers when defending outnumbered territory.',
    epistemicTag: 'documented_fact',
    sourceName: 'Imperial War Museum',
    sourceUrl: 'https://www.iwm.org.uk/history/the-battle-of-britain',
  },
  {
    id: 'enc_atlantic_charter',
    category: 'Treaties & Organizations',
    title: 'The Atlantic Charter & United Nations Origins',
    period: '1941 – 1945 CE',
    summary:
      'A joint wartime declaration by Roosevelt and Churchill outlining freedom of the seas, disarmament, and international dispute resolution that evolved into the 1945 UN Charter.',
    strategicLesson: 'Grand Strategy combines industrial mobilization with post-conflict international institutions.',
    epistemicTag: 'documented_fact',
    sourceName: 'U.S. National Archives',
    sourceUrl: 'https://www.archives.gov/milestone-documents/atlantic-charter',
  },
  {
    id: 'enc_bretton_woods',
    category: 'Civilizations & Empires',
    title: 'Bretton Woods & Modern World Bank Indicators',
    period: '1944 CE – Present',
    summary:
      'Post-WWII financial architecture established the World Bank and IMF to reconstruct infrastructure and track standardized national GDP and demographic accounts.',
    strategicLesson: 'Standardized fiscal accounting allows modern planners to track deficits, inflation, and infrastructure ROI accurately.',
    epistemicTag: 'documented_fact',
    sourceName: 'World Bank Open Data',
    sourceUrl: 'https://data.worldbank.org/',
  },
  {
    id: 'enc_kadesh_estimates',
    category: 'Historical Leaders',
    title: 'Historical Data Completeness & Disputed Estimates',
    period: 'Ancient – Contemporary',
    summary:
      'Pre-statistical empires lack modern census ledgers. Ancient army sizes (such as Herodotus’s claims on Persia) and shifting colonial borders often involve historical uncertainty or competing territorial claims.',
    strategicLesson: 'IMPERIA explicitly tags verified facts separately from estimated stats, disputed claims, and alternate history.',
    epistemicTag: 'contested_interpretation',
    sourceName: 'Oxford Classical Dictionary',
    sourceUrl: 'https://www.britannica.com/science/historiography',
  },
];

export const PERIOD_COMPARISON_MATRIX: PeriodComparisonRow[] = [
  {
    era: 'Ancient Bronze / Iron Age',
    years: '3000 – 500 BCE',
    governance: 'Divine Kingship, Satrapies & Temple Estates',
    economy: 'Irrigated river agriculture, silver/copper weights',
    logistics: 'River barges, royal relay roads, caravan trails',
    militaryDoctrine: 'Chariots, infantry levies, oared galleys',
    dataConfidence: '70–80% (Archaeological & Inscriptions)',
  },
  {
    era: 'Classical Antiquity',
    years: '500 BCE – 500 CE',
    governance: 'Direct Poleis, Republics & Imperial Principate',
    economy: 'Standardized coinage, Mediterranean maritime trade',
    logistics: 'Paved Roman viae, grain fleets, aqueducts',
    militaryDoctrine: 'Phalanx, professional legions, trireme fleets',
    dataConfidence: '82–88% (Epigraphy & Histories)',
  },
  {
    era: 'Medieval / Golden Age',
    years: '500 – 1450 CE',
    governance: 'Caliphal Chancery, Feudal Kingdoms & Guilds',
    economy: 'Silk Road banking, agrarian manors, paper mills',
    logistics: 'Caravanserais, dhow & cog sea lanes',
    militaryDoctrine: 'Heavy cavalry, siege engines, fortified castles',
    dataConfidence: '80–85% (Chronicles & Chancery Rolls)',
  },
  {
    era: 'Industrial & WWI',
    years: '1800 – 1918 CE',
    governance: 'Constitutional Monarchies & Mass Republics',
    economy: 'Coal, Bessemer steel, global gold standard',
    logistics: 'Steam railways, telegraph, Suez & Panama canals',
    militaryDoctrine: 'Mass conscription, dreadnoughts, early aviation',
    dataConfidence: '95–97% (National Censuses & Archives)',
  },
  {
    era: 'World War II',
    years: '1939 – 1945 CE',
    governance: 'War Cabinets, Mobilized Democracies & Dictatorships',
    economy: 'Total industrial mobilization & Lend-Lease',
    logistics: 'Atlantic convoys, mechanized armor, long-range airlift',
    militaryDoctrine: 'Combined arms, aircraft carriers, radar air defence',
    dataConfidence: '98% (Declassified War Archives)',
  },
  {
    era: 'Cold War & Modern',
    years: '1945 – 2026 CE',
    governance: 'UN Member States, Alliances & Supranational Blocs',
    economy: 'Semiconductors, clean energy, global finance',
    logistics: 'Container shipping, jet aviation, orbital satellites',
    militaryDoctrine: 'Deterrence, precision cyber-aerospace, joint coalitions',
    dataConfidence: '99% (World Bank & Satellite Telemetry)',
  },
];

export const HISTORY_QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q_kadesh',
    period: 'Ancient Era (c. 1259 BCE)',
    category: 'borders',
    difficulty: 'easy',
    question: 'Which famous diplomatic milestone followed the Battle of Kadesh between Ramesses II and Hattusili III?',
    options: [
      'The creation of the first steamship canal',
      'One of history’s earliest surviving written peace & mutual-defence treaties',
      'The invention of modern printed paper currency',
      'The formation of the North Atlantic Treaty Organization',
    ],
    correctIndex: 1,
    explanation:
      'Ratified around 1259 BCE on silver and clay tablets, the Egyptian–Hittite treaty is celebrated as one of the earliest surviving written international peace accords.',
    sourceName: 'UNESCO & Istanbul Archaeology Museum',
  },
  {
    id: 'q_royal_road',
    period: 'Ancient Iron Age (c. 515 BCE)',
    category: 'countries',
    difficulty: 'hard',
    question: 'How did Darius I solve the challenge of governing the vast Achaemenid Persian Empire from Susa to Sardis?',
    options: [
      'By abandoning provincial taxation completely',
      'By constructing the 2,700 km Royal Road relay system and standardized Satrapies',
      'By relying solely on Atlantic maritime convoys',
      'By abolishing coinage in favor of barter',
    ],
    correctIndex: 1,
    explanation:
      'The Royal Road allowed imperial couriers with fresh horses at relay stations to carry orders across Anatolia and Mesopotamia in days rather than months.',
    sourceName: 'Encyclopædia Britannica',
  },
  {
    id: 'q_ww2_radar',
    period: 'World War II (1940 CE)',
    category: 'countries',
    difficulty: 'hard',
    question: 'Which technological system proved decisive in helping the Royal Air Force coordinate fighter interceptions during the Battle of Britain?',
    options: [
      'Chain Home coastal radar integrated with sector command rooms',
      'Submarine underwater telegraph cables',
      'Steam-powered hot air observation balloons',
      'Orbital GPS satellites',
    ],
    correctIndex: 0,
    explanation:
      'Chain Home radar gave Britain early warning of incoming raids, letting Fighter Command conserve fuel and pilots by scrambling squadrons precisely when needed.',
    sourceName: 'Imperial War Museum',
  },
  {
    id: 'q_suez',
    period: 'Global Maritime Geography',
    category: 'borders',
    difficulty: 'easy',
    question: 'Why does the Suez Canal dramatically alter global strategic and trade logistics?',
    options: [
      'It connects the Arctic Ocean directly to the Mississippi River',
      'It links the Mediterranean and Red Seas, avoiding the long voyage around southern Africa',
      'It runs overland across the Himalayan mountains',
      'It is exclusively used for freshwater irrigation',
    ],
    correctIndex: 1,
    explanation:
      'Opened in 1869, the Suez Canal cuts thousands of kilometers off maritime routes between European ports and the Indian Ocean.',
    sourceName: 'Encyclopædia Britannica',
  },
  {
    id: 'q_epistemic',
    period: 'Historical Methodology',
    category: 'countries',
    difficulty: 'expert',
    question: 'Why must a historically authentic simulator distinguish between Verified Facts and Contested Claims?',
    options: [
      'Because historical records sometimes contain conflicting territorial claims or estimated ancient figures',
      'Because all maps before 1950 are completely fictional',
      'Because modern World Bank data never updates',
      'Because alternate history never changes borders',
    ],
    correctIndex: 0,
    explanation:
      'Responsible historical simulation separates primary-source consensus from ancient estimates, disputed border claims, and player-driven alternate-history outcomes.',
    sourceName: 'Oxford Historiography Guidelines',
  },
  {
    id: 'q_capital_cairo',
    period: 'Capitals & Geography',
    category: 'capitals',
    difficulty: 'easy',
    question: 'During the 15th century (1455 CE), which great sultanate and trading hub had its capital in Cairo?',
    options: [
      'The Mamluk Sultanate',
      'The Aztec Empire',
      'The Tokugawa Shogunate',
      'The Incan Empire',
    ],
    correctIndex: 0,
    explanation:
      'The Mamluk Sultanate ruled Egypt, the Levant, and parts of Arabia from Cairo, commanding lucrative spice and textile trade routes.',
    sourceName: 'Cambridge History of Egypt',
  },
  {
    id: 'q_capital_tokyo',
    period: 'Capitals & Geography',
    category: 'capitals',
    difficulty: 'easy',
    question: 'What was the historical name of Tokyo before it became the imperial capital of Japan in 1868?',
    options: [
      'Kyoto',
      'Edo',
      'Osaka',
      'Nagasaki',
    ],
    correctIndex: 1,
    explanation:
      'Edo was the seat of the Tokugawa shogunate before being renamed Tokyo ("Eastern Capital") when imperial rule was restored.',
    sourceName: 'Library of Congress Country Studies',
  },
  {
    id: 'q_leader_mehmed',
    period: 'Historical Leaders',
    category: 'leaders',
    difficulty: 'easy',
    question: 'Which Ottoman Sultan conquered Constantinople in 1453 CE, reshaping the geopolitical balance of the Eastern Mediterranean and Europe?',
    options: [
      'Suleiman the Magnificent',
      'Mehmed II (the Conqueror)',
      'Selim I',
      'Bayezid I',
    ],
    correctIndex: 1,
    explanation:
      'Sultan Mehmed II successfully besieged Constantinople at age 21, establishing Istanbul as the magnificent imperial capital of the Ottoman Empire.',
    sourceName: 'Topkapi Palace Museum Archives',
  },
  {
    id: 'q_leader_abraham',
    period: 'Historical Leaders & Presidents',
    category: 'leaders',
    difficulty: 'easy',
    question: 'Who served as the 16th President of the United States, guiding the nation through the American Civil War and preserving the Union?',
    options: [
      'George Washington',
      'Thomas Jefferson',
      'Abraham Lincoln',
      'Ulysses S. Grant',
    ],
    correctIndex: 2,
    explanation:
      'Abraham Lincoln led the United States through its greatest constitutional, military, and political crisis, issuing the Emancipation Proclamation.',
    sourceName: 'U.S. National Archives',
  },
  {
    id: 'q_border_balkans',
    period: 'Borders & Geopolitics',
    category: 'borders',
    difficulty: 'hard',
    question: 'In mid-15th century Europe (c. 1455 CE), the Balkan region was characterized by a complex frontier between the expanding Ottoman Empire and which of the following?',
    options: [
      'The Kingdom of Hungary, Serbian Despotate, and Venetian maritime outposts',
      'The modern European Union parliament',
      'The United Nations Security Council',
      'The North American Free Trade Agreement bloc',
    ],
    correctIndex: 0,
    explanation:
      'The Balkans in 1455 were a contested marchland featuring Hungarian fortresses, Serbian principalities, and Venetian naval ports.',
    sourceName: 'Medieval European Border Atlas',
  },
  {
    id: 'q_country_name_persia',
    period: 'Country Names & Civilization',
    category: 'countries',
    difficulty: 'easy',
    question: 'Which historical country name corresponds to the modern Islamic Republic of Iran?',
    options: [
      'Mesopotamia',
      'Persia',
      'Anatolia',
      'Levant',
    ],
    correctIndex: 1,
    explanation:
      'Iran was internationally known as Persia until 1935, when the government formally requested the use of Iran.',
    sourceName: 'Encyclopædia Iranica',
  },
  {
    id: 'q_capital_rome',
    period: 'Capitals & Antiquity',
    category: 'capitals',
    difficulty: 'easy',
    question: 'Which ancient Mediterranean capital served as the heart of the Roman Republic and Empire for centuries?',
    options: [
      'Athens',
      'Rome',
      'Carthage',
      'Alexandria',
    ],
    correctIndex: 1,
    explanation:
      'Rome grew from a small Tiber river settlement into the administrative and political hub of a vast Mediterranean and European empire.',
    sourceName: 'Cambridge Ancient History',
  },
  {
    id: 'q_border_mesopotamia',
    period: 'Geography & River Valleys',
    category: 'borders',
    difficulty: 'easy',
    question: 'Between which two historic rivers did ancient Mesopotamia flourish, giving rise to early writing and urban states?',
    options: [
      'Nile and Congo',
      'Tigris and Euphrates',
      'Yangtze and Yellow River',
      'Amazon and Orinoco',
    ],
    correctIndex: 1,
    explanation:
      'Mesopotamia (Greek for "land between rivers") developed in the fertile basin enclosed by the Tigris and Euphrates rivers in Western Asia.',
    sourceName: 'World Meteorological Organization / Ancient Rivers Survey',
  },
  {
    id: 'q_leader_churchill',
    period: '20th Century Leaders',
    category: 'leaders',
    difficulty: 'easy',
    question: 'Who served as Prime Minister of the United Kingdom during most of World War II, rallying public resolve through radio addresses?',
    options: [
      'Neville Chamberlain',
      'Winston Churchill',
      'Clement Attlee',
      'David Lloyd George',
    ],
    correctIndex: 1,
    explanation:
      'Winston Churchill led the wartime coalition government from 1940 to 1945, becoming a symbol of British defiance against Axis aggression.',
    sourceName: 'British Cabinet Office Archives',
  },
  {
    id: 'q_capital_paris',
    period: 'Capitals & European History',
    category: 'capitals',
    difficulty: 'easy',
    question: 'Which European capital city has served as the political and cultural center of France since the medieval Capetian dynasty?',
    options: [
      'Marseille',
      'Lyon',
      'Paris',
      'Bordeaux',
    ],
    correctIndex: 2,
    explanation:
      'Paris (historic Lutetia) has served as the capital of France and a major European capital of arts, philosophy, and statecraft for over a millennium.',
    sourceName: 'French National Archives',
  },
  {
    id: 'q_capital_baghdad',
    period: 'Islamic Golden Age (762 CE)',
    category: 'capitals',
    difficulty: 'hard',
    question: 'Which Abbasid caliph founded the circular city of Baghdad ("Madinat al-Salam") as his imperial capital along the Tigris River?',
    options: [
      'Harun al-Rashid',
      'Al-Mansur',
      'Al-Ma’mun',
      'Umar ibn al-Khattab',
    ],
    correctIndex: 1,
    explanation:
      'Caliph al-Mansur commissioned Baghdad in 762 CE, designing a circular administrative hub connected to Silk Road and Persian Gulf trade.',
    sourceName: 'Encyclopædia Britannica',
  },
  {
    id: 'q_capital_ankara',
    period: 'Modern Turkey (1923 CE)',
    category: 'capitals',
    difficulty: 'hard',
    question: 'Why did the newly proclaimed Republic of Turkey move its capital from Istanbul to Ankara in October 1923?',
    options: [
      'Ankara was centrally located in Anatolia and less exposed to naval blockade',
      'Istanbul had sunk below sea level',
      'Ankara possessed the only port on the Mediterranean',
      'Treaty terms required rotating capitals every decade',
    ],
    correctIndex: 0,
    explanation:
      'Ankara’s central Anatolian location had anchored the Turkish national movement and offered stronger strategic depth than coastal Istanbul.',
    sourceName: 'Turkish Historical Society',
  },
  {
    id: 'q_capital_brasilia',
    period: '20th Century Capitals (1960 CE)',
    category: 'capitals',
    difficulty: 'hard',
    question: 'Which modernist planned city replaced Rio de Janeiro as the federal capital of Brazil in 1960?',
    options: [
      'São Paulo',
      'Salvador',
      'Brasília',
      'Belo Horizonte',
    ],
    correctIndex: 2,
    explanation:
      'Designed by Lúcio Costa and Oscar Niemeyer, Brasília was built in Brazil’s interior highlands to integrate regional development.',
    sourceName: 'UNESCO World Heritage Centre',
  },
  {
    id: 'q_capital_samarkand',
    period: 'Timurid Renaissance (14th–15th Century)',
    category: 'capitals',
    difficulty: 'expert',
    question: 'Which Silk Road oasis city served as the imperial capital of Timur (Tamerlane) and a celebrated center of astronomy under Ulugh Beg?',
    options: [
      'Samarkand',
      'Kabul',
      'Lahore',
      'Tabriz',
    ],
    correctIndex: 0,
    explanation:
      'Samarkand hosted grand madrasas, Registan monuments, and Ulugh Beg’s observatory whose star tables rivaled Renaissance Europe.',
    sourceName: 'UNESCO Silk Roads Programme',
  },
  {
    id: 'q_capital_tenochtitlan',
    period: 'Mesoamerica (1325–1521 CE)',
    category: 'capitals',
    difficulty: 'hard',
    question: 'What island metropolis built on Lake Texcoco served as the capital of the Mexica (Aztec) Triple Alliance?',
    options: [
      'Cusco',
      'Tenochtitlan',
      'Tikal',
      'Teotihuacan',
    ],
    correctIndex: 1,
    explanation:
      'Tenochtitlan supported over 200,000 inhabitants with chinampa agriculture, aqueducts, and causeways before modern Mexico City rose on its site.',
    sourceName: 'National Museum of Anthropology (Mexico)',
  },
  {
    id: 'q_country_siam',
    period: 'Southeast Asian History',
    category: 'countries',
    difficulty: 'hard',
    question: 'Which Southeast Asian kingdom—the only nation in its region never formally colonized by European powers—changed its name from Siam to Thailand in 1939?',
    options: [
      'Myanmar',
      'Thailand',
      'Cambodia',
      'Laos',
    ],
    correctIndex: 1,
    explanation:
      'Through skillful diplomacy and modernization under Kings Mongkut and Chulalongkorn, Siam preserved sovereignty between British and French colonies.',
    sourceName: 'Encyclopædia Britannica',
  },
  {
    id: 'q_country_abyssinia',
    period: 'African Sovereignty',
    category: 'countries',
    difficulty: 'hard',
    question: 'Under what historical name was the Ethiopian Empire widely known in European diplomacy prior to the mid-20th century?',
    options: [
      'Numidia',
      'Abyssinia',
      'Nubia',
      'Rhodesia',
    ],
    correctIndex: 1,
    explanation:
      'Abyssinia/Ethiopia defeated Italian forces at the 1896 Battle of Adwa, safeguarding its independence and inspiring pan-African movements.',
    sourceName: 'UNESCO General History of Africa',
  },
  {
    id: 'q_country_ceylon',
    period: 'Indian Ocean History',
    category: 'countries',
    difficulty: 'easy',
    question: 'Which island nation situated along the strategic Indian Ocean sea lanes was known internationally as Ceylon until 1972?',
    options: [
      'Maldives',
      'Sri Lanka',
      'Mauritius',
      'Madagascar',
    ],
    correctIndex: 1,
    explanation:
      'Ceylon adopted the republican name Sri Lanka in 1972, reflecting its ancient heritage and strategic position south of India.',
    sourceName: 'Commonwealth Secretariat Archives',
  },
  {
    id: 'q_country_bretton',
    period: 'Post-WWII Economic Order (1944 CE)',
    category: 'countries',
    difficulty: 'expert',
    question: 'Which two international financial institutions were established at the 1944 Bretton Woods Conference in New Hampshire?',
    options: [
      'World Trade Organization and European Central Bank',
      'International Monetary Fund (IMF) and World Bank (IBRD)',
      'League of Nations and Bank for International Settlements',
      'OPEC and Asian Development Bank',
    ],
    correctIndex: 1,
    explanation:
      'Delegates from 44 Allied nations designed the IMF for exchange-rate stability and the IBRD (World Bank) to finance post-war reconstruction.',
    sourceName: 'U.S. Department of State Historical Office',
  },
  {
    id: 'q_leader_cyrus',
    period: 'Classical Antiquity (c. 539 BCE)',
    category: 'leaders',
    difficulty: 'hard',
    question: 'Which founder of the Achaemenid Persian Empire issued the famous clay cylinder preserving religious and civic autonomy in Babylon?',
    options: [
      'Xerxes I',
      'Cyrus the Great',
      'Cambyses II',
      'Artaxerxes I',
    ],
    correctIndex: 1,
    explanation:
      'Cyrus II allowed displaced peoples—including Judean exiles—to return home and restore their temples, establishing decentralized imperial rule.',
    sourceName: 'British Museum Collection',
  },
  {
    id: 'q_leader_saladin',
    period: 'Crusades Era (12th Century CE)',
    category: 'leaders',
    difficulty: 'hard',
    question: 'Who founded the Ayyubid Dynasty uniting Egypt and Syria, recapturing Jerusalem in 1187 while winning renown for chivalric diplomacy?',
    options: [
      'Baibars',
      'Saladin (Salah ad-Din)',
      'Nur ad-Din',
      'Al-Kamil',
    ],
    correctIndex: 1,
    explanation:
      'Salah ad-Din Yusuf ibn Ayyub consolidated Cairo and Damascus and concluded the 1192 Treaty of Jaffa with Richard the Lionheart.',
    sourceName: 'Cambridge History of Islam',
  },
  {
    id: 'q_leader_bismarck',
    period: '19th Century Realpolitik (1871 CE)',
    category: 'leaders',
    difficulty: 'expert',
    question: 'Which Prussian Minister-President orchestrated the unification of Germany in 1871 through Realpolitik and a web of defensive alliances?',
    options: [
      'Klemens von Metternich',
      'Otto von Bismarck',
      'Gustav Stresemann',
      'Helmuth von Moltke',
    ],
    correctIndex: 1,
    explanation:
      'Bismarck balanced European diplomacy after 1871 through the League of the Three Emperors and Triple Alliance to prevent two-front encirclement.',
    sourceName: 'German Historical Museum',
  },
  {
    id: 'q_leader_mandela',
    period: 'Modern Democratic Transition (1994 CE)',
    category: 'leaders',
    difficulty: 'easy',
    question: 'Who became South Africa’s first democratically elected President in 1994 after 27 years of imprisonment, championing national reconciliation?',
    options: [
      'Desmond Tutu',
      'Nelson Mandela',
      'Kwame Nkrumah',
      'Julius Nyerere',
    ],
    correctIndex: 1,
    explanation:
      'Nelson Mandela dismantled apartheid peacefully through constitutional negotiation and the Truth and Reconciliation framework.',
    sourceName: 'Nelson Mandela Foundation',
  },
  {
    id: 'q_leader_ashoka',
    period: 'Mauryan India (3rd Century BCE)',
    category: 'leaders',
    difficulty: 'expert',
    question: 'Which Mauryan Emperor renounced wars of conquest after the bloody Kalinga campaign, inscribing rock edicts promoting Dhamma and welfare?',
    options: [
      'Chandragupta Maurya',
      'Ashoka the Great',
      'Samudragupta',
      'Harsha',
    ],
    correctIndex: 1,
    explanation:
      'Ashoka’s Pillar and Rock Edicts from Afghanistan to South India document medical hospitals, shade trees along roads, and peaceful envoys.',
    sourceName: 'Archaeological Survey of India',
  },
  {
    id: 'q_border_westphalia',
    period: 'Early Modern Europe (1648 CE)',
    category: 'borders',
    difficulty: 'expert',
    question: 'Which 1648 peace settlement ended the Thirty Years’ War and established the modern principle of territorial state sovereignty?',
    options: [
      'Treaty of Utrecht',
      'Peace of Westphalia',
      'Congress of Vienna',
      'Treaty of Verdun',
    ],
    correctIndex: 1,
    explanation:
      'The Peace of Westphalia (Münster and Osnabrück) recognized sovereign jurisdiction over domestic borders and non-interference by foreign powers.',
    sourceName: 'Oxford Public International Law',
  },
  {
    id: 'q_border_tordesillas',
    period: 'Age of Exploration (1494 CE)',
    category: 'borders',
    difficulty: 'hard',
    question: 'Which 1494 treaty drew a longitudinal meridian in the Atlantic dividing newly explored non-European lands between Spain and Portugal?',
    options: [
      'Treaty of Tordesillas',
      'Treaty of Ghent',
      'Treaty of Nanking',
      'Treaty of Paris',
    ],
    correctIndex: 0,
    explanation:
      'Placing the line 370 leagues west of Cape Verde explains why Brazil became Portuguese-speaking while most neighboring South American territories spoke Spanish.',
    sourceName: 'Library of Congress',
  },
  {
    id: 'q_border_vienna',
    period: 'Post-Napoleonic Europe (1814–1815 CE)',
    category: 'borders',
    difficulty: 'expert',
    question: 'What diplomatic summit redrew European borders after Napoleon’s defeat and established the "Concert of Europe" balance-of-power system?',
    options: [
      'Peace of Augsburg',
      'Congress of Vienna',
      'Yalta Conference',
      'Treaty of Brest-Litovsk',
    ],
    correctIndex: 1,
    explanation:
      'Led by Metternich, Castlereagh, and Talleyrand, the Congress of Vienna prevented continent-wide great-power war for nearly four decades.',
    sourceName: 'Austrian State Archives',
  },
  {
    id: 'q_border_iron_curtain',
    period: 'Cold War Geopolitics (1946–1991 CE)',
    category: 'borders',
    difficulty: 'easy',
    question: 'What famous phrase popularized by Winston Churchill in 1946 described the ideological and fortified division across Europe during the Cold War?',
    options: [
      'The Atlantic Wall',
      'The Iron Curtain',
      'The Silk Frontier',
      'The Maginot Line',
    ],
    correctIndex: 1,
    explanation:
      'From Stettin in the Baltic to Trieste in the Adriatic, the Iron Curtain separated Western NATO-aligned states from the Soviet-led Eastern Bloc.',
    sourceName: 'National Churchill Museum',
  },
];
