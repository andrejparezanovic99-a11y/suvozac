# Rally co-driver — glasovni suvozač, deonice i tabele vremena

## Kružne staze: Mišeluk i NAVAK (verzija 21)

- Vreme kreće kad se pređe linija starta, bez odbrojavanja. Meri se svaki krug, a u zajedničku tabelu ide svaki krug koji je najbolji u toj vožnji.
- Krug se ne računa ako je preskočen deo staze, ako se vozi u suprotnom smeru ili se izgubi GPS signal.
- **NAVAK** je jedna kartica sa pet krugova, svaki sa svojom tabelom. Ako se odveze druga varijanta od izabrane, vreme se ne upisuje.
- **Mišeluk** je javni put: merenje je zaključano van termina trke. Termin unosi administrator: Deonice → Mišeluk → Termini trka → Dodaj termin. Vreme mora da stigne na server dok termin traje.
- Administrator može da pomeri start i cilj: dugme „Pomeri start i cilj“ na stranici staze.

## Brdske deonice (verzija 22)

Goč, Negotin – Manastir Bukovo, Stara planina, Tara i Mionica / Divčibare. Koriste se samo kad je put zvanično zatvoren za trku: merenje je zaključano van termina, isto kao na Mišeluku, a pre svakog starta vozač potvrđuje upozorenje.

- **Približna trasa** znači da start ili cilj treba proveriti na terenu. Administrator oznaku skida dugmetom „Trasa je proverena“.
- **Pomeri start i cilj:** izaberi Start ili Cilj i dodirni put, pa doteraj sa ± 5 m. Dodir dalje na istom putu produžava deonicu.
- **Vlasina** je nacrt i vidi je samo administrator. Postavi start, izračunaj putanju po putu, sačuvaj, pa objavi.

## Šta je novo u verziji 13: novi izgled

- **Donji meni:** Vožnja, Deonice, Statistika, Više. Na vrhu mape su samo pretraga „Gde voziš?“ i sačuvane rute.
- **Početni panel:** dužina, broj krivina, okvirno vreme i traka krivina (gore leve, dole desne, duža crta je oštrija). Povuci panel nagore za izbor puta, istoriju, brisanje i listu beležaka.
- **Vožnja:** gornja kartica je u boji jačine krivine, sa velikom strelicom. Zelena je laka, žuta srednja, narandžasta oštra, crvena vrlo oštra i ukosnica. Kružni tok, napomene i cilj su svetli.
- **Više:** sva podešavanja, svako na svom ekranu, i na dnu **Account** (ime vozača, politika privatnosti, odjava, brisanje naloga).
- Mapa je podrazumevano svetla. Tamna se uključuje u Više → Mapa.

## Šta je novo u verziji 5: Deonice

Stavka **Deonice** u donjem meniju otvara: zajedničke staze sa već ucrtanim A i B, profili vozača i tabela vremena za svaku deonicu.

- **Dve vrste deonica:**
  - **Regularnost — javni put:** zadata je prosečna brzina (npr. 50 km/h). Pobeđuje onaj ko je **najbliži zadatom vremenu**, ne najbrži. Tokom vožnje aplikacija pokazuje i govori da li kasniš ili žuriš.
  - **Zatvorena staza:** samo staza ili put zatvoren za saobraćaj. Pobeđuje najbrže vreme.
- **Profil:** prijava emailom i lozinkom ili preko Google-a, pa nadimak (vidi se u tabeli) i auto.
- **Predlaganje:** napraviš rutu na mapi (ili je snimiš vožnjom), pa u Deonice → Predlozi pošalješ predlog. Deonica se pojavljuje tek kad je **administrator (ti)** odobri.
- **Tabela:** najbolja vožnja svakog vozača, mesto, vreme, razlika do zadatog vremena. Tvoj red je istaknut.
- Vreme se upisuje samo iz **prave GPS vožnje**, ne iz simulacije. Ako nisi prijavljen ili nema interneta, vreme se čuva i šalje kasnije. Server odbija nemoguća vremena (npr. prosek preko 250 km/h).

## Postavljanje na Netlify (sada ima i server)

Aplikacija sada ima i serverski deo (funkcija `netlify/functions/api.mjs` i baza `netlify/database/migrations`). Zato se na Netlify prevlači **ceo folder `suvozac`** (onaj u kome su `package.json`, `netlify.toml`, `public` i `netlify`), ne samo folder `public`.

1. Netlify → tvoj projekat → **Deploys** → prevuci ceo folder `suvozac`. Netlify instalira pakete i postavlja funkciju i bazu (traje minut-dva).
2. Proveri da je server proradio: u projektu otvori **Functions** — treba da piše funkcija `api`; i **Database** — baza je napravljena.
   Ako je spisak funkcija prazan, Netlify Drop nije pokrenuo build. Tada je rešenje da projekat povežeš sa GitHub-om (Netlify ga onda sam gradi), pa mi javi, vodiću te.
3. **Nalozi:** Project configuration → **Identity** → **Enable Identity**.
   - Registration: ostavi **Open** (svako može da napravi nalog).
   - Registration → External providers → **Google** → uključi (može sa Netlify-jevim podrazumevanim podešavanjima).
4. **Ti kao administrator:** Project configuration → **Environment variables** → dodaj promenljivu `ADMIN_EMAILS` sa tvojim emailom (više emailova odvoji zarezom), pa ponovo prevuci folder da se primeni.
   (Druga mogućnost: Identity → Users → tvoj nalog → Edit → Roles: `admin`, pa se odjavi i prijavi ponovo.)
5. **Mail o novim predlozima:** u Environment variables dodaj `RESEND_API_KEY` (ključ iz Resend naloga; važi i za Deploy Previews). Mail stiže na javnu adresu aplikacije kad običan korisnik predloži deonicu. Link iz maila otvara predlog sa dugmićima Odobri i Odbij, samo za administratora.
6. Otvori aplikaciju → Deonice → Prijava → napravi profil. Predloži prvu deonicu (administratorova je odmah odobrena).

**Krediti:** baza i funkcija troše kredite samo kad se koriste. Za mali broj korisnika to je malo, ali u Netlify-ju povremeno pogledaj **Usage** da vidiš potrošnju.


Aplikacija čita krivine na izabranoj ruti, kao suvozač u reliju: „150, oštra desno pa blaga levo“.

## Kako da je staviš na telefon

Aplikacija mora da bude na internetu preko **https** adrese. Telefon dozvoljava GPS samo na takvim adresama.

**Najlakše (Netlify Drop, besplatno, oko 2 minuta):**
1. Raspakuj zip.
2. Na računaru otvori https://app.netlify.com/drop i prevuci folder `suvozac` na stranicu.
3. Dobićeš adresu, na primer `https://ime-123.netlify.app`. Napravi besplatan nalog i klikni „Claim“, inače se sajt briše posle sat vremena.
4. Na telefonu otvori tu adresu:
   - **Android (Chrome):** meni ⋮ → „Instaliraj aplikaciju“ (ili dugme „Instaliraj aplikaciju“ u samoj aplikaciji).
   - **iPhone (Safari):** dugme Deli → „Dodaj na početni ekran“.

Druga mogućnost je GitHub Pages: napravi repozitorijum, ubaci fajlove i uključi Pages u podešavanjima.

## Kako se koristi

1. Dodirni mapu i postavi **A**, pa **B**. Možeš i da ih nađeš pretragom gore, ili da za A uzmeš svoju lokaciju.
2. Izaberi **put**. Ponuđene alternative su sive linije i dugmad „Put 1/2/3“. Možeš da prevučeš tačke ili da dodaš **prolaznu tačku** i tako nateraš rutu na put kojim želiš da voziš. Dodir na prolaznu tačku je briše.
3. Krivine su obojene na mapi. Dodir na krivinu prikazuje njen opis, radijus i ugao. Pun spisak je pod „Beleške“.
4. **Simulacija** prolazi rutu bez vožnje, da čuješ kako zvuči. **Vozi** koristi pravi GPS.
5. **Jezik** menjaš u Više → Jezik. Pri prvom pokretanju aplikacija sama nudi izbor jezika.
6. U meniju **Više** su opcije podeljene u grupe:
   - **Glas**: čitanje rečima ili brojevima, najava unapred (sekunde), brzina i jačina glasa, „Probaj glas“
   - **Beleške**: čitaj udaljenost, čitaj raskrsnice i kružne tokove, preskoči brze (6) krivine
   - **Štoperica**: uključi/isključi štopericu, odbrojavanje READY 3-2-1-GO, automatsko odbrojavanje, zvučni signali
   - **Ekran**: drži ekran upaljen tokom vožnje
   - „Vrati podrazumevano“ vraća sve na početne vrednosti

## GPS signal

- **Pokazivač** (crtice gore desno tokom vožnje i pri snimanju rute): zeleno = dobar, žuto = srednji, crveno = slab ili ga nema. Broj ispod (npr. ±6 m) je moguća greška položaja, a na mapi je to plavi krug oko tebe.
- **Nadoknada kašnjenja**: GPS javlja položaj otprilike jednom u sekundi. Između toga aplikacija procenjuje iz brzine gde si, pa najave ne kasne. Štoperica i statistika koriste samo prave GPS položaje, ne procenu.
- **Slab GPS pre starta** (greška veća od 25 m): aplikacija to napiše i izgovori, a automatsko odbrojavanje čeka bolji signal. Ako ne želiš da čekaš, pritisni „Kreni odbrojavanje“.

## Štoperica od A do B

- Kad stigneš u tačku A, aplikacija prikaže „Na startu“.
- **Bez odbrojavanja**: vreme kreće čim se pomeriš sa A.
- **Sa odbrojavanjem**: stani na A. Posle 3 sekunde mirovanja kreće READY → 3 → 2 → 1 → GO! (glas + bip), a možeš ga pokrenuti i dugmetom „Kreni odbrojavanje“. Štoperica kreće na GO.
  - Ako kreneš pre GO, aplikacija kaže „Prerani start!“ i vreme kreće odmah.
  - Ako odeš sa starta bez odbrojavanja, vreme svejedno kreće.
- Kad prođeš kroz B, štoperica staje sama, a aplikacija izgovori vreme i javi ako je **novi rekord**. Najbolje vreme se pamti za svaku rutu.
- Tokom odbrojavanja se krivine ne čitaju. Prva krivina se čita posle GO.
- Sve ovo radi i u **Simulaciji** (ona čeka na startu dok ne bude GO), ali se njeno vreme ne upisuje.

## Glas

- **AI glas (ugrađeni)**: gotovi snimci na srpskom i engleskom, dolaze uz aplikaciju i rade i bez interneta. Za ta dva jezika je ovo podrazumevani glas. Menja se u Više → Glas i zvuk → Glas. Vremena, međuvremena i tvoje sopstvene napomene i dalje izgovara sintetički glas telefona, jer za njih nema snimaka.
- **Automatski izbor glasa**: aplikacija bira najkvalitetniji glas na telefonu (prednost imaju „Natural/Neural/Premium“ i Google glasovi). U Više → Glas i zvuk možeš i ručno da ga izabereš. ☁ znači da glasu treba internet; ako ga nema, aplikacija sama prelazi na glas sa telefona.
- Najave su kraće i bez nepotrebnih pauza („200 oštra desno pa blaga levo“). Podesivi su brzina, visina i jačina glasa.
- **Moj snimljeni glas**: Više → Glas i zvuk → Snimi svoj glas. Svaku reč (udaljenosti, brojeve, krivine, napomene…) snimiš jednom; aplikacija sama seče tišinu i izjednačava jačinu, pa reči spaja bez pauza. Zatim u „Glas“ izaberi „Moj snimljeni glas“. Ako neka reč nije snimljena, ta najava ide sintetičkim glasom. Za kvalitetniji Android glas: Podešavanja telefona → Pretvaranje teksta u govor → Google → preuzmi glas visokog kvaliteta.

## Beleške po meri

- Dodir na belešku u spisku (ili na obojenu krivinu na mapi → „Izmeni belešku“) otvara izmenu: jačina, smer, duga / zatvara se / otvara se / pažnja, ili brisanje. Dodir na tekst pregleda ga izgovori.
- **+ Napomena** pa dodir na rutu dodaje napomenu: rupa, šljunak, prevoj, grba, suženje, most, ne seci, klizavo, ili svoj tekst.
- Izmene se čuvaju uz rutu kad pritisneš Sačuvaj. Ako se ruta promeni (pomeriš tačke), izmene se poništavaju.

## Snimanje rute vožnjom

- Bez postavljene rute pojavljuje se dugme **Snimi rutu vožnjom**. Vozi polako, na kraju pritisni Završi — aplikacija izgladi GPS trag i napravi beleške iz linije kojom si zaista vozio.

## Međuvremena, istorija, upozorenje

- **+ Međuvreme** pa dodir na rutu (može više puta; dodir na oznaku M briše). Bez ručnih, aplikacija stavlja jedno na pola rute (može da se isključi).
- Na svakom međuvremenu čuješ vreme i razliku prema najboljoj vožnji (minus = brži si).
- **Moja vremena** su tabela samo za tebe, posebna za svaku rutu: datum, vreme, razlika do najbolje vožnje, prosečna i najveća brzina, međuvremena, prerani start. Otvara se sa: sačuvane rute → **Vremena**, dugme **Istorija** ispod mape, ili Statistika → Vremena. Možeš da je poređaš po datumu ili po vremenu i da obrišeš pojedinačnu vožnju. Čuva se na telefonu, do 1000 vožnji po ruti. Simulacije se ne upisuju.
- **Upozorenje na brzinu** (Mirna / Sportska / Isključeno): bip-bip + „uspori“ kad ulaziš u krivinu brže nego što ona dozvoljava, ili kad bi morao naglo da kočiš.

## Meni Više

Svaki red otvara svoj ekran:

- **Jezik**: izbor jezika.
- **Predložene rute**: gotove, odobrene deonice. Izbor otvara deonicu: gore su tvoji rezultati, a ispod tabela svih vremena svih vozača (ili samo najbolje po vozaču).
- **Mapa**: tamna mapa · režim performansi (mreža umesto mape, štedi bateriju) · 3D mapa u vožnji (uključena od početka: mapa je nagnuta i okreće se sa autom, pa uvek vidiš put i boje krivina ispred sebe) · režim staze (samo beleške, ruta na crnoj podlozi, traka napretka i vreme, sve krupnije) · mape bez interneta.
- **Glas i zvuk**: glas, snimanje sopstvenog glasa, način čitanja, brzina, visina i jačina glasa, udaljenost, raskrsnice, brze krivine, bip, probni glas.
- **Krivine**: preciznost rute (razmak tačaka 3–10 m) i najveći radijus koji se još računa kao krivina (300–2000 m).
- **Udobna brzina**: za svaku jačinu (1–6) brzina kojom ti je udobno da je prođeš. Koristi se za upozorenje i simulaciju.
- **Najava krivina**: koliko metara ranije se krivina najavljuje, za svaki raspon brzine (ispod 30, 30–50, 50–90, 90–120, 120–150, preko 150 km/h).
- **Upozorenje na brzinu**: uključi/isključi i koliko km/h preko udobne brzine je dozvoljeno.
- **Štoperica**: štoperica, odbrojavanje, automatsko odbrojavanje, automatsko međuvreme.
- **Podaci o vožnji**: da li se računa i simulacija, brisanje statistike.
- **Ekran**: drži ekran upaljen.
- Na dnu menija Više piše **broj verzije**. Kad izađe nova, aplikacija je sama preuzme i osveži se.

## Statistika

Pređeni kilometri, najveća i prosečna brzina, vreme za volanom, završene rute, pročitane krivine, najduža ruta, i kartica **Vremena** sa najboljim vremenom za svaku rutu.

## Skala krivina

| Reč (SR / EN) | Broj | Radijus |
|---|---|---|
| brza / flat | 6 | 150–500 m |
| blaga / easy | 5 | 80–150 m |
| srednja / medium | 4 | 45–80 m |
| oštra / tight | 3 | 25–45 m |
| vrlo oštra / very tight | 2 | < 25 m |
| ukosnica / hairpin | 1 | okret ≥ 140° |
| devedeset / square | — | oko 90°, kratka |

Dodaci: duga, zatvara se, otvara se, pažnja (oštra krivina posle dugog pravca), raskrsnica, kružni tok + izlaz, „pa“ za krivine koje idu jedna za drugom.

## Fajlovi

- `public/` je sama aplikacija; `netlify/functions/api.mjs` je server (profili, deonice, tabele); `netlify/database/migrations/` su tabele u bazi.
- `public/stages.js`: meni Deonice, prijava, profil, tabela.
- `pacenotes.js`: prepoznavanje krivina (radijus, ugao, klasifikacija). Pragovi su u `DEFAULTS` i u funkciji `analyze`.
- `i18n.js`: jezici. Novi jezik dodaješ tako što kopiraš jedan blok i prevedeš ga.
- `voice.js`: izbor glasa, snimanje i puštanje sopstvenog glasa.
- `public/voices/sr/` i `public/voices/en/`: snimci AI glasa, jedan mp3 po reči (ime fajla je ključ iz `i18n.js`); `public/voices/voices.json` je spisak snimaka po jezicima.
- `ui.js`: ikonice, strelice krivina, donji meni i kretanje između ekrana. `privacy.js`: politika privatnosti na 6 jezika.
- `app.js`: mapa, rute, GPS, govor.
- `sw.js` + `manifest.webmanifest`: instalacija na telefon i rad bez interneta.

## Ograničenja ove verzije

- Tokom vožnje aplikacija mora da bude otvorena na ekranu. Ekran se sam drži upaljenim. Web aplikacija ne može da prati GPS u pozadini; za to treba prava Android/iOS aplikacija (sledeći korak, npr. preko Capacitor-a).
- Krivine se računaju iz OpenStreetMap geometrije puta. Ona je uglavnom dobra, ali nije savršena, pa beleške treba proveriti na poznatom putu.
- Mapa (OpenStreetMap) i rute (OSRM demo server) su besplatni servisi za probu. Za javno objavljivanje sa mnogo korisnika treba sopstveni ili plaćeni servis za mape i rute.
- Glas zavisi od telefona. Ako nema srpskog glasa, koristi se hrvatski, a ako nema ni njega, podrazumevani glas. Instaliraš ga u: Podešavanja → Pretvaranje teksta u govor.
- Ovo je samo pomoćno sredstvo. Uvek prati put, znakove i propise.
