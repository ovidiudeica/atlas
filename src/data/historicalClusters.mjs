// HIST-UI.2.1 — editorial navigation only, derived from HIST-UI.2.0 review.
export const CLUSTERS = Object.freeze([
 {id:'romania',ro:'România',en:'Romania'},
 {id:'moldavia',ro:'Țara Moldovei',en:'Moldavia'},
 {id:'wallachia',ro:'Țara Românească',en:'Wallachia'},
 {id:'transylvania',ro:'Formațiunile politico-administrative ale Transilvaniei',en:'Transylvanian political formations'},
 {id:'hungary',ro:'Regatul Ungariei',en:'Kingdom of Hungary'},
 {id:'habsburg',ro:'Sistemele politico-administrative habsburgice',en:'Habsburg political systems'},
 {id:'russian_empire',ro:'Imperiul Rus',en:'Russian Empire'},
 {id:'soviet',ro:'Uniunea Sovietică',en:'Soviet Union'},
 {id:'czechoslovakia',ro:'Cehoslovacia',en:'Czechoslovakia'},
 {id:'review',ro:'Cercetare și apartenență nerezolvată',en:'Research and unresolved affiliation'}
].map(Object.freeze));

const OHM_HINTS = {
  "Banatul Timișoarei": [
    "habsburg"
  ],
  "Bucovina": [
    "habsburg"
  ],
  "Districtul Bucovina": [
    "habsburg"
  ],
  "Frontiera Militară a Banatului": [
    "habsburg"
  ],
  "Gubernia Basarabia": [
    "russian_empire"
  ],
  "Principatele Unite": [
    "romania"
  ],
  "Principatul Moldovei": [
    "moldavia"
  ],
  "Regatul României": [
    "romania"
  ],
  "Regiunea Akkerman": [
    "soviet"
  ],
  "Regiunea Cernăuți": [
    "soviet"
  ],
  "Regiunea Ismail": [
    "soviet"
  ],
  "Regiunea Transcarpatia": [
    "soviet"
  ],
  "RSS Moldovenească": [
    "soviet"
  ],
  "Transcarpatia": [
    "czechoslovakia"
  ],
  "Transilvania": [
    "habsburg",
    "transylvania"
  ],
  "Voivodina Sârbească și Banatul Timișan": [
    "habsburg"
  ],
  "Țara Chioarului": [
    "transylvania"
  ],
  "Țara Românească": [
    "wallachia"
  ],
  "Județe istorice/Județul Arad": [
    "romania"
  ],
  "Județe istorice/Județul Bacău": [
    "romania"
  ],
  "Județe istorice/Județul Botoșani": [
    "romania"
  ],
  "Județe istorice/Județul Covurlui": [
    "romania"
  ],
  "Județe istorice/Județul Dorohoi": [
    "romania"
  ],
  "Județe istorice/Județul Fălciu": [
    "romania"
  ],
  "Județe istorice/Județul Iași": [
    "romania"
  ],
  "Județe istorice/Județul Jugastru": [
    "romania"
  ],
  "Județe istorice/Județul Maramureș": [
    "romania"
  ],
  "Județe istorice/Județul Moghilău": [
    "romania"
  ],
  "Județe istorice/Județul Neamț": [
    "romania"
  ],
  "Județe istorice/Județul Putna": [
    "romania"
  ],
  "Județe istorice/Județul Roman": [
    "romania"
  ],
  "Județe istorice/Județul Suceava": [
    "romania"
  ],
  "Județe istorice/Județul Tecuci": [
    "romania"
  ],
  "Județe istorice/Județul Timiș-Torontal": [
    "romania"
  ],
  "Județe istorice/Județul Tulcin": [
    "romania"
  ],
  "Județe istorice/Județul Tutova": [
    "romania"
  ],
  "Județe istorice/Județul Vaslui": [
    "romania"
  ],
  "Comitate istorice/Comitatul Alba de Jos": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Arad": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Bereg-Ugocsa": [],
  "Comitate istorice/Comitatul Bereg": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Bihor": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Bistrița-Năsăud": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Brașov": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Békés-Csanád": [],
  "Comitate istorice/Comitatul Békés": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Caraș-Severin": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Caraș": [],
  "Comitate istorice/Comitatul Cenad": [],
  "Comitate istorice/Comitatul Ciuc": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Cluj": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Csanád-Arad-Torontál": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Csongrád": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Făgăraș": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Hunedoara": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Kraszna": [
    "transylvania"
  ],
  "Comitate istorice/Comitatul Közép-Szolnok": [
    "transylvania"
  ],
  "Comitate istorice/Comitatul Maramureș": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Mureș-Turda": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Odorhei": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Severin": [],
  "Comitate istorice/Comitatul Sibiu": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Solnoc-Dăbâca": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Szabolcs": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Sălaj": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Sătmar": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Timiș": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Torontal": [],
  "Comitate istorice/Comitatul Trei Scaune": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Turda-Arieș": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Târnava-Mare": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Târnava-Mică": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Ugocea": [
    "hungary"
  ],
  "Comitate istorice/Comitatul Ung": [],
  "Comitate istorice/Comitatul Zaránd": [],
  "Comitate istorice/Comitatul Zemplén": [
    "hungary"
  ],
  "doc:habsburg-monarchy": [
    "habsburg"
  ],
  "doc:austrian-empire": [
    "habsburg"
  ],
  "doc:galicia-lodomeria": [
    "habsburg"
  ],
  "doc:austrian-crownlands": [
    "habsburg"
  ],
  "doc:kingdom-hungary": [
    "hungary"
  ],
  "doc:habsburg-military-frontier": [
    "habsburg"
  ],
  "doc:transnistria-governorate": [
    "romania"
  ],
  "doc:ukrainian-ssr": [
    "soviet"
  ],
  "doc:ussr": [
    "soviet"
  ],
  "doc:czechoslovakia": [
    "czechoslovakia"
  ],
  "doc:russian-empire": [
    "russian_empire"
  ],
  "doc:kingdom-hungary-interwar": [
    "hungary"
  ]
};
const SUPPLEMENTAL_HINTS = {
  "histogis-v9:version:11361": "habsburg",
  "histogis-v9:version:11362": "habsburg",
  "histogis-v9:version:11378": "habsburg",
  "histogis-v9:version:11383": "habsburg",
  "histogis-v9:version:11415": "habsburg",
  "histogis-v9:version:11416": "habsburg",
  "histogis-v9:version:11425": "habsburg",
  "histogis-v9:version:11426": "habsburg",
  "histogis-v9:version:11494": "habsburg",
  "histogis-v9:version:11751": "habsburg",
  "histogis-v9:version:11752": "habsburg",
  "histogis-v9:version:11756": "habsburg",
  "histogis-v9:version:11838": "habsburg",
  "histogis-v9:version:11839": "habsburg",
  "histogis-v9:version:11840": "habsburg",
  "histogis-v9:version:11843": "habsburg",
  "histogis-v9:version:11844": "habsburg",
  "histogis-v9:version:12272": "habsburg",
  "histogis-v9:version:12319": "transylvania",
  "histogis-v9:version:12320": "transylvania",
  "histogis-v9:version:12321": "transylvania",
  "histogis-v9:version:12322": "transylvania",
  "histogis-v9:version:12323": "transylvania",
  "histogis-v9:version:12324": "transylvania",
  "histogis-v9:version:12325": "transylvania",
  "histogis-v9:version:12326": "transylvania",
  "histogis-v9:version:12328": "transylvania",
  "histogis-v9:version:12330": "transylvania",
  "histogis-v9:version:12382": "transylvania",
  "histogis-v9:version:12383": "transylvania",
  "histogis-v9:version:12391": "transylvania",
  "histogis-v9:version:12392": "transylvania",
  "histogis-v9:version:12395": "transylvania",
  "histogis-v9:version:12396": "transylvania",
  "histogis-v9:version:12397": "transylvania",
  "histogis-v9:version:12398": "transylvania",
  "histogis-v9:version:12399": "transylvania",
  "histogis-v9:version:12400": "transylvania",
  "histogis-v9:version:12401": "transylvania",
  "histogis-v9:version:12402": "transylvania",
  "histogis-v9:version:12403": "transylvania",
  "histogis-v9:version:12404": "transylvania",
  "histogis-v9:version:12405": "transylvania",
  "histogis-v9:version:12406": "transylvania",
  "histogis-v9:version:12407": "transylvania",
  "histogis-v9:version:12408": "transylvania",
  "histogis-v9:version:12409": "transylvania",
  "histogis-v9:version:12657": "transylvania",
  "histogis-v9:version:12658": "transylvania",
  "histogis-v9:version:12659": "transylvania",
  "histogis-v9:version:12660": "transylvania",
  "histogis-v9:version:9915": "transylvania",
  "histogis-v9:version:9936": "habsburg",
  "histogis-v9:version:9970": "habsburg"
};
const known=new Set(CLUSTERS.map(c=>c.id));
export function ohmClusterHints(group){return [...(Object.hasOwn(OHM_HINTS,group)?OHM_HINTS[group]:[])];}
export function supplementalClusterHint(id){
 const hint=Object.hasOwn(SUPPLEMENTAL_HINTS,id)?SUPPLEMENTAL_HINTS[id]:null;
 return known.has(hint)?hint:'review';
}
export function ohmRootCluster(node){
 const hints=ohmClusterHints(node.group);
 // Transylvania is an explicit named political formation; its alternate Habsburg
 // hint is review metadata, never a fabricated edge. The current qualified
 // tree determines whether it is a root at all.
 if(node.group==='Transilvania'&&hints.includes('transylvania'))return 'transylvania';
 return hints.length===1&&known.has(hints[0])?hints[0]:'review';
}
export function projectHistoricalClusters(roots,supplemental){
 const result=new Map(CLUSTERS.map(c=>[c.id,{...c,roots:[],unattached:[],supplemental:[]}]));
 for(const root of roots){
  const c=result.get(ohmRootCluster(root));
  // Only partition roots; never move/reparent an existing temporal child.
  (root.category==='counties'||root.category==='comitates'?c.unattached:c.roots).push(root);
 }
 for(const family of supplemental)for(const group of family.groups){
  const partitions=new Map();
  for(const root of group.roots){
   const id=supplementalClusterHint(root.entry.id);
   if(!partitions.has(id))partitions.set(id,[]);
   partitions.get(id).push(root);
  }
  for(const [id,roots] of partitions)result.get(id).supplemental.push({collection:family.collection,group:{...group,roots}});
 }
 return [...result.values()].filter(c=>c.roots.length||c.unattached.length||c.supplemental.length);
}
