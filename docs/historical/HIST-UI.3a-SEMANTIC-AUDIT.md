# HIST-UI.3a — audit semantic și reconstrucția inventarului
Data: 2026-11-29. Baseline: f954dd335182af8223477fdc39094030258ab982.
Stare: review inventory generated; no canonical promotion; full readback/CI pending.

## Obiect și rezultat
Registrul HIST-UI.3a-INSTITUTIONAL-REVIEW.json conservă 758 versiuni, 743 referințe geometrice, 694 chei-sursă și 696 chei de revizuire (separare Bucovina și Transilvania pe tip, nu identități juridice). 12 noduri documentare și 41 normative separat. 97 relații OHM calificate la nivel de grup, 52 relații-sursă HistoGIS (8 HOLD topologic), relațiile retractate și atestările documentare HistoGIS sunt conservate. Cele 393 rânduri RoHGIS județe/plăși primesc statusul moștenit 0c: 71+52 textual, 1 variantă, 269 candidat statistic; nu o nouă certificare. Registrul 0c local este sursa calificărilor, nu facsimilul. Locatorii individuali rămân în 0c, nu au fost copiați aici. 172 unități urbane rămân subtipuri propuse. Toate intervalele instituționale și geometrice nou introduse rămân null; perioadele-sursă originale sunt conservate.

## Taxonomie și separare semantică
1. Formațiuni politice: regat, principat, mare principat, ducat, republică unională, voievodat, stat/formațiune de tip în revizuire. Tipul nu dovedește suveranitatea.
2. Unități administrative: județ, comitat, scaun, district, căpitănie districtuală, cerc (Kreis), district politic, guvernorat, oblast, banat, plasă, municipiu/oraș (subtipuri propuse unde este cazul). Un tip istoric nu se mapează automat la un rang administrativ actual.
3. Jurisdicții speciale: district militar, frontieră militară, administrație de ocupație. Apartenența administrativă, controlul de facto, revendicarea și suveranitatea sunt predicate distincte. Guvernământul Transnistriei nu este dovadă de anexare.
4. Structuri normative: existența în act nu dovedește funcționare efectivă. Cele 41 noduri din 1851 rămân consultabile separat; nu se leagă de poligoane doar prin nume.
5. Proiecte de reformă: strat documentar distinct, nu administrații efective. Propunerea Mehedinți 1920 rămâne pistă documentară, nu nod nou admis.
6. Clustere editoriale: fără geometrie, statut juridic sau relație părinte-copil. Revizuirea și sursa sunt fațete/filtre, nu instituții.

## Deficiențe și rezoluție propusă
- SEM-01 identitate-sursă vs identitate juridică: chei review distincte; nicio deduplicare inter-sursă.
- SEM-02 1930: perioade declarate 1929–1938 județe, 1929–1933 colecția plășilor/unităților urbane; păstrare SNAPSHOT_ONLY în runtime până la contract nou. Atestarea nu este naștere/dispariție.
- SEM-03 apartenență politică vs administrativă: păstrare a predicatelor și scope-ului original.
- SEM-04 clustere neomogene: navigare după contexte politico-instituționale, nu rang juridic uniform; subdiviziuni ordonate cronologic; arbore numai pe relații calificate.
- SEM-05 grupuri mixte: Bucovina și Transilvania împărțite ca review, fără propagarea relațiilor grupului la tip.
- SEM-06 ocupație/militar: perspectivă jurisdicțională separată.
- SEM-07 HistoGIS: eliminarea colecției-sursă din nivelul semantic principal propusă; păstrarea accesului la proveniență și candidați.
- SEM-08 noduri fără geometrie: consultare documentară fără selectare geometrică.
- SEM-09 succesiune: predicate renamed_to, split_into, merged_into, predecessor_of numai cu probe individuale; dosarele 0c sunt piste, nu relații noi.
- SEM-10 nomenclatură: păstrarea numelui original, nume scurt RO/EN și tip separat; traduceri neconfirmate rămân în review.
- SEM-11 unități urbane: status propus, nu admitere legală.
- SEM-12 incertitudine: status pe nod și filtru de cercetare; nu ascunde sursa.

## Model de navigare pentru 3b/3c (propunere, nu implementare)
Context România: Principatele Unite / Regatul României / alte faze numai dacă inventariate. În cadrul Regatului, organizare tranzitorie 1918–1925, unificare 1926, reformă 1929, ținuturi 1938–1940, reorganizare 1940–1944, postbelic; aceste etichete sunt contexte de navigare, nu afirmații de apartenență continuă sau identități noi. Plășile se afișează sub județ cu statutul relației; nu se extinde poligonul la întreaga perioadă. Ținuturi/directorate/guvernăminte fără rând-sursă nu sunt adăugate ca entități admise doar din cronologia generală.
Contexte Moldova, Țara Românească, Transilvania, Ungaria, Habsburg, Imperiul Rus, URSS, Cehoslovacia: păstrarea accesului existent, relații temporale calificate, referințe multiple la același ID fără duplicarea geometriei. Voivodina postbelică și Transcarpatia necesită verificare a contextului/părintelui, nu reclasificare prin analogie. Opt grupuri comitatense fără părinte rămân în review, 13 perioade OHM fără capăt nu sunt extrapolate. Separarea Suceava moldovenească/Baia de Suceava bucovineană; retraction intactă; Neamț rămâne în reconciliere. HistoGIS 9936 păstrează conflictul Kingdom/Duchy; nu se confundă cu OHM. Cele 33 HOLD statistice nu sunt precondiție de navigare, nici închise.

## Verificări
Controale înainte de scriere: cardinalități 758/743/696, 12/41 noduri, 97/52 relații, 8 HOLD, 123/269/1 atestări. Commit registru d2aa466c1a8fcc584b40da640b64b9e6870f72eb. Citirea GitHub a returnat blob c51e96f241bcf4ece5ca444129e2664fe83842f9 dar conținut gol (fișier >1 MB); verificare integrală post-scriere și CI nu executate. Nu se pretinde audit vizual al aplicației, certificare juridică exhaustivă sau inventar complet al tuturor instituțiilor istorice absente din colecțiile active. Auditul este integral numai pentru inventarul-sursă de referință, nu pentru istoria tuturor jurisdicțiilor. Nicio modificare public/data, src, ACTUAL sau main.

## Gate pentru 3b
Reproduce și validează registrul la checkout; verifică identitatea exactă a versiunilor, cheilor geometrice, relațiilor și retractărilor; atașează locatorii individuali 0c; califică taxonomia contextuală și contractul de proiecție temporală înainte de modificări UI. Nu bloca navigarea pe lipsa certificării exhaustive a hotarelor, dar nu afișa geometrii în afara intervalelor admise. Testele, PR protejat și auditul de publicare sunt etape ulterioare.
