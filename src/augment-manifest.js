import {FORGE_AUGMENTS} from './forge-data.js';
import {forgeAugment} from './forge-augments.js';
import {liveAugment,liveAugments} from './live-content.js';
import {SHIP_GROUPS} from './account-identities.js';
import {gameShipSlots} from './game-slot-manifest.js';

// Never use a collection number as a profile URL or inventory key.
const groupByCollection=new Map();
for(const group of SHIP_GROUPS){
  const collection=gameShipSlots(group)?.shipId;
  if(collection>0)groupByCollection.set(collection,groupByCollection.has(collection)?null:String(group));
}
/**
 * Dated source-verified game augment metadata, extracted from
 * Linuxxy0/AzurLaneData data/augments.json (2026-05-02).
 * Contains no binary icons. A specialized limit_group is an internal ship
 * collection ID, NOT the public ship GroupID.
 */
export const AUGMENT_SOURCE='https://github.com/Linuxxy0/AzurLaneData-2026-5-2-16-08-11/blob/main/data/augments.json';
export const AUGMENT_SOURCE_DATE='2026-05-02';
// Type eligibility transcribed from the upstream types/augments.d.ts.
const AUGMENT_HULLS={
  1:[1],2:[2],3:[2,12],4:[3,18,19],5:[3,13,18,19],
  6:[4,5,10],7:[6,7],8:[8,17],9:[2,3],10:[22,23,24]
};
const AUGMENTS={
"9000":["Ultra Rainbow Hammer",1,3,5,1,0,1,[["hp",99,0],["luck",9,0]]],
"10000":["Huggy Pillow of Bravery",1,19,5,1,1,1,[["fp",22,10],["hit",13,5]]],
"10020":["Afternoon of Surging Elegance",2,115,5,1,1,1,[["fp",22,10],["rld",15,5]]],
"10040":["Lucky Ship's \"Punishers\"",4,244,5,1,1,1,[["eva",20,10],["fp",20,5]]],
"10060":["No More Tears",6,55,5,1,1,1,[["fp",25,10],["rld",10,5]]],
"10080":["Hydrophone Calibration Device",8,340,5,1,1,1,[["trp",22,10],["rld",7,5]]],
"10100":["Templar Knight's Battle Standard",6,353,5,1,1,1,[["fp",25,10],["hit",6,5]]],
"10120":["Punctual Glory",7,148,5,1,1,1,[["avi",25,10],["aa",17,5]]],
"10140":["Concentrated Beam-Type Assault Rigging NT",7,252,5,1,1,1,[["avi",30,10],["rld",10,5]]],
"10160":["Carabinier's Honored Hallmark",1,415,5,1,1,1,[["fp",20,10],["hit",10,5]]],
"10180":["Type-35 \"Ayanami\" Anti-Ship Armament",1,155,5,1,1,1,[["trp",22,10],["hit",13,5]]],
"10200":["For Love and Peace",7,145,5,1,1,1,[["avi",25,10],["hit",17,5]]],
"10220":["Night Princess's Caprice",1,103,5,1,1,1,[["hp",150,20],["fp",20,5]]],
"10240":["Storm-Breaking Fist?",2,239,5,1,1,1,[["fp",20,10],["hit",20,5]]],
"10260":["Just Like Cleve",2,329,5,1,1,1,[["fp",22,10],["hit",15,5]]],
"10280":["1-Cent Coins",8,344,5,1,1,1,[["trp",22,10],["rld",7,5]]],
"10300":["Pirozhki",2,262,5,1,1,1,[["fp",22,10],["eva",15,5]]],
"10320":["Tem and Opie",1,359,5,1,1,1,[["fp",20,10],["hit",10,5]]],
"10340":["Majestic Phoenix",7,230,5,1,1,1,[["avi",30,10],["luck",6,2]]],
"10360":["Sparkling Reverie",2,10091,5,1,0,1,[["fp",32,0],["rld",20,0]]],
"10380":["Astrumnox",7,10092,5,1,0,1,[["avi",40,0],["rld",15,0]]],
"10400":["Edel Schwert",6,10093,5,1,0,1,[["fp",35,0],["hit",11,0]]],
"10420":["Oren Herald",4,10094,5,1,0,1,[["fp",32,0],["hit",15,0]]],
"10440":["Grand Floracion",7,10095,5,1,0,1,[["avi",30,0],["hit",17,0]]],
"10460":["Elder Lily",4,10096,5,1,0,1,[["hp",280,0],["eva",15,0]]],
"10480":["Custom-made Companion Rigging - Raubtier",1,236,5,1,1,1,[["fp",22,10],["hp",170,30]]],
"10500":["Delicious Nagara-class Nabemono",2,182,5,1,1,1,[["fp",20,10],["hit",20,5]]],
"10520":["Dame's Medal of Grace",6,129,5,1,1,1,[["fp",25,10],["hit",6,5]]],
"10540":["The General's Battlecoat",4,49,5,1,1,1,[["fp",25,10],["hit",20,5]]],
"10560":["Prank-of-the-Day!",8,358,5,1,1,1,[["trp",25,10],["hit",15,5]]],
"10580":["Bizarre Teatime",7,376,5,1,1,1,[["avi",25,10],["asw",17,5]]],
"10600":["Knight-Princess's Gauntlets",1,347,5,1,1,1,[["fp",22,10],["hp",180,20]]],
"10620":["Sims' Playtime",1,26,5,1,1,1,[["fp",22,10],["hp",120,30]]],
"10640":["Trayastrimsa-Heaven White Scarf",4,202,5,1,1,1,[["trp",25,10],["hit",20,5]]],
"10660":["The Complete Old Lady Kit",6,411,5,1,1,1,[["fp",20,10],["rld",15,5]]],
"10680":["Hunter's Insignia",4,364,5,1,1,1,[["hit",25,5],["rld",15,5]]],
"10700":["Floaty Sparkly",1,167,5,1,1,1,[["trp",22,10],["hit",10,5]]],
"10720":["Full Burst Javelin",1,101,5,1,1,1,[["fp",13,5],["trp",30,10]]],
"10740":["Lonely Queen's Flag",6,251,5,1,1,1,[["fp",25,10],["rld",10,5]]],
"10780":["Fantastic Loop",2,349,5,1,1,1,[["fp",20,10],["eva",17,5]]],
"10800":["Another Precious Thing",2,114,5,1,1,1,[["fp",20,10],["hit",17,5]]],
"10820":["Prinsesstårta",1,10061,5,1,0,1,[["trp",40,0],["fp",18,0]]],
"10840":["Cream Puff",6,10062,5,1,0,1,[["fp",35,0],["rld",12,0]]],
"10860":["Strawberry Mille-Feuille",4,10063,5,1,0,1,[["fp",30,0],["eva",10,0]]],
"10880":["Mango Vanilla Crepe",2,10064,5,1,0,1,[["fp",32,0],["rld",20,0]]],
"10900":["Souffle Pancake",6,10065,5,1,0,1,[["fp",35,0],["rld",15,0]]],
"10920":["Manjuu Bun",7,10066,5,1,0,1,[["avi",35,0],["hit",17,0]]],
"10940":["Papanasi",2,10067,5,1,0,1,[["trp",32,0],["aa",20,0]]],
"10960":["Macaroon",6,10069,5,1,0,1,[["fp",28,0],["hit",20,0]]],
"10980":["Roasted Sweet Potato",7,10068,5,1,0,1,[["avi",40,0],["hit",15,0]]],
"11000":["Calculations Complete!",6,249,5,1,1,1,[["fp",20,10],["rld",15,5]]],
"11020":["The Guardian's Bestowed Sword",1,288,5,1,1,1,[["trp",30,10],["hit",10,5]]],
"11040":["What Once Was Her World",1,267,5,1,1,1,[["fp",26,10],["hp",200,20]]],
"11060":["Mutsuki's Candy!",1,271,5,1,1,1,[["trp",25,10],["rld",15,10]]],
"11080":["Sister Sara's Magic Wand!",7,74,5,1,1,1,[["avi",30,10],["rld",10,5]]],
"12000":["Magie de l'Amitié",1,395,5,1,1,1,[["trp",20,10],["hit",10,5]]],
"12020":["Incanto",6,410,5,1,1,1,[["fp",25,10],["rld",10,5]]],
"12040":["A Royal Knight's Pride",6,135,5,1,1,1,[["fp",25,10],["hit",15,5]]],
"12060":["Houston's Liftoff",4,43,5,1,1,1,[["fp",25,10],["hp",200,20]]],
"12080":["Buster Borr Upgrade",2,10083,5,1,0,1,[["trp",32,0],["aa",20,0]]],
"12100":["Battle Tracto Max Upgrade",4,10084,5,1,0,1,[["fp",30,0],["eva",10,0]]],
"12120":["Dyna Wing",4,10085,5,1,0,1,[["fp",35,0],["eva",15,0]]],
"12140":["Big Goldburn Zentangle",7,10086,5,1,0,1,[["avi",40,0],["hit",10,0]]],
"12160":["Kaiju Seed",6,10087,5,1,0,1,[["fp",35,0],["rld",15,0]]],
"12180":["Live Baton",6,10088,5,1,0,1,[["fp",35,0],["avi",20,0]]],
"12200":["Dragon Ornament",5,10089,5,1,0,1,[["fp",30,0],["eva",22,0]]],
"12220":["Primal Accepter",2,10081,5,1,0,1,[["fp",32,0],["rld",20,0]]],
"12240":["Confinement Program",6,10082,5,1,0,1,[["fp",35,0],["rld",12,0]]],
"12260":["Bludgeon of Faith",4,455,5,1,1,1,[["fp",25,10],["hit",20,5]]],
"12280":["Surcouf's Sunday",8,350,5,1,1,1,[["trp",22,10],["fp",20,5]]],
"12300":["The Sturdiest, Strongest Shield",6,65,5,1,1,1,[["fp",25,10],["hit",13,5]]],
"12320":["Mini Lebe",1,379,5,1,1,1,[["fp",25,10],["hit",13,5]]],
"12340":["Emotion-Concealing Garb",8,343,5,1,1,1,[["trp",25,10],["eva",10,5]]],
"12360":["The Sweetness of Cloudwatching",4,122,5,1,1,1,[["fp",20,10],["eva",10,5]]],
"12380":["Sister's Care Package",9,188,5,1,1,1,[["fp",22,10],["eva",10,5]]],
"12400":["Splendid as Sky and Sea",7,146,5,1,1,1,[["avi",30,10],["rld",10,5]]],
"12420":["Shichi-Go-San Exorcism Bells",6,208,5,1,1,1,[["fp",25,10],["hit",6,5]]],
"12440":["Lance of the Golden Age",10,613,5,1,1,1,[["hp",170,30],["hit",9,5]]],
"12460":["Handwritten Note",10,612,5,1,1,1,[["fp",20,10],["hit",9,5]]],
"12480":["Land's End Helm",10,610,5,1,1,1,[["fp",20,10],["eva",10,5]]],
"12500":["Ghost Ship's Scythe",10,611,5,1,1,1,[["hp",150,20],["hit",10,5]]],
"12520":["Portable \"Little Guys\"",10,614,5,1,1,1,[["hp",150,20],["rld",10,5]]],
"12540":["Bright Moon After the Rain",4,200,5,1,1,1,[["eva",15,5],["fp",35,10]]],
"12560":["The Lucky Winner",1,9,5,1,1,1,[["trp",25,10],["rld",15,10]]],
"12580":["Twin Blades - Two-Sided Winding Flash",2,10101,5,1,0,1,[["fp",30,0],["trp",30,0]]],
"12600":["Sword Draw - Phoenix's Flashing Flight",4,10102,5,1,0,1,[["fp",32,0],["rld",18,0]]],
"12620":["Six Swords - Homura the Pioneer",8,10103,5,1,0,1,[["trp",35,0],["hit",15,0]]],
"12640":["Folding Fan - Frosty Sleeves Snow Dance",7,10104,5,1,0,1,[["avi",40,0],["hit",15,0]]],
"12660":["Feather Fan - Purple Ice Linked Blossoms",6,10105,5,1,0,1,[["fp",30,0],["rld",20,0]]],
"12680":["Shuriken - Full Moon Hidden in Shade",7,10106,5,1,0,1,[["avi",35,0],["aa",15,0]]],
"12700":["Tachis - Hankane",4,10107,5,1,0,1,[["fp",30,0],["hit",15,0]]],
"12720":["Fabulous Fioretto",4,413,5,1,1,1,[["fp",32,10],["hit",15,5]]],
"12740":["Explorer's Eye",7,378,5,1,1,1,[["avi",30,10],["rld",15,5]]],
"12760":["Halo of Fortune",1,92,5,1,1,1,[["fp",26,10],["hp",200,20]]],
"12780":["The One and Only Style",1,233,5,1,1,1,[["trp",22,10],["rld",13,5]]],
"12800":["Teachings of the Seven Bridges",2,238,5,1,1,1,[["fp",30,10],["eva",10,5]]],
"12820":["Knight Commander's Medal",6,134,5,1,1,1,[["fp",25,10],["hit",10,5]]],
"12840":["Li'l Smile",1,346,5,1,1,1,[["fp",25,10],["hit",10,5]]],
"12860":["Da Bao",2,258,5,1,1,1,[["hit",12,10],["fp",30,5]]],
"12880":["Baobao",2,259,5,1,1,1,[["hit",12,10],["fp",30,5]]],
"12900":["A Praiseworthy Weapon",8,338,5,1,1,1,[["trp",25,10],["hit",10,5]]],
"12920":["Grinding Day and Night",2,308,5,1,1,1,[["trp",20,10],["eva",15,5]]],
"12940":["Don't Throw Me Away",2,107,5,1,1,1,[["fp",22,10],["hit",17,5]]],
"12960":["Flowering Courage",1,351,5,1,1,1,[["fp",15,10],["trp",30,10]]],
"12980":["To Become Statuesque?",1,301,5,1,1,1,[["fp",20,10],["hit",10,5]]],
"13000":["The White Cavalier's Reins",2,436,5,1,1,1,[["fp",28,10],["eva",15,5]]],
"13020":["Shining Comet",1,88,5,1,1,1,[["trp",25,10],["hp",150,20]]],
"13040":["Wearable Uniqueness",6,63,5,1,1,1,[["fp",25,10],["hit",15,5]]],
"13060":["Daredevil's Caution",6,248,5,1,1,1,[["fp",20,10],["rld",15,5]]],
"13080":["Poisonous Elegance",1,394,5,1,1,1,[["trp",22,10],["hp",200,20]]],
"13100":["You Don't Fear What You Don't Hear",1,17,5,1,1,1,[["trp",20,10],["hit",10,5]]],
"13120":["Muramasa and Masamune",6,20004,5,1,1,1,[["fp",30,10],["hit",10,5]]],
"13140":["Star Blaster",2,36,5,1,1,1,[["fp",25,10],["eva",17,3]]],
"13160":["Speed S",2,328,5,1,1,1,[["fp",20,10],["hit",20,5]]],
"13180":["Sylvan Dawnbreeze",7,356,5,1,1,1,[["avi",25,10],["rld",15,10]]],
"13200":["Guardian Fishy",2,241,5,1,1,1,[["trp",35,10],["aa",20,10]]],
"13220":["Streamer's Secret Weapon",7,70,5,1,1,1,[["avi",30,10],["rld",15,10]]],
"13240":["Special Mix (Do Not Drink)",8,467,5,1,1,1,[["trp",25,10],["hit",15,5]]],
"13260":["Confections Making Set",6,352,5,1,1,1,[["fp",20,10],["rld",15,5]]],
"13280":["The Ice Sprite's Kindness",1,433,5,1,1,1,[["fp",20,10],["hp",180,20]]],
"13300":["T3 Sakura Tech Pack (Display Sample)",1,168,5,1,1,1,[["trp",22,10],["hit",13,5]]],
"13320":["Proof of Inheritance",4,126,5,1,1,1,[["fp",25,10],["hit",20,5]]],
"13340":["Blade of the Holy Mountain",4,20003,5,1,1,1,[["trp",25,10],["eva",15,5]]],
"13360":["Victory Bell",6,64,5,1,1,1,[["fp",25,10],["hit",15,5]]],
"13380":["My Friends A and Y",1,87,5,1,1,1,[["trp",20,10],["hit",10,5]]],
"13400":["Neptune's Trident",2,20001,5,1,1,1,[["fp",25,10],["eva",15,5]]],
"13420":["Watch Your Head!",1,163,5,1,1,1,[["trp",22,10],["rld",20,5]]],
"13440":["Upgrade Tool Pro Max",2,179,5,1,1,1,[["fp",20,10],["trp",25,5]]],
"13460":["Purse of Everyday Items",4,20005,5,1,1,1,[["fp",25,10],["eva",10,5]]],
"13480":["Holy Lance of Judgment",4,20006,5,1,1,1,[["fp",25,10],["hit",10,5]]],
"13500":["One More Ball!",7,71,5,1,1,1,[["avi",30,10],["hit",10,5]]],
"13520":["Resplendent Flower Hairpin",7,220,5,1,1,1,[["avi",30,10],["rld",15,5]]],
"13560":["Inhuman Heart",10,665,5,1,1,1,[["fp",25,10],["eva",10,5]]],
"13580":["Crown of Flowing Flames",10,666,5,1,1,1,[["hp",150,20],["hit",10,5]]],
"13600":["Treasure Ship's Lantern",10,664,5,1,1,1,[["fp",25,10],["hit",10,5]]],
"13620":["Brilliant Trinket",10,668,5,1,1,1,[["fp",20,10],["hit",10,5]]],
"13640":["Special Spirits",10,667,5,1,1,1,[["fp",20,10],["eva",10,5]]],
"13660":["Omnitool",4,10111,5,1,0,1,[["fp",35,0],["hit",15,0]]],
"13680":["Animal Attack",1,10112,5,1,0,1,[["trp",32,0],["hit",18,0]]],
"13700":["Burst Flower",2,10113,5,1,0,1,[["fp",32,0],["rld",20,0]]],
"13720":["Golden Slash",6,10114,5,1,0,1,[["fp",30,0],["hit",15,0]]],
"13740":["Emergency Fire Extinguisher",6,10115,5,1,0,1,[["fp",30,0],["hit",15,0]]],
"13760":["Banner of Order",7,10116,5,1,0,1,[["avi",35,0],["hit",17,0]]],
"13780":["Ambrosial Violet Whispers",2,493,5,1,1,1,[["fp",25,10],["eva",10,5]]],
"13800":["Plum-Red Silksteps",2,494,5,1,1,1,[["fp",25,10],["eva",10,5]]],
"13820":["Super Bubblegum Pro Max",2,38,5,1,1,1,[["fp",25,10],["hp",200,20]]],
"13840":["Ryuuki Full Moon",4,201,5,1,1,1,[["eva",15,5],["fp",35,10]]],
"13860":["This Box is Really Heavy",6,354,5,1,1,1,[["fp",25,10],["hit",10,5]]],
"13880":["Order of the White Rose",4,125,5,1,1,1,[["fp",25,10],["rld",15,5]]],
"14000":["Biggest Girl's Bonnie Bells",1,151,5,1,1,1,[["trp",25,10],["rld",10,5]]],
"14020":["Public-Private Schedule",2,240,5,1,1,1,[["fp",30,10],["rld",15,5]]],
"14040":["Rime Sword of the Great One",6,441,5,1,1,1,[["fp",25,10],["hit",10,5]]],
"14060":["Cherished Cleaning Equipment",2,111,5,1,1,1,[["fp",25,10],["rld",15,5]]],
"14080":["\"Great Shark\"",8,399,5,1,1,1,[["trp",25,10],["hit",15,5]]],
"14100":["The Ace's Card",4,50,5,1,1,1,[["fp",25,10],["rld",15,5]]],
"14120":["Yesterday Or the Night Before That",6,437,5,1,1,1,[["fp",20,10],["rld",20,5]]],
"14140":["Lucky Lou",2,305,5,1,1,1,[["hit",15,10],["eva",10,5]]],
"14160":["Old Lady's Royal Sword",6,131,5,1,1,1,[["fp",25,10],["hit",15,5]]],
"14180":["Hard and Soft",1,96,5,1,1,1,[["trp",25,10],["eva",10,5]]],
"14200":["Hermit Dragon of Iwashimizu's Shingon Blade",4,203,5,1,1,1,[["eva",15,5],["fp",35,10]]],
"14220":["The Punctualist's Ceremonial Needle",7,482,5,1,1,1,[["avi",30,10],["rld",15,5]]],
"14240":["Rock Cannon",6,10121,5,1,0,1,[["fp",35,0],["hit",20,0]]],
"14260":["Dead Scythe",7,10122,5,1,0,1,[["avi",40,0],["hit",15,0]]],
"14280":["Call of a Thousand Cranes",7,228,5,1,1,1,[["avi",30,10],["rld",15,5]]],
"14300":["Królik and Canteen",1,431,5,1,1,1,[["fp",25,10],["hit",10,5]]],
"14320":["Ephemeral Record",7,10131,5,1,0,1,[["avi",40,0],["hit",20,0]]],
"14340":["Secret Triaina",2,10132,5,1,0,1,[["fp",35,0],["rld",20,0]]],
"14360":["Huntress",6,10133,5,1,0,1,[["fp",35,0],["rld",15,0]]],
"14380":["Hellion Mantis",1,10134,5,1,0,1,[["trp",35,0],["hit",15,0]]],
"14400":["Anchor of Fortune",6,401,5,1,1,1,[["fp",25,10],["hit",15,5]]],
"14420":["Pursuer's Proof",2,501,5,1,1,1,[["fp",25,10],["hit",20,5]]],
"14440":["Tunken der Liebe",4,242,5,1,1,1,[["fp",25,10],["rld",15,5]]],
"14460":["Noble, Lucky, and Invincible",1,166,5,1,1,1,[["trp",30,10],["hp",180,20]]],
"14480":["The Miracle That Symbolizes Freedom",7,76,5,1,1,1,[["avi",30,10],["rld",15,5]]],
"14500":["The Stage is Mine",1,345,5,1,1,1,[["fp",30,10],["trp",20,5]]],
"14520":["Squire's Rapier",1,348,5,1,1,1,[["fp",30,10],["trp",15,10]]],
"14540":["Monarch's Pledge",6,20002,5,1,1,1,[["fp",25,10],["hit",15,5]]],
"14560":["Protector of Order",4,196,5,1,1,1,[["hp",200,20],["eva",10,5]]],
"14580":["Hestia's String",3,10141,5,1,0,1,[["hp",280,0],["eva",15,0]]],
"14600":["Alf's Justitia",2,10142,5,1,0,1,[["fp",35,0],["eva",15,0]]],
"14620":["Evening Rose",10,709,5,1,1,1,[["fp",25,10],["hit",10,5]]],
"14640":["Spear of Order and Judgment",10,710,5,1,1,1,[["fp",15,5],["hp",180,20]]],
"14660":["Heart of Pearl",10,711,5,1,1,1,[["fp",25,10],["hit",10,5]]],
"14680":["Seeker's Saber",10,712,5,1,1,1,[["fp",20,10],["hp",180,20]]],
"14700":["Adventure's Staff",10,713,5,1,1,1,[["hp",150,20],["rld",10,5]]],
"14720":["Alarmtauchen!",8,341,5,1,1,1,[["trp",25,10],["hit",15,5]]],
"14740":["Going for the Bullseye",7,377,5,1,1,1,[["avi",30,10],["rld",10,5]]],
"14760":["Sandalphon",4,10151,5,1,0,1,[["fp",30,0],["eva",10,0]]],
"14780":["Camael",6,10153,5,1,0,1,[["fp",30,0],["rld",15,0]]],
"14800":["Metatron",7,10152,5,1,0,1,[["avi",35,0],["eva",20,0]]],
"14820":["Zafkiel",2,10155,5,1,0,1,[["fp",35,0],["hit",15,0]]],
"14840":["Zadkiel",7,10154,5,1,0,1,[["avi",40,0],["rld",15,0]]],
"14860":["Raphael",2,10156,5,1,0,1,[["fp",35,0],["hit",15,0]]],
"14880":["A Lady's Hallmark (Perhaps)",7,147,5,1,1,1,[["avi",25,10],["rld",15,10]]],
"14900":["Auspicious Dragonfly",2,322,5,1,1,1,[["trp",25,10],["hit",15,5]]],
"14920":["Eisen",4,483,5,1,1,1,[["fp",25,10],["eva",10,5]]],
"14940":["Eyes Out for Danger",4,46,5,1,1,1,[["fp",20,10],["hit",10,5]]],
"14960":["Laureled Timepiece",6,412,5,1,1,1,[["fp",30,5],["hit",10,5]]],
"14980":["Claw and Ribbon",2,525,5,1,1,1,[["fp",30,5],["trp",30,5]]],
"15000":["Sworn Knight's Sword",6,127,5,1,1,1,[["fp",30,5],["hit",15,5]]],
"15020":["Georgia Beam!",6,20008,5,1,1,1,[["fp",30,5],["hit",15,5]]],
"15040":["Shirayuki's Snowbunny",1,152,5,1,1,1,[["trp",25,10],["eva",10,5]]],
"15060":["The Steps to Becoming a Lady",2,463,5,1,1,1,[["fp",30,5],["rld",30,5]]],
"15080":["Staff of Machinery & Logic",6,20012,5,1,1,1,[["fp",25,10],["rld",15,5]]],
"15100":["Undying Demon",1,160,5,1,1,1,[["trp",25,10],["rld",10,5]]],
"15120":["Twins of a Rigging",1,264,5,1,1,1,[["fp",30,5],["hit",10,5]]],
"15140":["Snowball Trio",1,491,5,1,1,1,[["fp",25,5],["hit",10,5]]],
"15160":["Nanotech Repulsor",2,445,5,1,1,1,[["fp",25,10],["rld",15,5]]],
"15180":["Totally Helpless Bunny Pouch",1,325,5,1,1,1,[["fp",25,10],["trp",25,10]]],
"15200":["Stollen",7,10990,5,1,0,1,[["avi",35,0],["hit",22,0]]],
"15220":["Shishamo Tempura",6,10991,5,1,0,1,[["fp",35,0],["hit",12,0]]],
"15240":["Chili Crab",4,10992,5,1,0,1,[["fp",35,0],["hit",15,0]]],
"15260":["Cup Ramen",1,10993,5,1,0,1,[["trp",40,0],["fp",18,0]]],
"15280":["Hamburger",8,10994,5,1,0,1,[["trp",35,0],["hit",20,0]]],
"15300":["Matcha Ice Cream",2,10995,5,1,0,1,[["fp",35,0],["aa",20,0]]],
"1010100":["Dual Swords",1,0,3,1,1,1,[["fp",12,5],["eva",7,3]]],
"1010120":["Dual Swords",1,0,4,1,1,1,[["fp",20,5],["eva",12,3]]],
"1010200":["Hammer",1,0,3,1,1,1,[["trp",18,5],["hit",4,3]]],
"1010220":["Hammer",1,0,4,1,1,1,[["trp",30,5],["hit",7,3]]],
"1020100":["Sword",2,0,3,1,1,1,[["hit",12,5],["rld",5,3]]],
"1020120":["Sword",2,0,4,1,1,1,[["hit",20,5],["rld",9,3]]],
"1030100":["Crossbow",3,0,3,1,1,1,[["fp",9,5],["aa",12,3]]],
"1030120":["Crossbow",3,0,4,1,1,1,[["fp",15,5],["aa",21,3]]],
"1040100":["Greatsword",4,0,3,1,1,1,[["fp",12,5],["trp",9,3]]],
"1040120":["Greatsword",4,0,4,1,1,1,[["fp",20,5],["trp",15,3]]],
"1050100":["Lance",5,0,3,1,1,1,[["hit",11,5],["aa",10,3]]],
"1050120":["Lance",5,0,4,1,1,1,[["hit",19,5],["aa",18,3]]],
"1060100":["Officer's Sword",6,0,3,1,1,1,[["hit",9,5],["eva",10,3]]],
"1060120":["Officer's Sword",6,0,4,1,1,1,[["hit",15,5],["eva",17,3]]],
"1060200":["Bowgun",6,0,3,1,1,1,[["fp",12,5],["aa",10,3]]],
"1060220":["Bowgun",6,0,4,1,1,1,[["fp",20,5],["aa",17,3]]],
"1070100":["Hunting Bow",7,0,3,1,1,1,[["avi",15,5],["aa",10,3]]],
"1070120":["Hunting Bow",7,0,4,1,1,1,[["avi",25,5],["aa",17,3]]],
"1070200":["Scepter",7,0,3,1,1,1,[["avi",15,5],["eva",10,3]]],
"1070220":["Scepter",7,0,4,1,1,1,[["avi",25,5],["eva",17,3]]],
"1080100":["Dagger",8,0,3,1,1,1,[["hit",4,5],["eva",9,3]]],
"1080120":["Dagger",8,0,4,1,1,1,[["hit",10,5],["eva",15,3]]],
"1080200":["Kunai",8,0,3,1,1,1,[["trp",21,5],["hit",3,3]]],
"1080220":["Kunai",8,0,4,1,1,1,[["trp",35,5],["hit",5,3]]]
};
export const AUGMENT_RECORDS=Object.keys(AUGMENTS).length;
/**
 * Official 2026-10-22 announcement for five newly released Tempesta modules,
 * newer than the May source snapshot. Names are source-confirmed but item IDs,
 * skill modifiers, costs and icons are NOT present in our verified database.
 * These are labelled announcement-only, not parsed as normal augment gear.
 * https://azurlane.yo-star.com/news/2026/10/21/maintenance-notice-10-22-12-a-m-utc-7-2/
 */
export const OFFICIAL_AUGMENT_ANNOUNCEMENT='https://azurlane.yo-star.com/news/2026/10/21/maintenance-notice-10-22-12-a-m-utc-7-2/';
// Key announcements by the owner's verified GroupID. These keys are also used by saved loadouts.
const announcementsByShip=new Map();
for(const notice of [
  {date:'2026-10-21',url:OFFICIAL_AUGMENT_ANNOUNCEMENT,items:[
    ['960017','Merkuriy','Greatstaff of the Lodestar'],
    ['960018','Járnbarðinn','Silent Scythe'],
    ['960019','Selimiye','Fate’s Choice'],
    ['960020','Ormrinn Langi','Abyssal Summons'],
    ['960021','Riyala Bey','Mizrak of Trials']
  ]},
  {date:'2026-12-02',url:'https://azurlane.yo-star.com/news/2026/12/02/maintenance-notice-12-3-12-a-m-utc-7/',items:[
    ['10324','Bremerton','Counselor’s Shades'],
    ['30507','Kaga(BB)','Aratama Fox Mask'],
    ['20301','London','Operator’s Spectacles'],
    ['30401','Kongou','No Elegance Without Tea'],
    ['40807','U-522','Open Ocean Hunter']
  ]}
]){
  for(const [shipGroupId,shipName,name] of notice.items){
    announcementsByShip.set(shipGroupId,{shipGroupId,shipName,name,sourceUrl:notice.url,sourceDate:notice.date});
  }
}
export function announcedAugmentForShip(sourceId) {
  const id=String(sourceId??'');
  const announcement=announcementsByShip.get(id);
  if(!announcement)return null;
  if(FORGE_AUGMENTS[id])return forgeAugment(announcement);
  return {
    id:'aug-announced-'+id,sourceId:id,kind:'augment',
    source:'official-announcement',...announcement,
    typeCode:null,limitGroup:null,rarityCode:null,rarity:'Not verified',
    obtainable:null,craftable:null,serverEN:true,stats:[],
    category:'Augment',
    matchLevel:'announced-specific'
  };
}
export function augmentRecord(sourceId){
  const id=String(sourceId??'').replace(/^aug-/,'');
  if(/^announced-\d{4,8}$/.test(id))return announcedAugmentForShip(id.slice('announced-'.length));
  const owner=Object.keys(FORGE_AUGMENTS).find(ship=>String(FORGE_AUGMENTS[ship].id)===id);
  if(owner)return announcedAugmentForShip(owner);
  if(liveAugment(id))return structuredClone(liveAugment(id));
  if(!/^\d{4,8}$/.test(id)||!Object.hasOwn(AUGMENTS,id))return null;
  const [name,type,group,rarity,obtainable,craftable,serverEN,stats]=AUGMENTS[id];
  return {
    id:'aug-'+id,sourceId:id,kind:'augment',source:'source-augment',
    shipGroupId:group>0?groupByCollection.get(group)??null:null,
    name,typeCode:type,limitGroup:group,rarityCode:rarity,
    rarity:({3:'Rare',4:'Elite',5:'Super Rare'})[rarity]||'Unverified',
    obtainable:!!obtainable,craftable:!!craftable,serverEN:!!serverEN,
    stats:stats.map(([key,max,random])=>({key,max,random})),
    category:'Augment',sourceUrl:AUGMENT_SOURCE
  };
}
export function candidateAugmentsForShip({shipId=null,hullId=null}={}){
  if(!Number.isSafeInteger(hullId))return [];
  const candidates=liveAugments().filter(a=>a.limitGroup===shipId&&AUGMENT_HULLS[a.typeCode]?.includes(hullId)).map(a=>structuredClone(a));
  for(const [owner,record] of Object.entries(FORGE_AUGMENTS)){
    if(record.collection===shipId&&record.hulls.includes(hullId))candidates.push(announcedAugmentForShip(owner));
  }
  for(const id of Object.keys(AUGMENTS)){
    const [name,type,group,rarity,obtainable,craftable,serverEN]=AUGMENTS[id];
    if(!obtainable||!serverEN)continue;
    if(group>0){if(shipId===null||group!==shipId)continue;}
    else if(!AUGMENT_HULLS[type]?.includes(hullId))continue;
    const item=augmentRecord(id);
    item.matchLevel=group>0?'ship-specific':'class';
    candidates.push(item);
  }
  return candidates.sort((a,b)=>
    (b.matchLevel==='ship-specific')-(a.matchLevel==='ship-specific')||
    b.rarityCode-a.rarityCode||a.name.localeCompare(b.name)||Number(a.sourceId)-Number(b.sourceId)
  );
}
export function augmentHullIds(typeCode){
  return AUGMENT_HULLS[typeCode]?.slice()||[];
}

/** Announcements stay separate from numeric game records until their item IDs are verified. */
export function allAugmentRecords(){
  return [
    ...liveAugments().map(a=>structuredClone(a)),
    ...Object.keys(AUGMENTS).map(augmentRecord),
    ...Array.from(announcementsByShip.keys(),announcedAugmentForShip)
  ];
}
