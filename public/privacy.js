/* Rally co-driver — politika privatnosti na 6 jezika.
 * NACRT: opisuje samo ono što aplikacija stvarno čuva i šalje. Pri svakoj izmeni podataka ili servisa izmeni i ovaj tekst.
 * CONTACT: javni email aplikacije (lični email ne ide ovde, repozitorijum je javan). */
(function (root) {
  'use strict';
  var CONTACT = 'rallycodriver.info@gmail.com';
  var P = {
    sr: { date: 'Poslednja izmena: 27. 12. 2026.', s: [
      ['Lokacija', 'Aplikacija koristi GPS telefona da pokaže gde si i da najavi krivine. Tokom vožnje se položaj obrađuje na telefonu i ne šalje se na naš server. Kad snimiš rutu vožnjom, linija puta ostaje na telefonu dok je sam ne pošalješ kao predlog deonice.'],
      ['Šta ostaje na telefonu', 'Podešavanja, sačuvane rute i beleške, „Moja vremena“, statistika, snimci tvog glasa, delovi mape koje si gledao i vremena deonica koja čekaju slanje. To brišeš u aplikaciji ili brisanjem njenih podataka u telefonu.'],
      ['Nalog', 'Nalog nije obavezan. Ako ga napraviš, servis Netlify Identity čuva tvoj email i lozinku u zaštićenom obliku. Ako se prijaviš preko Google-a, dobijamo tvoje ime i email. U našoj bazi čuvamo ime vozača i auto koje sam upišeš.'],
      ['Vremena na deonicama', 'Kad si prijavljen i odvezeš deonicu, na server šaljemo deonicu, vreme, prosečnu i najveću brzinu, podatak o preranom startu i datum. Ime vozača, auto, vreme, prosečna brzina i datum su javni. Najveću brzinu u aplikaciji vidiš samo ti.'],
      ['Predlozi deonica', 'Predlog sadrži naziv, opis i liniju puta. Kad ga pošalješ, naziv, opis, vrsta, ciljna brzina, dužina i tvoje ime vozača stižu administratoru mailom, preko servisa Resend. Kad ga administrator odobri, deonica je javna. Zato nemoj da počinješ predloženu rutu ispred svoje kuće.'],
      ['Spoljni servisi', 'Ovi servisi dobijaju tvoju IP adresu i ono što je navedeno. OpenStreetMap: koje delove mape gledaš. OSRM: tačke rute koju praviš. Nominatim: tekst pretrage i okvirni deo mape. Netlify: hosting, nalozi i baza. Google: samo ako se prijaviš preko njega. Ako koristiš glas telefona, telefon može tekst najave da pošalje proizvođaču tog glasa.'],
      ['Reklame i praćenje', 'Aplikacija nema reklame ni alate za praćenje korisnika.'],
      ['Brisanje', 'U Više, Account, Delete account trajno brišeš profil, vremena na tabelama, neodobrene predloge i nalog. Odobrene deonice ostaju, bez tvog imena. Podaci na telefonu ostaju dok ih sam ne obrišeš.'],
      ['Kontakt', 'Za pitanja, ispravku ili brisanje podataka piši na: {c}']
    ] },
    en: { date: 'Last changed: 27 December 2026', s: [
      ['Location', "The app uses your phone's GPS to show where you are and to call corners. While you drive, your position is processed on the phone and is not sent to our server. When you record a route by driving, the line stays on the phone until you send it yourself as a stage proposal."],
      ['What stays on the phone', 'Settings, saved routes and notes, “My times”, statistics, recordings of your voice, map areas you have viewed and stage times waiting to be sent. You delete these in the app or by clearing its data on the phone.'],
      ['Account', 'An account is optional. If you create one, the Netlify Identity service stores your email and your password in protected form. If you sign in with Google, we receive your name and email. Our database stores the driver name and car you enter.'],
      ['Stage times', 'When you are signed in and drive a stage, we send the stage, your time, average and top speed, whether you jumped the start, and the date to our server. Driver name, car, time, average speed and date are public. Only you see your top speed in the app.'],
      ['Stage proposals', 'A proposal contains a name, a description and the route line. When you send it, the name, description, type, target speed, length and your driver name are emailed to the administrator through the Resend service. Once approved, the stage is public. So do not start a proposed route in front of your home.'],
      ['External services', "These services receive your IP address and what is listed here. OpenStreetMap: which map areas you view. OSRM: the points of the route you make. Nominatim: your search text and the rough map area. Netlify: hosting, accounts and database. Google: only if you sign in with it. If you use the phone's own voice, the phone may send the text of a call to that voice's maker."],
      ['Ads and tracking', 'The app has no ads and no user tracking tools.'],
      ['Deletion', 'In More, Account, Delete account you permanently delete your profile, leaderboard times, unapproved proposals and the account. Approved stages stay, without your name. Data on the phone stays until you delete it.'],
      ['Contact', 'For questions, corrections or deletion of your data, write to: {c}']
    ] },
    de: { date: 'Letzte Änderung: 27. Dezember 2026', s: [
      ['Standort', 'Die App nutzt das GPS deines Telefons, um deine Position zu zeigen und Kurven anzusagen. Während der Fahrt wird die Position auf dem Telefon verarbeitet und nicht an unseren Server gesendet. Wenn du eine Strecke beim Fahren aufnimmst, bleibt die Linie auf dem Telefon, bis du sie selbst als Etappe vorschlägst.'],
      ['Was auf dem Telefon bleibt', 'Einstellungen, gespeicherte Strecken und Notizen, „Meine Zeiten“, Statistik, Aufnahmen deiner Stimme, angesehene Kartenbereiche und Etappenzeiten, die noch gesendet werden. Du löschst sie in der App oder über die App-Daten des Telefons.'],
      ['Konto', 'Ein Konto ist freiwillig. Wenn du eines erstellst, speichert der Dienst Netlify Identity deine E-Mail und dein Passwort in geschützter Form. Bei der Anmeldung mit Google erhalten wir deinen Namen und deine E-Mail. In unserer Datenbank stehen der Fahrername und das Auto, die du einträgst.'],
      ['Etappenzeiten', 'Wenn du angemeldet eine Etappe fährst, senden wir Etappe, Zeit, Durchschnitts- und Höchstgeschwindigkeit, Frühstart und Datum an unseren Server. Fahrername, Auto, Zeit, Durchschnittsgeschwindigkeit und Datum sind öffentlich. Deine Höchstgeschwindigkeit siehst in der App nur du.'],
      ['Etappenvorschläge', 'Ein Vorschlag enthält Name, Beschreibung und Streckenlinie. Beim Absenden gehen Name, Beschreibung, Art, Zieltempo, Länge und dein Fahrername per E-Mail über den Dienst Resend an den Administrator. Nach der Freigabe ist die Etappe öffentlich. Beginne eine vorgeschlagene Strecke deshalb nicht vor deiner Haustür.'],
      ['Externe Dienste', 'Diese Dienste erhalten deine IP-Adresse und das hier Genannte. OpenStreetMap: welche Kartenbereiche du ansiehst. OSRM: die Punkte deiner Strecke. Nominatim: deinen Suchtext und den ungefähren Kartenbereich. Netlify: Hosting, Konten und Datenbank. Google: nur wenn du dich damit anmeldest. Wenn du die Stimme des Telefons nutzt, kann das Telefon den Ansagetext an deren Anbieter senden.'],
      ['Werbung und Tracking', 'Die App enthält keine Werbung und keine Werkzeuge zur Nutzerverfolgung.'],
      ['Löschung', 'Unter Mehr, Konto, Konto löschen löschst du dauerhaft Profil, Zeiten in den Tabellen, nicht freigegebene Vorschläge und das Konto. Freigegebene Etappen bleiben ohne deinen Namen. Daten auf dem Telefon bleiben, bis du sie löschst.'],
      ['Kontakt', 'Bei Fragen, zur Berichtigung oder Löschung deiner Daten schreibe an: {c}']
    ] },
    it: { date: 'Ultima modifica: 27 dicembre 2026', s: [
      ['Posizione', "L'app usa il GPS del telefono per mostrare dove sei e annunciare le curve. Durante la guida la posizione viene elaborata sul telefono e non viene inviata al nostro server. Quando registri un percorso guidando, la linea resta sul telefono finché non la invii tu come proposta di prova."],
      ['Cosa resta sul telefono', 'Impostazioni, percorsi salvati e note, “I miei tempi”, statistiche, registrazioni della tua voce, zone della mappa già viste e tempi delle prove in attesa di invio. Li elimini nell’app o cancellando i suoi dati dal telefono.'],
      ['Account', "L'account è facoltativo. Se lo crei, il servizio Netlify Identity conserva la tua email e la password in forma protetta. Se accedi con Google, riceviamo nome ed email. Nel nostro database conserviamo il nome pilota e l'auto che inserisci."],
      ['Tempi delle prove', 'Quando sei connesso e percorri una prova, inviamo al server la prova, il tempo, la velocità media e massima, l’eventuale falsa partenza e la data. Nome pilota, auto, tempo, velocità media e data sono pubblici. La velocità massima nell’app la vedi solo tu.'],
      ['Proposte di prove', 'Una proposta contiene nome, descrizione e linea del percorso. Quando la invii, nome, descrizione, tipo, velocità obiettivo, lunghezza e il tuo nome pilota arrivano all’amministratore via email tramite il servizio Resend. Dopo l’approvazione la prova è pubblica. Per questo non iniziare un percorso proposto davanti a casa tua.'],
      ['Servizi esterni', 'Questi servizi ricevono il tuo indirizzo IP e quanto indicato. OpenStreetMap: quali zone della mappa guardi. OSRM: i punti del percorso che crei. Nominatim: il testo cercato e la zona approssimativa della mappa. Netlify: hosting, account e database. Google: solo se lo usi per accedere. Se usi la voce del telefono, il telefono può inviare il testo dell’annuncio a chi fornisce quella voce.'],
      ['Pubblicità e tracciamento', "L'app non contiene pubblicità né strumenti per tracciare gli utenti."],
      ['Eliminazione', 'In Altro, Account, Elimina account elimini per sempre il profilo, i tempi nelle classifiche, le proposte non approvate e l’account. Le prove approvate restano senza il tuo nome. I dati sul telefono restano finché non li elimini.'],
      ['Contatto', 'Per domande, correzioni o eliminazione dei dati scrivi a: {c}']
    ] },
    es: { date: 'Última modificación: 27 de diciembre de 2026', s: [
      ['Ubicación', 'La aplicación usa el GPS del teléfono para mostrar dónde estás y anunciar las curvas. Mientras conduces, la posición se procesa en el teléfono y no se envía a nuestro servidor. Cuando grabas una ruta conduciendo, la línea se queda en el teléfono hasta que tú la envías como propuesta de tramo.'],
      ['Qué se queda en el teléfono', 'Ajustes, rutas guardadas y notas, «Mis tiempos», estadísticas, grabaciones de tu voz, zonas del mapa que has visto y tiempos de tramos pendientes de enviar. Se borran en la aplicación o eliminando sus datos en el teléfono.'],
      ['Cuenta', 'La cuenta es opcional. Si la creas, el servicio Netlify Identity guarda tu correo y tu contraseña de forma protegida. Si entras con Google, recibimos tu nombre y tu correo. En nuestra base de datos guardamos el nombre del piloto y el coche que escribas.'],
      ['Tiempos de los tramos', 'Si has iniciado sesión y conduces un tramo, enviamos al servidor el tramo, el tiempo, la velocidad media y máxima, si hubo salida anticipada y la fecha. El nombre del piloto, el coche, el tiempo, la velocidad media y la fecha son públicos. En la aplicación, tu velocidad máxima solo la ves tú.'],
      ['Propuestas de tramos', 'Una propuesta contiene nombre, descripción y la línea de la ruta. Al enviarla, el nombre, la descripción, el tipo, la velocidad objetivo, la longitud y tu nombre de piloto llegan al administrador por correo a través del servicio Resend. Una vez aprobada, el tramo es público. Por eso, no empieces una ruta propuesta delante de tu casa.'],
      ['Servicios externos', 'Estos servicios reciben tu dirección IP y lo que se indica. OpenStreetMap: qué zonas del mapa ves. OSRM: los puntos de la ruta que creas. Nominatim: el texto de búsqueda y la zona aproximada del mapa. Netlify: alojamiento, cuentas y base de datos. Google: solo si entras con él. Si usas la voz del teléfono, este puede enviar el texto del aviso al proveedor de esa voz.'],
      ['Publicidad y seguimiento', 'La aplicación no tiene publicidad ni herramientas para seguir a los usuarios.'],
      ['Eliminación', 'En Más, Cuenta, Eliminar cuenta borras para siempre el perfil, los tiempos de las tablas, las propuestas no aprobadas y la cuenta. Los tramos aprobados se quedan sin tu nombre. Los datos del teléfono siguen ahí hasta que los borres.'],
      ['Contacto', 'Para preguntas, correcciones o eliminación de datos, escribe a: {c}']
    ] },
    fr: { date: 'Dernière modification : 27 décembre 2026', s: [
      ['Position', "L'application utilise le GPS du téléphone pour montrer où vous êtes et annoncer les virages. Pendant la conduite, la position est traitée sur le téléphone et n'est pas envoyée à notre serveur. Quand vous enregistrez un itinéraire en roulant, le tracé reste sur le téléphone jusqu'à ce que vous l'envoyiez vous-même comme proposition de spéciale."],
      ['Ce qui reste sur le téléphone', "Réglages, itinéraires enregistrés et notes, « Mes temps », statistiques, enregistrements de votre voix, zones de carte consultées et temps de spéciales en attente d'envoi. Vous les supprimez dans l'application ou en effaçant ses données sur le téléphone."],
      ['Compte', "Le compte est facultatif. Si vous en créez un, le service Netlify Identity conserve votre e-mail et votre mot de passe sous forme protégée. Si vous vous connectez avec Google, nous recevons votre nom et votre e-mail. Notre base conserve le nom du pilote et la voiture que vous saisissez."],
      ['Temps des spéciales', "Si vous êtes connecté et parcourez une spéciale, nous envoyons au serveur la spéciale, le temps, les vitesses moyenne et maximale, un éventuel faux départ et la date. Nom du pilote, voiture, temps, vitesse moyenne et date sont publics. Dans l'application, vous seul voyez votre vitesse maximale."],
      ['Propositions de spéciales', "Une proposition contient un nom, une description et le tracé. Quand vous l'envoyez, le nom, la description, le type, la vitesse cible, la longueur et votre nom de pilote sont transmis à l'administrateur par e-mail via le service Resend. Une fois approuvée, la spéciale est publique. Ne commencez donc pas un itinéraire proposé devant chez vous."],
      ['Services externes', "Ces services reçoivent votre adresse IP et ce qui est indiqué. OpenStreetMap : les zones de carte consultées. OSRM : les points de l'itinéraire que vous créez. Nominatim : le texte recherché et la zone approximative de la carte. Netlify : hébergement, comptes et base de données. Google : seulement si vous vous connectez avec. Si vous utilisez la voix du téléphone, celui-ci peut envoyer le texte de l'annonce au fournisseur de cette voix."],
      ['Publicité et suivi', "L'application ne contient ni publicité ni outil de suivi des utilisateurs."],
      ['Suppression', "Dans Plus, Compte, Supprimer le compte, vous supprimez définitivement le profil, les temps des classements, les propositions non approuvées et le compte. Les spéciales approuvées restent sans votre nom. Les données du téléphone restent jusqu'à ce que vous les supprimiez."],
      ['Contact', 'Pour une question, une correction ou la suppression de vos données, écrivez à : {c}']
    ] }
  };
  root.privacyHtml = function (lang, esc) {
    var p = P[lang] || P.en;
    var c = '<a href="mailto:' + esc(CONTACT) + '">' + esc(CONTACT) + '</a>';
    return '<p class="tip">' + esc(p.date) + '</p>' + p.s.map(function (x) { return '<section><h2>' + esc(x[0]) + '</h2><p>' + esc(x[1]).replace('{c}', c) + '</p></section>'; }).join('');
  };
})(window);
