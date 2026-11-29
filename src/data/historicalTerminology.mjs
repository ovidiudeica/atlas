// HIST-UI.5: presentation only. Names are editorial labels, not identity joins.
const pair=(ro,en)=>Object.freeze({ro,en});
export const HISTORICAL_TYPES=Object.freeze({
 kingdom:pair('Regat','Kingdom'),principality:pair('Principat','Principality'),
 grand_principality:pair('Mare principat','Grand principality'),united_principalities:pair('Principate unite','United principalities'),
 duchy:pair('Ducat','Duchy'),union_republic:pair('Republică unională','Union republic'),
 composite_monarchy:pair('Monarhie compozită','Composite monarchy'),empire:pair('Imperiu','Empire'),
 county_judet:pair('Județ','County (județ)'),county_comitat:pair('Comitat','County (comitat)'),
 county_type_review:pair('Tip de comitat/județ în revizuire','County type under review'),
 seat:pair('Scaun','Seat'),district:pair('District','District'),district_captaincy:pair('Căpitănie districtuală','District captaincy'),
 plasa:pair('Plasă','Plasă'),municipality:pair('Municipiu — propus','Municipality — proposed'),town:pair('Oraș — propus','Town — proposed'),
 statutory_city:pair('Oraș statutar','Statutory city'),oblast:pair('Regiune administrativă','Oblast'),banate:pair('Banat','Banat'),
 governorate:pair('Guvernorat','Governorate'),voivodeship:pair('Voievodat','Voivodeship'),
 military_district:pair('District militar','Military district'),military_frontier:pair('Frontieră militară','Military frontier'),
 territorial_jurisdiction_type_review:pair('Tip jurisdicțional în revizuire','Jurisdiction type under review'),
 kingdom_type_review:pair('Tip „regat” contestat','Disputed kingdom type'),
 crownland:pair('Țară a Coroanei','Crown land'),imperial_half:pair('Parte a monarhiei dualiste','Half of the Dual Monarchy'),
 military_system:pair('Sistem militar','Military system'),occupation_administration:pair('Administrație de ocupație','Occupation administration'),
 union_state:pair('Stat unional','Union state'),republic:pair('Republică','Republic'),
 kreis:pair('Circumscripție (Kreis)','Circle (Kreis)'),political_district:pair('District politic','Political district'),
 urban_unit:pair('Unitate urbană','Urban unit'),review:pair('Tip instituțional în revizuire','Institutional type under review')
});
const contexts=Object.freeze({
 romania:pair('România','Romania'),moldavia:pair('Țara Moldovei','Moldavia'),wallachia:pair('Țara Românească','Wallachia'),
 transylvania:pair('Transilvania — formațiuni politice','Transylvania — political formations'),
 hungary:pair('Regatul Ungariei','Kingdom of Hungary'),habsburg:pair('Sisteme habsburgice','Habsburg systems'),
 russian_empire:pair('Imperiul Rus','Russian Empire'),soviet:pair('Uniunea Sovietică','Soviet Union'),czechoslovakia:pair('Cehoslovacia','Czechoslovakia'),
 special_jurisdictions:pair('Jurisdicții militare și de ocupație','Military and occupation jurisdictions'),
 review:pair('Încadrare în revizuire','Classification under review')
});
const groups=Object.freeze({
 'Banatul Timișoarei':pair('Banatul Timișoarei','Banat of Temeswar'),
 'Bucovina':pair('Bucovina','Bukovina'),'Districtul Bucovina':pair('Districtul Bucovinei','Bukovina District'),
 'Frontiera Militară a Banatului':pair('Frontiera militară a Banatului','Banat Military Frontier'),
 'Gubernia Basarabia':pair('Gubernia Basarabia','Bessarabia Governorate'),
 'Principatele Unite':pair('Principatele Unite','United Romanian Principalities'),
 'Principatul Moldovei':pair('Principatul Moldovei','Principality of Moldavia'),
 'Regatul României':pair('Regatul României','Kingdom of Romania'),
 'Regiunea Akkerman':pair('Regiunea Akkerman','Akkerman Oblast'),
 'Regiunea Cernăuți':pair('Regiunea Cernăuți','Chernivtsi Oblast'),
 'Regiunea Ismail':pair('Regiunea Ismail','Izmail Oblast'),
 'Regiunea Transcarpatia':pair('Regiunea Transcarpatia','Zakarpattia Oblast'),
 'RSS Moldovenească':pair('RSS Moldovenească','Moldavian SSR'),
 'Transcarpatia':pair('Transcarpatia','Subcarpathian Rus\''),
 'Transilvania':pair('Transilvania','Transylvania'),
 'Voivodina Sârbească și Banatul Timișan':pair('Voivodina Sârbească și Banatul Timișan','Voivodeship of Serbia and Banat of Temes'),
 'Țara Chioarului':pair('Țara Chioarului','Kővár District'),'Țara Românească':pair('Țara Românească','Principality of Wallachia')
});
// Source-group display names for the 56 historical county/comitat groups.
const countyNames=Object.freeze({"Județe istorice/Județul Arad":{"ro":"Județul Arad","en":"Arad County"},"Județe istorice/Județul Bacău":{"ro":"Județul Bacău","en":"Bacău County"},"Județe istorice/Județul Botoșani":{"ro":"Județul Botoșani","en":"Botoșani County"},"Județe istorice/Județul Covurlui":{"ro":"Județul Covurlui","en":"Covurlui County"},"Județe istorice/Județul Dorohoi":{"ro":"Județul Dorohoi","en":"Dorohoi County"},"Județe istorice/Județul Fălciu":{"ro":"Județul Fălciu","en":"Fălciu County"},"Județe istorice/Județul Iași":{"ro":"Județul Iași","en":"Iași County"},"Județe istorice/Județul Jugastru":{"ro":"Județul Jugastru","en":"Jugastru County"},"Județe istorice/Județul Maramureș":{"ro":"Județul Maramureș","en":"Maramureș County"},"Județe istorice/Județul Moghilău":{"ro":"Județul Moghilău","en":"Moghilău County"},"Județe istorice/Județul Neamț":{"ro":"Județul Neamț","en":"Neamț County"},"Județe istorice/Județul Putna":{"ro":"Județul Putna","en":"Putna County"},"Județe istorice/Județul Roman":{"ro":"Județul Roman","en":"Roman County"},"Județe istorice/Județul Suceava":{"ro":"Județul Suceava","en":"Suceava County"},"Județe istorice/Județul Tecuci":{"ro":"Județul Tecuci","en":"Tecuci County"},"Județe istorice/Județul Timiș-Torontal":{"ro":"Județul Timiș-Torontal","en":"Timiș-Torontal County"},"Județe istorice/Județul Tulcin":{"ro":"Județul Tulcin","en":"Tulcin County"},"Județe istorice/Județul Tutova":{"ro":"Județul Tutova","en":"Tutova County"},"Județe istorice/Județul Vaslui":{"ro":"Județul Vaslui","en":"Vaslui County"},"Comitate istorice/Comitatul Alba de Jos":{"ro":"Comitatul Alba de Jos","en":"Alsó-Fehér County"},"Comitate istorice/Comitatul Arad":{"ro":"Comitatul Arad","en":"Arad County"},"Comitate istorice/Comitatul Bereg-Ugocsa":{"ro":"Comitatul Bereg-Ugocsa","en":"Bereg-Ugocsa County"},"Comitate istorice/Comitatul Bereg":{"ro":"Comitatul Bereg","en":"Bereg County"},"Comitate istorice/Comitatul Bihor":{"ro":"Comitatul Bihor","en":"Bihar County"},"Comitate istorice/Comitatul Bistrița-Năsăud":{"ro":"Comitatul Bistrița-Năsăud","en":"Beszterce-Naszód County"},"Comitate istorice/Comitatul Brașov":{"ro":"Comitatul Brașov","en":"Brassó County"},"Comitate istorice/Comitatul Békés-Csanád":{"ro":"Comitatul Békés-Csanád","en":"Békés-Csanád County"},"Comitate istorice/Comitatul Békés":{"ro":"Comitatul Békés","en":"Békés County"},"Comitate istorice/Comitatul Caraș-Severin":{"ro":"Comitatul Caraș-Severin","en":"Krassó-Szörény County"},"Comitate istorice/Comitatul Caraș":{"ro":"Comitatul Caraș","en":"Krassó County"},"Comitate istorice/Comitatul Cenad":{"ro":"Comitatul Cenad","en":"Csanád County"},"Comitate istorice/Comitatul Ciuc":{"ro":"Comitatul Ciuc","en":"Csík County"},"Comitate istorice/Comitatul Cluj":{"ro":"Comitatul Cluj","en":"Kolozs County"},"Comitate istorice/Comitatul Csanád-Arad-Torontál":{"ro":"Comitatul Csanád-Arad-Torontál","en":"Csanád-Arad-Torontál County"},"Comitate istorice/Comitatul Csongrád":{"ro":"Comitatul Csongrád","en":"Csongrád County"},"Comitate istorice/Comitatul Făgăraș":{"ro":"Comitatul Făgăraș","en":"Fogaras County"},"Comitate istorice/Comitatul Hunedoara":{"ro":"Comitatul Hunedoara","en":"Hunyad County"},"Comitate istorice/Comitatul Kraszna":{"ro":"Comitatul Kraszna","en":"Kraszna County"},"Comitate istorice/Comitatul Közép-Szolnok":{"ro":"Comitatul Közép-Szolnok","en":"Közép-Szolnok County"},"Comitate istorice/Comitatul Maramureș":{"ro":"Comitatul Maramureș","en":"Máramaros County"},"Comitate istorice/Comitatul Mureș-Turda":{"ro":"Comitatul Mureș-Turda","en":"Maros-Torda County"},"Comitate istorice/Comitatul Odorhei":{"ro":"Comitatul Odorhei","en":"Udvarhely County"},"Comitate istorice/Comitatul Severin":{"ro":"Comitatul Severin","en":"Szörény County"},"Comitate istorice/Comitatul Sibiu":{"ro":"Comitatul Sibiu","en":"Szeben County"},"Comitate istorice/Comitatul Solnoc-Dăbâca":{"ro":"Comitatul Solnoc-Dăbâca","en":"Szolnok-Doboka County"},"Comitate istorice/Comitatul Szabolcs":{"ro":"Comitatul Szabolcs","en":"Szabolcs County"},"Comitate istorice/Comitatul Sălaj":{"ro":"Comitatul Sălaj","en":"Szilágy County"},"Comitate istorice/Comitatul Sătmar":{"ro":"Comitatul Sătmar","en":"Szatmár County"},"Comitate istorice/Comitatul Timiș":{"ro":"Comitatul Timiș","en":"Temes County"},"Comitate istorice/Comitatul Torontal":{"ro":"Comitatul Torontal","en":"Torontál County"},"Comitate istorice/Comitatul Trei Scaune":{"ro":"Comitatul Trei Scaune","en":"Háromszék County"},"Comitate istorice/Comitatul Turda-Arieș":{"ro":"Comitatul Turda-Arieș","en":"Torda-Aranyos County"},"Comitate istorice/Comitatul Târnava-Mare":{"ro":"Comitatul Târnava-Mare","en":"Nagy-Küküllő County"},"Comitate istorice/Comitatul Târnava-Mică":{"ro":"Comitatul Târnava-Mică","en":"Kis-Küküllő County"},"Comitate istorice/Comitatul Ugocea":{"ro":"Comitatul Ugocea","en":"Ugocsa County"},"Comitate istorice/Comitatul Ung":{"ro":"Comitatul Ung","en":"Ung County"},"Comitate istorice/Comitatul Zaránd":{"ro":"Comitatul Zaránd","en":"Zaránd County"},"Comitate istorice/Comitatul Zemplén":{"ro":"Comitatul Zemplén","en":"Zemplén County"}});
const documentaryNames=Object.freeze({"doc:habsburg-monarchy":{"ro":"Monarhia Habsburgică","en":"Habsburg Monarchy"},"doc:austrian-empire":{"ro":"Imperiul Austriac","en":"Austrian Empire"},"doc:galicia-lodomeria":{"ro":"Regatul Galiției și Lodomeriei","en":"Kingdom of Galicia and Lodomeria"},"doc:austrian-crownlands":{"ro":"Țările Coroanei Austriece (Cisleithania)","en":"Austrian Crown Lands (Cisleithania)"},"doc:kingdom-hungary":{"ro":"Regatul Ungariei","en":"Kingdom of Hungary"},"doc:habsburg-military-frontier":{"ro":"Administrația Frontierei Militare Habsburgice","en":"Habsburg Military Frontier Administration"},"doc:transnistria-governorate":{"ro":"Guvernământul Transnistriei (administrație de ocupație)","en":"Transnistria Governorate (occupation administration)"},"doc:ukrainian-ssr":{"ro":"Republica Sovietică Socialistă Ucraineană","en":"Ukrainian Soviet Socialist Republic"},"doc:ussr":{"ro":"Uniunea Republicilor Sovietice Socialiste","en":"Union of Soviet Socialist Republics"},"doc:czechoslovakia":{"ro":"Republica Cehoslovacă","en":"Czechoslovak Republic"},"doc:russian-empire":{"ro":"Imperiul Rus","en":"Russian Empire"},"doc:kingdom-hungary-interwar":{"ro":"Regatul Ungariei (perioada interbelică)","en":"Kingdom of Hungary (interwar period)"}});
const slices=Object.freeze({
 'Bucovina:duchy':pair('Ducatul Bucovinei','Duchy of Bukovina'),
 'Bucovina:military_district':pair('Districtul militar al Bucovinei','Military District of Bukovina'),
 'Transilvania:principality':pair('Principatul Transilvaniei','Principality of Transylvania'),
 'Transilvania:grand_principality':pair('Marele Principat al Transilvaniei','Grand Principality of Transylvania')
});
// Established place-name equivalents are editorial, not a claim of historical
// administrative identity. Uncertain historic names remain in their source form.
const aliases=Object.freeze({
 Radautz:'Rădăuți','Czernowitz (Stadt)':'Cernăuți (oraș)',Czernowitz:'Cernăuți',Suczawa:'Suceava',
 Kimpolung:'Câmpulung',Kotzman:'Cozmeni',Storozynetz:'Storojineț',Sereth:'Siret',Wiznitz:'Vijnița',Gurahumora:'Gura Humorului',
 Zastawna:'Zastavna','Waschkoutz am Czeremosch':'Vășcăuți pe Ceremuș',
 Udvarhely:'Odorhei',Aranyos:'Arieș',Reps:'Rupea',Maros:'Mureș',Doboka:'Dăbâca',Thorenburg:'Turda',
 'Háromszék':'Trei Scaune','Innere Szolnok':'Solnocul Interior',Bistritz:'Bistrița',Fagaras:'Făgăraș','Mühlbach':'Sebeș',
 'Kövár':'Chioar','Zărand':'Zarand',Mediasch:'Mediaș','Csík':'Ciuc','Schäßburg':'Sighișoara','Schässburg':'Sighișoara',
 'Groß-Schenk':'Cincu',Kronstadt:'Brașov',Broos:'Orăștie',Hunyad:'Hunedoara','Reißmarkt':'Miercurea Sibiului',Leschkirch:'Nocrich',
 'Mittlere Szolnok':'Solnocul de Mijloc',Unterweißenburg:'Alba de Jos',Klausenburg:'Cluj',Hermanstadt:'Sibiu',Hermannstadt:'Sibiu',
 Oberweißenburg:'Alba de Sus','Maros-Vásárhely':'Târgu Mureș','Dées':'Dej',
 'Großfürstentum Siebenbürgen':'Marele Principat al Transilvaniei',
 Karlsburg:'Alba Iulia','Abrudbánya':'Abrud','Körösbánya':'Baia de Criș',Blasendorf:'Blaj','Maros-Ujvár':'Ocna Mureș',
 'Déva':'Deva','Hátszeg':'Hațeg','Szászváros':'Orăștie','Orláth':'Orlat',Fogaras:'Făgăraș','Bánffy-Hunyád':'Huedin',
 'Szilágy-Somlyó':'Șimleu Silvaniei',Thorda:'Turda',Zilah:'Zalău','Tasnád':'Tășnad','Nagy-Somkut':'Șomcuta Mare',
 Retteg:'Reteag','Szamos-Ujvár':'Gherla','Uzdi-Szt.-Péter':'Sânpetru de Câmpie','Naszód':'Năsăud',
 'Görgény-Szt.-Imre':'Gurghiu',Makfalva:'Măgherani','Csik-Szereda':'Miercurea Ciuc',
 'Gyergyó-Szt.-Miklós':'Gheorgheni','Szepsi-Szt.-György':'Sfântu Gheorghe','Kezdi-Vásárhely':'Târgu Secuiesc'
});
// Do not silently resolve disputed or unfamiliar historical names.
export const HISTORICAL_NAME_HOLDS=Object.freeze(['Kockelburg','Kraszna','Makfalva','Uzdi-Szt.-Péter','Görgény-Szt.-Imre']);
const hold=new Set(HISTORICAL_NAME_HOLDS);
const rawPair=n=>typeof n==='string'?pair(n,n):n??pair('','');
const own=(o,k)=>Object.hasOwn(o,k)?o[k]:undefined;
const tail=s=>String(s??'').split('/').at(-1);
const normalize=s=>String(s??'').replaceAll('ş','ș').replaceAll('ţ','ț').replaceAll('Ş','Ș').replaceAll('Ţ','Ț');
export function historicalTypeLabel(type,lang){return (own(HISTORICAL_TYPES,type)??HISTORICAL_TYPES.review)[lang];}
export function historicalContextLabel(id,lang,fallback){return own(contexts,id)?.[lang]??fallback??id;}
export function historicalGroupName(key,lang,fallback){
 const g=own(groups,key)??own(countyNames,key)??own(documentaryNames,key);if(g)return g[lang];
 const n=tail(key);
 const county=n.match(/^(Județul|Comitatul) (.+)$/u);
 if(county){const e=normalize(rawPair(fallback).en);return lang==='ro'?normalize(n):e&&!/^Județul |^Comitatul /u.test(e)?e.replace(/ county$/i,' County'):normalize(county[2])+' County';}
 return rawPair(fallback)[lang]||n;
}
export function historicalNames({family,sourceKey,type,original}){
 const raw=rawPair(original),r=normalize(raw.ro),e=normalize(raw.en);
 if(family==='OHM'){
  const sliced=own(slices,sourceKey+':'+type);if(sliced)return sliced;
  const g=own(groups,sourceKey)??own(countyNames,sourceKey);if(g)return pair(g.ro,g.en);
  const n=tail(sourceKey);
  if(/^(Județul|Comitatul) /u.test(n)){
   const bare=normalize(n.replace(/^(Județul|Comitatul) /u,''));
   const en=/^Jude[țţ]ul /u.test(e)||!e?bare+' County':e.replace(/ county$/i,' County');
   return pair(normalize(n),en);
  }
 }
 if(family==='HISTOGIS'){
  if(r==='Herzogtum Bukowina')return type==='duchy'?pair('Ducatul Bucovinei','Duchy of Bukovina'):pair('Bucovina (tip în revizuire)','Bukovina (type under review)');
  if(r==='Großfürstentum Siebenbürgen')return slices['Transilvania:grand_principality'];
  const ro=!hold.has(r)&&own(aliases,r)||r;
  // German Stadt is a descriptor, not a proper name.
  return pair(ro,e==='Czernowitz (Stadt)'?'Czernowitz (city)':e);
 }
 return pair(r,e);
}
export function historicalNormativeName(original,lang){
 const ro=!hold.has(original)&&own(aliases,original)||original;
 return lang==='ro'?ro:original;
}
// Exact reviewed source-version types from HIST-UI.3a, only where raw type differs.
const OHM_TYPE_OVERRIDES=Object.freeze({"ohm-r2746839":"military_frontier","ohm-r2746840":"military_frontier","ohm-r2746841":"military_frontier","ohm-r2694154":"governorate","ohm-r2692354":"united_principalities","ohm-r2746400":"united_principalities","ohm-r2859183":"oblast","ohm-r2694777":"union_republic","ohm-r2857483":"territorial_jurisdiction_type_review","ohm-r2694215":"voivodeship","ohm-r2747434":"district","ohm-r2747435":"district","ohm-r2829529":"county_judet","ohm-r2943619":"county_judet","ohm-r2940712":"county_judet","ohm-r2945088":"county_judet","ohm-r2937887":"county_judet","ohm-r2943671":"county_judet","ohm-r2943493":"county_judet","ohm-r2698191":"county_judet","ohm-r2829519":"county_judet","ohm-r2698193":"county_judet","ohm-r2943485":"county_judet","ohm-r2943652":"county_judet","ohm-r2943496":"county_judet","ohm-r2940721":"county_judet","ohm-r2945087":"county_judet","ohm-r2829528":"county_judet","ohm-r2698192":"county_judet","ohm-r2945089":"county_judet","ohm-r2943670":"county_judet","ohm-r2928927":"county_comitat","ohm-r2829223":"county_comitat","ohm-r2829224":"county_comitat","ohm-r2829225":"county_comitat","ohm-r2829740":"county_comitat","ohm-r2829534":"county_comitat","ohm-r2829532":"county_comitat","ohm-r2829533":"county_comitat","ohm-r2929705":"county_comitat","ohm-r2829450":"county_comitat","ohm-r2928938":"county_comitat","ohm-r2928931":"county_comitat","ohm-r2829205":"county_comitat","ohm-r2829207":"county_comitat","ohm-r2829209":"county_comitat","ohm-r2829217":"county_comitat","ohm-r2747633":"county_comitat","ohm-r2747447":"county_comitat","ohm-r2747448":"county_comitat","ohm-r2747635":"county_comitat","ohm-r2829208":"county_comitat","ohm-r2928934":"county_comitat","ohm-r2928936":"county_comitat","ohm-r2829215":"county_comitat","ohm-r2829086":"county_comitat","ohm-r2829212":"county_comitat","ohm-r2829219":"county_comitat","ohm-r2829220":"county_comitat","ohm-r2829221":"county_comitat","ohm-r2928928":"county_comitat","ohm-r2928925":"county_comitat","ohm-r2747429":"county_comitat","ohm-r2747431":"county_comitat","ohm-r2747430":"county_comitat","ohm-r2747432":"county_comitat","ohm-r2829353":"county_comitat","ohm-r2829357":"county_comitat","ohm-r2829358":"county_comitat","ohm-r2928937":"county_comitat","ohm-r2928933":"county_comitat","ohm-r2747636":"county_comitat","ohm-r2928926":"county_comitat","ohm-r2928939":"county_comitat","ohm-r2829379":"county_comitat","ohm-r2829510":"county_comitat","ohm-r2829716":"county_comitat","ohm-r2829717":"county_comitat","ohm-r2829719":"county_comitat","ohm-r2829407":"county_comitat","ohm-r2829380":"county_comitat","ohm-r2829381":"county_comitat","ohm-r2829382":"county_comitat","ohm-r2829383":"county_comitat","ohm-r2928940":"county_comitat","ohm-r2747449":"county_comitat","ohm-r2747450":"county_comitat","ohm-r2747632":"county_comitat","ohm-r2747634":"county_comitat","ohm-r2747307":"county_comitat","ohm-r2747308":"county_comitat","ohm-r2928932":"county_comitat","ohm-r2928935":"county_comitat","ohm-r2928930":"county_comitat","ohm-r2928929":"county_comitat","ohm-r2829351":"county_comitat","ohm-r2829352":"county_comitat","ohm-r2929703":"county_comitat","ohm-r2747305":"county_comitat","ohm-r2747306":"county_comitat","ohm-r2829461":"county_comitat","ohm-r2829504":"county_comitat","ohm-r2829507":"county_comitat","ohm-r2829508":"county_comitat","ohm-r2829721":"county_comitat","ohm-r2829738":"county_comitat","ohm-r2929704":"county_comitat","ohm-r2929720":"county_comitat"});
export function historicalEntryType(entry){
 if(entry.sourceFamily==='OHM'&&own(OHM_TYPE_OVERRIDES,entry.id))return OHM_TYPE_OVERRIDES[entry.id];
 if(entry.sourceFamily==='ROHGIS'){
  if(entry.sourceType==='județ')return 'county_judet';
  if(entry.sourceType==='plasă')return 'plasa';
  return entry.urbanClassification?.subtype==='municipiu'?'municipality':entry.urbanClassification?.subtype==='oraș'?'town':'urban_unit';
 }
 const t=entry.sourceType;
 if(own(HISTORICAL_TYPES,t))return t;
 const types={'județ':'county_judet','comitat':'county_comitat','County':'county_type_review','District Captaincy':'district_captaincy','Statutory City':'statutory_city','Seat':'seat','District':'district','Grand Principality':'grand_principality','Kingdom':'kingdom_type_review','Duchy':'duchy'};
 return own(types,t)??'review';
}
export function historicalEntryNames(entry){
 return historicalNames({family:entry.sourceFamily,sourceKey:entry.sourceGroup,type:historicalEntryType(entry),original:entry.displayName});
}
