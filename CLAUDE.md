# Rally co-driver (ranije Suvozač) — uputstvo za Claude

Vlasnik projekta je Andrej. Razgovaraj s njim na **srpskom (latinica)**, jednostavno i bez žargona. On nije programer: objasni korake, kao „gde da klikne“.

## Šta je aplikacija
Vidljivi naziv je **Rally co-driver**. Interna imena (`suvozac.*` u localStorage, `suvozac-voice` u IndexedDB, `suvozac-*` keš, ime repozitorijuma) se **ne menjaju**, da korisnici ne izgube podatke.

PWA (web aplikacija koja se instalira na telefon). To je glasovni suvozač kao u reliju: po GPS-u najavljuje krivine na izabranoj ruti, na primer „150 oštra desno pa blaga levo“. Ima štopericu A→B, odbrojavanje READY 3-2-1-GO, međuvremena, istoriju, statistiku i zajedničke **Deonice** sa profilima i tabelama vremena. Postoji na 6 jezika: sr, en, de, it, es, fr.

## Struktura
- `public/` je sama aplikacija: obični JS fajlovi, **bez build koraka i bez frameworka**. Tako treba i da ostane, osim ako Andrej ne traži drugačije.
  - `ui.js` (učitava se prvi): ikonice (`data-ic` u HTML-u), strelice i boje krivina (`UI.arrow`, `UI.level`), traka krivina i kretanje (`UI.open/back/home/tab/guard`). Svaki ekran je `.page` i jedan korak u istoriji, pa radi Android „nazad“. Ekrane uvek otvaraj preko `UI`, nikad direktno preko `hidden`. `UI.onOpen[id]` je šta uraditi pri otvaranju.
  - `style.css`: boje i slova su promenljive u `:root`. Fontovi Barlow i Barlow Condensed su u `fonts/` (OFL), i spisak je u `sw.js`.
  - `privacy.js`: politika privatnosti na 6 jezika. Menja se uvek kad se promeni šta aplikacija čuva ili šalje. `CONTACT` je javni email za kontakt.
  - `pacenotes.js`: prepoznavanje krivina iz geometrije rute (preuzorkovanje, zakrivljenost, klasifikacija 1–6, hairpin, square), `locate`, `smoothTrace`.
  - `laps.js`: praćenje kruga na kružnoj stazi (`Laps.tracker`, `Laps.group`). Prati napredak redom duž staze; preskočen deo, suprotan smer ili rupa u GPS-u poništavaju krug. `group` prati i ostale varijante iste staze i javlja koja je odvezena.
  - `i18n.js`: svi tekstovi i reči za govor. Najava se pravi od „tokena“ (`noteTokens`, `callTokens`). Svaki novi tekst mora da se doda u **svih 6 jezika**.
  - `voice.js`: sintetički glas (bira najbolji), „AI glas (ugrađeni)“ (`voiceName: 'ai'`, snimci iz `voices/`) i „moj snimljeni glas“ (snimci reči u IndexedDB, sečenje tišine, spajanje).
  - `voices/<jezik>/<ključ>.mp3`: snimci ugrađenog glasa (za sada `sr` i `en`), ključevi su iz `I18N.recordList`. Spisak je u `voices/voices.json` (čitaju ga i `voice.js` i `sw.js`), pa novi snimak ili jezik mora da se upiše i tu. Za jezik bez snimaka `'ai'` radi kao automatski glas. Ako najavi fali makar jedan snimak, cela ide sintetičkim glasom. Kad stigne jedan dugačak snimak sa svim rečima: iseci ga po prepoznatom govoru, ne samo po tišini (neke reči su spojene, a fraze imaju pauzu u sebi), i svaki isečak proveri prepoznavanjem govora.
  - `app.js`: mapa (Leaflet + OSM), rutiranje (OSRM), beleške, vožnja, štoperica, podešavanja, statistika.
  - `stages.js`: meni Deonice, prijava (Netlify Identity), profil, predlozi, tabela, upis vremena.
  - `vendor/identity.js`: `@netlify/identity` spakovan esbuild-om (izvor je `src/identity-entry.js`).
  - `sw.js`: rad bez interneta. Pri svakoj izmeni fajlova povećaj `VERSION`, i isti broj upiši u `APP_VERSION` u `app.js` (vidi se na dnu menija Više). Kad se nova verzija preuzme, aplikacija se sama osveži (`applyUpdate`), ali ne usred vožnje. Probni link traži Netlify prijavu; kad ona istekne, svi zahtevi vraćaju 401. Zato na probnim linkovima stranica ide prvo na mrežu, a ako telefon ipak drži staru verziju, daj Andreju link pojedinačne objave (`<id objave>--…netlify.app`), jer je to nova adresa bez keša.
- `netlify/functions/api.mjs`: API `/api/*` (profili, deonice, odobravanje, tabela, upis vremena), sa proverom nemogućih vremena.
- `netlify/database/migrations/`: Postgres (Netlify Database). **Nikad ne menjaj primenjenu migraciju**, za izmenu dodaj novu.
- Mail o novom predlogu šalje server preko servisa Resend (`proposalMail`, `sendMail` u `api.mjs`), ključ je u promenljivoj `RESEND_API_KEY`. Neuspeo mail nikad ne sme da spreči čuvanje predloga; za deonice koje dodaje administrator mail se ne šalje. Link `/?predlog=ID` otvara pregled (`review` u `stages.js`), samo za administratora.
- Administrator se određuje preko promenljive `ADMIN_EMAILS` ili Identity uloge `admin`.

## Važne odluke (ne menjaj ih bez razgovora sa Andrejom)
- **Na javnom putu nema rang-liste najbržih.** Deonice tipa `regularity` imaju zadatu prosečnu brzinu, a pobeđuje onaj ko je najbliži zadatom vremenu. „Najbrže vreme“ važi samo za `closed`, odnosno stazu ili put zatvoren za saobraćaj. Ovo je zbog bezbednosti.
- Simulacija se **nikad** ne upisuje u tabelu, ni u zajedničku ni u „Moja vremena“.
- **Dve odvojene tabele:** „Moja vremena“ (`runsPage`, `localStorage` ključ `times`, samo na telefonu, po ključu rute `savedKey`/`geoKey`) i zajednička tabela deonice (server, `/api/stages/:id/runs` = sva vremena, `/leaderboard` = najbolje po vozaču). Najveću brzinu drugih vozača ne prikazujemo.
- „Predložene rute“ u meniju Više su isti spisak kao odobrene Deonice; nova se dodaje kroz Deonice → Predlozi (predlog administratora je odmah odobren).
- Nadoknada kašnjenja GPS-a (`estimatedS` u `app.js`) važi samo za najave i prikaz. Štoperica i statistika koriste samo prave GPS položaje.
- Izgled: crna pozadina, kartice #1F1E1A, žuta #FFD400 samo za glavno dugme i izabrano. Boje jačine: 6 i 5 zelena, 4 žuta, 3 narandžasta, 2, 1 i ukosnica crvena; uz boju uvek i reč i strelica. Na kartici stoje iste reči koje glas izgovara. Mapa je podrazumevano svetla (Andrejeva odluka, v20); tamna se uključuje u Više → Mapa.
- Tamna mapa su obične OpenStreetMap pločice koje `DarkTiles` u `app.js` preboji na telefonu. Ne vraćaj CARTO: od decembra 2026. traži ključ i vraća pločice sa natpisom „API KEY REQUIRED“.
- U srpskom ostaju engleski nazivi: Account, Driver name, Privacy policy, Sign out, Delete account.
- Brisanje naloga (`DELETE /api/account`): samo za prijavljenog, id uvek iz prijave. Briše profil, vremena, neodobrene predloge i Identity nalog; odobrene deonice ostaju sa `created_by = 'deleted'`. Podaci na telefonu ostaju.
- Svaka vožnja počinje sa uključenim zvukom, i kad je prethodna bila utišana. Ikonica na dugmetu pokazuje stanje, a isključen zvuk je žut.
- Na javnoj adresi Netlify (besplatan plan) dodaje bedž dole desno. Ne sakrivamo ga, nego mu ostavljamo mesto (`body.nl-space`, `--low` u `style.css`). Na probnim linkovima se ne vidi, pa izgled dna proveri i na glavnoj adresi.
- AI glas ima dva puta: AudioContext, pa `<audio>` (`playFile` u `voice.js`), jer iPhone ume da zaustavi AudioContext usred prave vožnje. Glas telefona čita najavu tek ako oba ne uspeju. Na dnu menija Više u zagradi piše kako su puštene najave u poslednjoj vožnji: snimak/rezervni snimak/glas telefona i stanje zvuka.
- **Kružne staze** (`stages.loop`): start i cilj su isto mesto, bez odbrojavanja; vreme kreće prelaskom linije i meri se svaki krug. `Pacenotes.analyzeLoop` traži krivine i preko linije, `unroll` pravi više krugova zaredom za vožnju (`drive.R`, `drive.notes`). Prikazuje se `official_m`, a računa se sa `length_m`. Start se pomera sa `start_m`, a `coords` se nikad ne menjaju.
- **Mišeluk je javni put** (`timing = 'events'`): meri se samo dok traje termin iz `stage_events`, po satu servera; server odbija sve van termina, a tabela je posebna za svaki termin. Termine unosi samo administrator. NAVAK (`grp`) je jedna kartica sa pet krugova i posebnim tabelama.
- **Brdske deonice** (Goč, Negotin, Stara planina, Tara, Mionica, Vlasina; `timing = 'events'`, bez `loop`) rade isto kao Mišeluk: isti termini, isto upozorenje (`closedWarn`) i potvrda pre svakog starta. `accuracy = 'approximate'` je oznaka „Približna trasa“; `status = 'draft'` (Vlasina) vidi samo administrator. Start i cilj pomera administrator (`moveLineUi`, `/line`): `track` je cela linija puta, a `coords` njen deo. Dok u tekućem terminu ima vremena, putanja se ne menja.
- `Pacenotes.locate` u vožnji dobija pređeni put i smer (`move`), jer su kraci serpentina na 15-20 m. Bez toga pri slabijem GPS-u preskoči na susedni krak.
- Pre vožnje na kružnoj stazi korisnik mora da potvrdi da je staza zatvorena, odnosno da je u terminu.
- Deonice predlažu korisnici, a objavljuju se tek kad ih administrator odobri.
- Nema masovnog preuzimanja OSM mapa, jer to zabranjuju pravila OpenStreetMap-a.
- Netlify Free plan ima 300 kredita mesečno, a svaka objava na produkciju košta 15. Izmene skupljaj u manje objava i za probu koristi deploy preview, koji je besplatan.
- Mapa pri biranju rute je obična (sever gore). U vožnji (od dugmeta Vozi) je 3D: nagnuta, okreće se sa autom, auto je uvek na istom mestu (`startCamera`/`camera` u `app.js`). Aplikacija ne navodi, samo govori krivine.
- GitHub repozitorijum je **javan**, jer Netlify Free za privatne repozitorijume dozvoljava samo jednog saradnika i blokira objave sa Claude-ovim izmenama („Unrecognized Git contributor“). Zato u repozitorijum **nikad** ne stavljaj lozinke, ključeve ni lične email adrese; oni idu u Netlify promenljive. Jedini izuzetak je javna adresa aplikacije `rallycodriver.info@gmail.com` (politika privatnosti i primalac maila).

## Testiranje
- Proveri sintaksu: `node --check public/*.js netlify/functions/api.mjs`.
- Simulacija u aplikaciji prolazi rutu bez GPS-a. To je najbrži način da se proveri čitanje krivina, štoperica i odbrojavanje.
- Netlify Identity ne radi pod `netlify dev`, pa se prijava proverava na deploy preview-u.

## Ideje koje čekaju
- Prava Android/iOS aplikacija (npr. Capacitor), zbog GPS-a u pozadini.
