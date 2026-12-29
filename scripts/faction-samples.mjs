import { factionStudySamples } from "./faction-study-samples.mjs";

// The approved palette and faction study articles are packaged with the reader preview only.
const samples = [
  {
    id: "mistmere-capital", title: "Mistmere", typeId: "demo-place", faction: "mistmere",
    summary: "The Veiled Capital rises in terraces from the Thaslyne’s marshy banks. River traffic gathers beneath the fog while the College and the Dominion’s governing institutions occupy the hill above it.",
    facts: [
      ["Faction", "Mistmere Dominion"],
      ["Region", "Central basin of Fen Veloth"],
      ["Waterway", "Thaslyne"],
      ["River harbor", "Drowned Quays"],
      ["Summit", "The Pinnacle"],
    ],
    body: [
      "## The river and the hill",
      "Mistmere occupies the only substantial height in the interior of Fen Veloth. The hill rises from the central basin of the Thaslyne, and centuries of building have made its natural slopes difficult to separate from the city’s terraces. The surrounding country remains marsh even where it has been drained or embanked. Much of the capital’s influence comes from occupying the point where navigable water and dependable high ground meet.",
      "The terraces divide the city by more than elevation. The lower tiers sit in persistent mist, closer to the docks and the people who make their living on the water. The broader upper terraces are drier and house wealthier residents and more of the government. The summit opens to the sky above the usual fog.",
      "## The Marsh-Edge and the Drowned Quays",
      "At the Marsh-Edge, reeds give way to piles and masonry. The Drowned Quays are the Dominion’s largest river harbor. Their piers receive grain barges, reed bundles, and goods from overseas merchants. In the Coracle Quarter inland from the quays, raft homes, stilt houses, and causeway huts make practical use of ground that offers little room for ordinary streets.",
      "The city’s river trade depends on much more than its wharves. The Thaslyne carries people and goods across the basin, while the Bay of Veils gives the Dominion its maritime access. The blockade that [[article:vaelen-stormward|Vaelen Stormward]] eventually broke showed how exposed the capital could be when a fortress controlled the bay entrance.",
      "## The working city on the Low Rise",
      "Stone causeways climb from the water to the Low Rise. The Guild Rows hold ropewalks and paper lofts alongside glassblowers and refiners who work with bog iron and marsh reagents. At the Causeway Gate, bronze sluice doors stand over a water stair where crews haul barges to the next tier. The gate also serves as an internal customs point.",
      "Public life comes together in Mistday Square. Chart-Writs are posted there, and the square serves both celebrations and protests. Lantern craft is a conspicuous part of festival life. Artists use glass, ribbon, and cut shades to shape colored light in the fog, where a display can change as the air moves.",
      "## The High Rise and the Pinnacle",
      "The High Rise has room for the Treasury Arcades, the houses of senior officials, and the Lanterncourt Amphitheatre. The Archivum Annex admits paying visitors to the College’s outer records. Higher still, the Pinnacle is dominated by the College, whose campus includes beacon towers, working halls, the Mist Veil Arboretum, and the Chart Hall above sealed repositories.",
      "The Council Halls flank the summit, while the Bastion of the Mists keeps its headquarters in a separate citadel. Pumps and aqueducts lift water from the Marsh-Edge to the upper terraces. The machinery must work continually to supply the driest part of a city surrounded by water.",
      "## Paper, charts, and signals",
      "Pressed-reed paper is inexpensive enough to sustain a busy trade in posted notices, tide tables, songs, and political satire. The same city that fixes the Dominion’s official charts in protected repositories also circulates everyday information in disposable sheets. Retired Living Charts, whose seals are spent, have become collectors’ objects. Their makers can be recognized by the character of their work.",
    ].join("\n\n"),
  },
  {
    id: "vaelen-stormward", title: "Vaelen Stormward", typeId: "demo-character", faction: "mistmere",
    summary: "A House Tidebound Magister-Commander remembered for the Storm of Artiem, which ended a forty-year blockade of the Bay of Veils and led to the Veilward Compact.",
    facts: [
      ["Faction", "Mistmere Dominion"],
      ["House", "Tidebound"],
      ["Rank", "Magister-Commander"],
      ["Recorded action", "Storm of Artiem"],
      ["Era", "End of the Pilotage War, about 462 years ago"],
    ],
    body: [
      "## What the record preserves",
      "Vaelen Stormward appears in the Dominion’s notable-figures register as a Magister-Commander of House Tidebound. The entry is brief, but its central event is well established in the Dominion’s account of the Pilotage War. Stormward raised the tempest that destroyed Castle Artiem, brought an end to the blockade of the Bay of Veils, and made a settlement with the Holy Pellaspont Empire possible.",
      "The revised account gives the date of the event more clearly than the shape of Stormward’s life. It places the end of the war about 462 years ago and connects his name to the crisis. His public legacy is much better documented than his early career, training, or personal circumstances.",
      "## A fortress at the mouth",
      "The Bay of Veils is the Dominion’s route to overseas commerce. The approach is narrow enough, and difficult enough to navigate, that control at the entrance could shut down traffic without requiring a land campaign inside Fen Veloth. During the Pilotage War, Pellaspont made that possibility real by fortifying the approach at Castle Artiem.",
      "The blockade lasted about forty years. The Dominion reorganized inland markets and rationed convoy traffic, while clandestine routes carried what could still get through. The war turned an exposed part of the coast into a question of survival. For a city such as [[article:mistmere-capital|Mistmere]], linked by river to the bay, disruption at the coast could be felt far inland.",
      "## The Storm of Artiem",
      "The Dominion history describes a tempest spanning the bay and overwhelming the fortress. In its account the force of the storm continued into the Pellaspont River and damaged the Empire’s southern reaches. The event remains an example of what exceptional hydromancy could achieve under conditions that favored a Dominion practitioner.",
      "The source treats the scale as singular. It gives an account of the consequences rather than a method that later practitioners could repeat. Stormward’s lasting place in military memory rests on the destruction of the blockade and on the warning the event gave to both sides about further conflict in these waters.",
      "## The Veilward Compact",
      "The settlement closed Castle Artiem and recognized exclusive Dominion pilotage inside the Bay of Veils. The fortress mattered in the agreement because it could control the passage on which the Dominion depended. Pilotage mattered because local knowledge of the bay’s reefs, shoals, and mist already made passage difficult for unfamiliar crews.",
      "The Dominion regards the Empire’s current reconstruction of Artiem as a renewal of that old threat. Its assessment turns on the fortress’s capacity to choke the bay, regardless of how the Imperial court presents the building work.",
      "## A precedent for the Bastion",
      "Archmagister Tristayne Awen drew a practical lesson from the war. A military institution could develop and train capable hydromancers, while the appearance of another figure with Stormward’s exceptional power could never be guaranteed. The ensuing reforms helped turn hydromancy into a deliberately cultivated part of the Bastion’s work. Stormward remains the example against which the exceptional scale of the Artiem event is measured.",
    ].join("\n\n"),
  },
  {
    id: "pella", title: "Pella", typeId: "demo-place", faction: "pella",
    summary: "The capital of the Holy Pellaspont Empire stands in the fertile basin of the Pellaspont River. Its basilicas, monasteries, and courts tie the city to the founding of the Empire and the anointment of its rulers.",
    facts: [
      ["Faction", "Holy Pellaspont Empire"],
      ["Region", "Imperial Heartlands"],
      ["Waterway", "Pellaspont River"],
      ["Traditional founding", "About 3,950 years ago"],
      ["Landmark", "Grand Basilica of Pella"],
    ],
    body: [
      "## The Heartlands capital",
      "Pella stands at the center of the Imperial Heartlands, where the fertile Pellaspont basin supports villages, estates, and well-watered fields. The river gives the capital a route through the agricultural country around it. Roads converge there and link the surrounding markets and noble holdings to the government. The countryside’s grain, orchards, and other produce help sustain the concentration of wealth and office in the city.",
      "The Heartlands are also a direct source of strength for the crown. Revenue and troops drawn from the crown estates give the Emperor resources of his own alongside the tribute and service owed by the satrapies. That relationship makes the country around the capital politically important as well as prosperous.",
      "## The founding and the First Basilica",
      "Imperial chronicles place the founding about 3,950 years ago. In their account [[article:saint-lysander|Lysander]] returned to a bend in the Pellaspont after the War of Freedom and established a new seat for his rule. Freed people, farmers, and warriors are said to have gathered to raise the first walls. The same tradition credits his six companions with establishing the early monasteries.",
      "The founding narrative locates the First Basilica where Lysander is said to have drawn the divine fish from the river. Imperial descriptions also associate the Grand Basilica with that place. The sacred geography is part of the tradition through which the Church explains the capital’s importance, and the basilica remains a destination for pilgrims.",
      "## The crown and the Council of Pella",
      "When an Emperor dies or abdicates, the Council of Pella gathers senior priests to choose and anoint the next ruler. A dynastic heir is often the customary choice. The Council can reject that heir or elevate a candidate when a succession is disputed. The Rite of Anointment gives the chosen ruler the Church’s recognition, without which the claim to the throne is incomplete.",
      "The city also draws the Empire’s satraps to its diets when summoned. Those rulers keep considerable control within their own regions. Pella is where that regional power comes into direct contact with the crown and with the Church that recognizes it.",
      "## A river city built in stone",
      "The chronicles of the Imperial Zenith remember the city by its rising cathedrals, marble bridges, and statues of Lysander. That combination of river engineering and sacred display is characteristic of the wider Empire. Bridges, aqueducts, and triumphal arches express public authority in stone, while cathedral interiors provide a setting for stained glass, mosaics, and reliquaries.",
      "The Sunburst of Lysander appears in religious and civic decoration. Golden rays over crimson give the emblem its customary colors. The same imagery reaches beyond the monuments into banners, seals, and the silver coins commonly called Suns.",
      "## Pilgrimage and the Day of Radiance",
      "Worship links the city to the river outside the basilicas. On the Day of Radiance, priests kindle fires along riverbanks at dawn in remembrance of Lysander’s reported vision. Pilgrimage to the Grand Basilica brings the foundation story into the lives of people from across the Empire. The city’s reputation as a place of learning and pilgrimage has grown alongside its role as the seat of government.",
    ].join("\n\n"),
  },
  {
    id: "saint-lysander", title: "Saint Lysander", typeId: "demo-character", faction: "pella",
    summary: "The founding ruler of the Pellaspont Empire and central figure of its Church. Imperial histories place his life during the War of Freedom and preserve accounts of miracles that belong to the Empire’s religious tradition.",
    facts: [
      ["Faction", "Holy Pellaspont Empire"],
      ["Titles", "First Emperor, Saint"],
      ["Associated city", "Pella"],
      ["Founding era", "About 4,000–3,900 years ago"],
      ["Emblem", "Sunburst of Lysander"],
    ],
    body: [
      "## The river vision",
      "Imperial founding history describes Lysander as the son of enslaved laborers under Elven overseers. It opens his public life with an encounter on the bank of the Pellaspont River. While fishing, he is said to have drawn a shining fish from the water and heard the voice of God. The episode supplies the founding tradition with its account of the origin of Lysander’s authority.",
      "Later worship commemorates that encounter on the Day of Radiance. The account of a speaking fish belongs to the Empire’s devotional tradition. Reading the story as the Church tells it helps explain why the river, light, and the place where he reportedly received the vision recur in the Empire’s monuments and observances.",
      "## The War of Freedom and the Venerable Six",
      "Lysander’s following spread through the river valleys, where revolts broke out against the ruling powers. The chronicles place six companions close to him. Remembered as the Venerable Six, they are associated with the eventual founding of the six Monastic Orders and with the early defense of the Empire’s faith.",
      "The Battle of Daran Fields appears in this part of the founding narrative. Legends credit Lysander with calling down a light that changed the course of the battle. Accounts of the war are told from the perspective of its Imperial heirs, who interpret victory and the liberation of the Heartlands through the language of divine deliverance.",
      "## The first crown at Pella",
      "With the Heartlands secured, Lysander established [[article:pella|Pella]] on the Pellaspont, according to the chronicles. There he took the first imperial crown and consecrated the First Basilica. The accounts describe the act as a union of government and sacred authority. Regions brought into the new state were bound by pledges to the crown and the faith.",
      "The chronicles date the founding and first coronation to about 3,950 years ago. Their story of the Five Crusades of Liberation follows the founding, while the account of Lysander’s final campaign is set about 3,900 years ago. These dates are broad placements in the Imperial chronology.",
      "## The Battle of Acadia and his death",
      "The founding history sends Lysander south against the King of Drakes. The celebrated account tells of a duel at Acadia and attributes the victory to Lysander’s radiance. It also connects his death to wounds sustained there. He was reportedly taken back to Pella, where he entrusted his sword and charge to his companions before dying.",
      "The Venerable Six declined to claim the crown for themselves. The Imperial account presents their choice of a successor as the precedent for an emperor receiving legitimacy through the Church. That tradition eventually took the form of the Rite of Anointment.",
      "## Public memory and iconography",
      "Imperial art uses golden rays on crimson for the Sunburst of Lysander. The Sword of Radiance often appears beside it. Versions of the imagery decorate cathedrals, banners, and the silver coins called Suns. The prevalence of these symbols shows the reach of the saint’s cult. It also reflects the continuing place of the founding story in the Empire’s political institutions.",
    ].join("\n\n"),
  },
  {
    id: "valdris-capital", title: "Valdris", typeId: "demo-place", faction: "valdris",
    summary: "The island capital of the Trade Republic occupies sheltered harbors on the west coast of Fen Rhun. Its warehouses, shipyards, and civic buildings combine older Elven architecture with the needs of a maritime trading state.",
    facts: [
      ["Faction", "Trade Republic of Valdris"],
      ["Island", "Fen Rhun"],
      ["Waterway", "Strait of Rhun"],
      ["Mainland counterpart", "Senn Velothi"],
      ["Civic institution", "Council Hall"],
    ],
    body: [
      "## The island and the old city",
      "Valdris stands on the western coast of Fen Rhun, the island that once gave its name to an Elven city and kingdom. The present capital grew out of that older settlement. It faces the narrow Strait of Rhun, with a mainland counterpart at Senn Velothi across the water. Its interconnected harbors offer access to the strait and shelter from storms coming off the Great Eastern Ocean.",
      "During the Great Renovation, the republic adapted surviving Elven buildings for new commercial and administrative uses. The city’s history is visible in the relationship between its practical port infrastructure and the civic and residential spaces inherited from the earlier capital.",
      "## Merchant quays and the Grand Harbor",
      "The Grand Harbor Complex gathers a number of natural harbors into a working port. House Valdris’s quays receive the largest merchant vessels. Cranes, loading facilities, and warehouses move cargo from ship to shore and onward to storage. The Merchant Storage Complex lets merchants hold goods across seasons, while the Great Vault houses especially valuable imports.",
      "House Therion’s Trade District brings foreign commerce into the streets behind the waterfront. Its markets and exchange houses serve merchants moving between several currencies. Foreign merchants have quarters and consulates there, and the Bank of Valdris operates under the Kaelendil Banking Consortium. Valdrissi Golden Ducats, made with Dwarven runic enhancements, are an important standard in the republic’s trade.",
      "## The Arsenal and the Naval Academy",
      "The Valdrissi Arsenal occupies the northern harbor sections. Its dry docks, foundries, and workshops build and maintain the republic’s vessels. Some structures go back to the Elven kingdom, and the shipyards combine inherited maritime technology with later Valdrissi practice.",
      "House Mirena’s Naval Academy occupies a protected cove. Its training harbor allows students to develop their skills in smaller boats before moving to full-sized vessels, and the academy’s lighthouse is both a navigation aid and a visible symbol of its work. [[article:ilyas-fenmar|Ilyas Fenmar]] is among the officers whose accounts connect an academy education to a career at sea.",
      "## The Council Hall and its records",
      "The republic built the Council Hall around older Elven ceremonial spaces. These adapted rooms house meetings of the merchant families and their advisers. Their political inheritance is set down in such documents as the Proclamation of the Republic and the Charter of Merchants, both kept in the Archive of Charters.",
      "Trade agreements, contracts, and diplomatic correspondence fill out the archive’s collections. These records show how much of government depends on the written arrangements that let people, capital, and goods move between the island and territories beyond it.",
      "## The terraces and Crown Heights",
      "Above the harbors the city extends into rolling hills once terraced by the Elves. Older residences sit alongside newer construction. Crown Heights commands views over the strait and out toward the Great Eastern Ocean, making it a useful site for the capital’s signal station. The elevation links a neighborhood of prominent estates to the city’s maritime work of watching ships and communicating with the mainland.",
    ].join("\n\n"),
  },
  {
    id: "ilyas-fenmar", title: "Ilyas Fenmar", typeId: "demo-character", faction: "valdris",
    summary: "A vice admiral of the Valdrissi Northern Fleet who trained at the Naval Academy. His profile records a reputation for mathematical gunnery, close-quarters command, and service against maritime raiders.",
    facts: [
      ["Faction", "Trade Republic of Valdris"],
      ["Rank", "Vice Admiral"],
      ["Service", "Northern Fleet"],
      ["Training", "Naval Academy"],
      ["Named instrument", "Northfinder, an Admiralty sextant"],
    ],
    body: [
      "## From a guild household to the fleet",
      "Ilyas Fenmar grew up in the household of a member of the Jeweler’s Guild. The contemporary profile gives him a prosperous trade to follow at home, but says that he preferred the prospect of life at sea. He earned money as an apprentice and used it to pay for entry to the Naval Academy. The source presents the decision as his own and records few other details of his early life.",
      "The move took him from a guild household into an institution at the center of the republic’s maritime life. His account is one example of the routes into naval service that a working port could offer. It gives no indication that a court appointment or an inherited commission determined his first place in the fleet.",
      "## Education at the Naval Academy",
      "The Naval Academy occupies a sheltered cove at [[article:valdris-capital|Valdris]]. The capital’s description lists its navigation schools, seamanship grounds, and harbor for smaller training craft. Fenmar’s profile speaks most specifically of his ability with gunnery. Artillery and small arms both figure in the record, and the profile credits him with bringing a mathematical cast to his shipboard work.",
      "This reputation came to the attention of the admiral of the Northern Fleet, who selected him as vice admiral. The account establishes the appointment and the skills associated with it, without supplying a year-by-year career or the details of every earlier command.",
      "## Northern Fleet service",
      "Fenmar’s service profile emphasizes operations against maritime raiders. It shows him moving between positions of command and fighting alongside the people he leads, a combination that accounts for his reputation for precision and personal resolve. The named career achievements are confined to this part of his military life. It would be difficult to recover the Northern Fleet’s overall campaign record from this profile alone.",
      "The Northern Fleet belongs to the republic whose capital trains crews, builds ships, and maintains the facilities they rely on. The city’s Arsenal and Naval Academy help explain why a profile of a Valdrissi officer might devote so much attention to instruments and to practical education.",
      "## Northfinder and his other equipment",
      "The equipment list identifies Northfinder as an Admiralty sextant and a precision navigation instrument. Its close association with Fenmar fits the profile’s emphasis on measurement. The source supplies its name and function. It leaves its construction, material, dimensions, and ornament undescribed.",
      "The list also names two matched Valdrissi pistols, Sea Breeze and Sea Wind, alongside a boarding cutlass and a naval uniform marked with his rank and fleet. Together these details tie Fenmar to a republic whose accounts give maritime technology a prominent place.",
      "## Reputation in the contemporary account",
      "The source credits Fenmar with a strong record in boarding engagements against Orcish pirate vessels and singles out his defeat of a raid leader. It gives him an age of thirty-six at the time of its account. The profile was written to describe notable individuals, so its details are useful evidence of his recorded reputation. It supplies neither a calendar date for that incident nor a full chronology of his service.",
    ].join("\n\n"),
  },
  ...factionStudySamples,
];

export const factionByArticle = Object.fromEntries(samples.map(({ id, faction }) => [id, faction]));

export function withFactionSamples(workspace) {
  const fieldsByType = new Map();
  const types = workspace.types.map((type) => {
    const labels = new Set(samples.filter(({ typeId }) => typeId === type.id).flatMap(({ facts }) =>
      facts.map(([label]) => label),
    ));
    if (!labels.size) return type;

    const fields = new Map(type.fields.map((field) => [field.name.toLowerCase(), field]));
    for (const label of labels) {
      const key = label.toLowerCase();
      if (fields.has(key)) continue;
      fields.set(key, { id: `sample-article-${key.replaceAll(" ", "-")}`, name: label, kind: "text" });
    }
    fieldsByType.set(type.id, fields);
    return { ...type, fields: [...fields.values()] };
  });

  const articles = samples.map(({ id, title, typeId, summary, body, facts }) => {
    const fields = fieldsByType.get(typeId);
    const values = Object.fromEntries(facts.map(([label, value]) => [fields.get(label.toLowerCase()).id, value]));
    return { id, title, typeId, summary, body, aliases: [], links: [], values, media: [] };
  });

  return { ...workspace, types, articles: [...workspace.articles, ...articles] };
}
