/* Suvozač — jezici.
 * Svaka beleška se pravi kao niz "tokena" (reči). Od tokena se pravi tekst za sintetički glas,
 * a ako je uključen "Moj snimljeni glas", svaki token se pušta kao zaseban snimak.
 * Novi jezik: kopiraj jedan blok iz LANGS i prevedi vrednosti. */
(function (root) {
  'use strict';

  var LANGS = {
    sr: {
      name: 'Srpski', voice: ['sr', 'hr', 'bs'], dirFirst: false,
      sev: { 6: 'brza', 5: 'blaga', 4: 'srednja', 3: 'oštra', 2: 'vrlo oštra' },
      hairpin: 'ukosnica', square: 'devedeset', L: 'levo', R: 'desno',
      long: 'duga', tightens: 'zatvara se', opens: 'otvara se', caution: 'pažnja', into: 'pa',
      junction: 'raskrsnica', keepL: 'drži levo', keepR: 'drži desno', roundabout: 'kružni tok', exit: 'izlaz',
      finish: 'cilj', offRoute: 'van rute', backOn: 'ponovo na ruti', ready: 'Spremni. Krećemo.',
      slow: 'uspori', split: 'međuvreme', plus: 'plus', minus: 'minus',
      hz: { pothole: 'rupa', gravel: 'šljunak', crest: 'prevoj', bump: 'grba', narrow: 'suženje', bridge: 'most', dontcut: 'ne seci', slippery: 'klizavo' },
      ui: {
        search: 'Pretraži mesto ili adresu', tapA: 'Dodirni mapu da postaviš start (A)', tapB: 'Dodirni mapu da postaviš cilj (B)',
        tapVia: 'Dodirni mapu da dodaš prolaznu tačku', dragHint: 'Prevuci tačke ili dodaj prolaznu tačku da izabereš put.',
        routing: 'Računam rutu…', routeErr: 'Ruta nije pronađena. Proveri internet ili pomeri tačke.',
        km: 'km', curves: 'krivina', addVia: '+\u00a0Prolazna tačka', cancel: 'Otkaži', clear: 'Obriši sve',
        drive: 'Vozi', simulate: 'Simulacija', stop: 'Stop', repeat: 'Ponovi', mute: 'Utišaj', unmute: 'Uključi zvuk',
        save: 'Sačuvaj', saved: 'Moje rute', noSaved: 'Nema sačuvanih ruta.', routeName: 'Naziv rute', del: 'Obriši', load: 'Učitaj',
        settings: 'Podešavanja', language: 'Jezik', notation: 'Način čitanja', words: 'Rečima (blaga, oštra…)', numbers: 'Brojevima (desno 4)',
        lead: 'Najava unapred (sekundi)', rate: 'Brzina govora', skipFlat: 'Ne čitaj brze (6) krivine', notes: 'Beleške', alt: 'Put',
        noVoice: 'Telefon nema glas za ovaj jezik — koristi se podrazumevani. Instaliraj ga u podešavanjima telefona (Pretvaranje teksta u govor).',
        gpsWait: 'Čekam GPS signal…', gpsErr: 'GPS nije dostupan. Dozvoli aplikaciji pristup lokaciji.',
        simSpeed: 'Brzina simulacije', test: 'Probaj glas', close: 'Zatvori', setA: 'Start', setB: 'Cilj', then: 'Zatim',
        safety: 'Pomoćno sredstvo. Uvek prati put, znakove i propise.', noResults: 'Nema rezultata.', finishIn: 'do cilja', savedOk: 'Ruta je sačuvana.',
        legend: 'Boje: zelena brza/blaga · žuta srednja · narandžasta oštra · crvena vrlo oštra/ukosnica · plava kružni tok · ljubičasta napomena',
        chooseLang: 'Izaberi jezik', secVoice: 'Glas', secNotes: 'Beleške', secTimer: 'Štoperica', secScreen: 'Ekran',
        volume: 'Jačina glasa', sayDist: 'Čitaj udaljenost do krivine', sayJunctions: 'Čitaj raskrsnice i kružne tokove',
        timerOn: 'Štoperica od A do B', countdownOn: 'Odbrojavanje na startu (READY, 3, 2, 1, GO)', autoCountdown: 'Odbrojavanje kreće samo kad staneš na A',
        beeps: 'Zvučni signali (bip)', keepAwake: 'Drži ekran upaljen tokom vožnje', reset: 'Vrati podrazumevano',
        time: 'Vreme', goToStart: 'Dođi do tačke A da bi štoperica krenula', atStart: 'Na startu', startCountdown: 'Kreni odbrojavanje',
        holdStill: 'Stani — odbrojavanje kreće za {n} s', goWhenMove: 'Vreme kreće čim kreneš', jump: 'Prerani start!', best: 'Najbolje',
        newRecord: 'Novi rekord!', min: 'minuta', min1: 'minut', sec: 'sekundi',
        addHazard: '+\u00a0Napomena', addSplit: '+\u00a0Međuvreme', history: 'Istorija', tapHazard: 'Dodirni rutu na mestu napomene',
        tapSplit: 'Dodirni rutu gde želiš međuvreme. Dodir na oznaku M ga briše.', notOnRoute: 'Dodirni bliže ruti.',
        editNote: 'Izmeni belešku', newNote: 'Nova napomena', type: 'Vrsta', direction: 'Smer', left: 'Levo', right: 'Desno',
        customText: 'Tvoj tekst (čita ga sintetički glas)', custom: 'Svoj tekst', curveType: 'Krivina', hazardType: 'Napomena',
        editsReset: 'Ruta je promenjena — ručne izmene beleški su poništene.', edited: 'izmenjeno',
        recordRoute: 'Snimi rutu vožnjom', recording: 'Snimam rutu', recHint: 'Vozi polako put koji želiš. Na kraju pritisni Završi.',
        recFinish: 'Završi', recTooShort: 'Snimak je prekratak.', recPts: 'tačaka', recorded: 'Snimljena ruta',
        splitLbl: 'Međuvreme', autoSplit: 'Automatsko međuvreme na pola rute', noRuns: 'Još nema vožnji na ovoj ruti.', avg: 'prosek',
        clearHistory: 'Obriši istoriju', jumpTag: 'prerani start', secSpeed: 'Upozorenje na brzinu', speedWarn: 'Upozori kad ulaziš prebrzo u krivinu',
        warnOff: 'Isključeno', warnCalm: 'Mirna vožnja', warnSport: 'Sportska vožnja',
        voiceSel: 'Glas', voiceAuto: 'Automatski (najbolji dostupni)', voiceAi: 'AI glas (ugrađeni)', voiceMine: 'Moj snimljeni glas', pitch: 'Visina glasa',
        myVoice: 'Snimi svoj glas', myVoiceHint: 'Snimi svaku reč jednom. Aplikacija ih spaja u rečenice i zvuči kao pravi suvozač. Dodirni Snimi, izgovori reč jasno i brzo, pa dodirni Stop.',
        rec: 'Snimi', play: 'Pusti', recordedCount: 'snimljeno', micErr: 'Mikrofon nije dostupan. Dozvoli aplikaciji pristup mikrofonu.',
        missingClips: 'Nedostaje {n} snimaka — za te rečenice koristi se sintetički glas.',
        voiceTip: 'Savet: na Androidu u podešavanjima telefona (Pretvaranje teksta u govor) izaberi Google i preuzmi glas visokog kvaliteta.',
        grpDist: 'Udaljenosti', grpNum: 'Brojevi', grpCurve: 'Krivine', grpWords: 'Ostale reči', grpHz: 'Napomene'
      }
    },
    en: {
      name: 'English', voice: ['en'], dirFirst: false,
      sev: { 6: 'flat', 5: 'easy', 4: 'medium', 3: 'tight', 2: 'very tight' },
      hairpin: 'hairpin', square: 'square', L: 'left', R: 'right',
      long: 'long', tightens: 'tightens', opens: 'opens', caution: 'caution', into: 'into',
      junction: 'junction', keepL: 'keep left', keepR: 'keep right', roundabout: 'roundabout', exit: 'exit',
      finish: 'finish', offRoute: 'off route', backOn: 'back on route', ready: "Ready. Let's go.",
      slow: 'slow down', split: 'split', plus: 'plus', minus: 'minus',
      hz: { pothole: 'pothole', gravel: 'gravel', crest: 'crest', bump: 'bump', narrow: 'narrows', bridge: 'bridge', dontcut: "don't cut", slippery: 'slippery' },
      ui: {
        search: 'Search a place or address', tapA: 'Tap the map to set the start (A)', tapB: 'Tap the map to set the finish (B)',
        tapVia: 'Tap the map to add a via point', dragHint: 'Drag the points or add a via point to choose your road.',
        routing: 'Calculating route…', routeErr: 'No route found. Check your connection or move the points.',
        km: 'km', curves: 'corners', addVia: '+\u00a0Via point', cancel: 'Cancel', clear: 'Clear all',
        drive: 'Drive', simulate: 'Simulate', stop: 'Stop', repeat: 'Repeat', mute: 'Mute', unmute: 'Unmute',
        save: 'Save', saved: 'My routes', noSaved: 'No saved routes.', routeName: 'Route name', del: 'Delete', load: 'Load',
        settings: 'Settings', language: 'Language', notation: 'Call style', words: 'Words (easy, tight…)', numbers: 'Numbers (right 4)',
        lead: 'Call ahead (seconds)', rate: 'Speech rate', skipFlat: "Don't call flat (6) corners", notes: 'Pace notes', alt: 'Road',
        noVoice: 'No voice for this language on this phone — using the default. Install one in the phone settings (Text-to-speech).',
        gpsWait: 'Waiting for GPS…', gpsErr: 'GPS unavailable. Allow the app to use your location.',
        simSpeed: 'Simulation speed', test: 'Test voice', close: 'Close', setA: 'Start', setB: 'Finish', then: 'Then',
        safety: 'Driving aid only. Always watch the road, signs and the law.', noResults: 'No results.', finishIn: 'to finish', savedOk: 'Route saved.',
        legend: 'Colours: green flat/easy · yellow medium · orange tight · red very tight/hairpin · blue roundabout · purple note',
        chooseLang: 'Choose language', secVoice: 'Voice', secNotes: 'Pace notes', secTimer: 'Stopwatch', secScreen: 'Screen',
        volume: 'Voice volume', sayDist: 'Call the distance to the corner', sayJunctions: 'Call junctions and roundabouts',
        timerOn: 'Stopwatch from A to B', countdownOn: 'Start countdown (READY, 3, 2, 1, GO)', autoCountdown: 'Countdown starts by itself when you stop at A',
        beeps: 'Beeps', keepAwake: 'Keep the screen on while driving', reset: 'Restore defaults',
        time: 'Time', goToStart: 'Go to point A to start the stopwatch', atStart: 'At the start', startCountdown: 'Start countdown',
        holdStill: 'Hold still — countdown in {n} s', goWhenMove: 'Time starts as soon as you move', jump: 'Jump start!', best: 'Best',
        newRecord: 'New record!', min: 'minutes', min1: 'minute', sec: 'seconds',
        addHazard: '+\u00a0Note', addSplit: '+\u00a0Split', history: 'History', tapHazard: 'Tap the route where the note goes',
        tapSplit: 'Tap the route where you want a split. Tap an M marker to remove it.', notOnRoute: 'Tap closer to the route.',
        editNote: 'Edit note', newNote: 'New note', type: 'Type', direction: 'Direction', left: 'Left', right: 'Right',
        customText: 'Your text (read by the synthetic voice)', custom: 'Your own text', curveType: 'Corner', hazardType: 'Note',
        editsReset: 'Route changed — manual note edits were reset.', edited: 'edited',
        recordRoute: 'Record route by driving', recording: 'Recording route', recHint: 'Drive the road slowly. Press Finish at the end.',
        recFinish: 'Finish', recTooShort: 'Recording is too short.', recPts: 'points', recorded: 'Recorded route',
        splitLbl: 'Split', autoSplit: 'Automatic split at half distance', noRuns: 'No runs on this route yet.', avg: 'avg',
        clearHistory: 'Clear history', jumpTag: 'jump start', secSpeed: 'Speed warning', speedWarn: 'Warn when entering a corner too fast',
        warnOff: 'Off', warnCalm: 'Relaxed', warnSport: 'Sporty',
        voiceSel: 'Voice', voiceAuto: 'Automatic (best available)', voiceAi: 'AI voice (built-in)', voiceMine: 'My recorded voice', pitch: 'Voice pitch',
        myVoice: 'Record your voice', myVoiceHint: 'Record each word once. The app joins them into calls, like a real co-driver. Tap Record, say the word clearly and quickly, then tap Stop.',
        rec: 'Record', play: 'Play', recordedCount: 'recorded', micErr: 'Microphone unavailable. Allow the app to use the microphone.',
        missingClips: '{n} recordings missing — those calls use the synthetic voice.',
        voiceTip: 'Tip: on Android, in the phone settings (Text-to-speech) choose Google and download a high-quality voice.',
        grpDist: 'Distances', grpNum: 'Numbers', grpCurve: 'Corners', grpWords: 'Other words', grpHz: 'Notes'
      }
    },
    de: {
      name: 'Deutsch', voice: ['de'], dirFirst: false,
      sev: { 6: 'schnell', 5: 'leicht', 4: 'mittel', 3: 'eng', 2: 'sehr eng' },
      hairpin: 'Haarnadel', square: 'neunzig', L: 'links', R: 'rechts',
      long: 'lang', tightens: 'zieht zu', opens: 'öffnet', caution: 'Achtung', into: 'dann',
      junction: 'Kreuzung', keepL: 'links halten', keepR: 'rechts halten', roundabout: 'Kreisverkehr', exit: 'Ausfahrt',
      finish: 'Ziel', offRoute: 'Route verlassen', backOn: 'zurück auf der Route', ready: "Bereit. Los geht's.",
      slow: 'langsamer', split: 'Zwischenzeit', plus: 'plus', minus: 'minus',
      hz: { pothole: 'Schlagloch', gravel: 'Schotter', crest: 'Kuppe', bump: 'Bodenwelle', narrow: 'Engstelle', bridge: 'Brücke', dontcut: 'nicht schneiden', slippery: 'rutschig' },
      ui: {
        search: 'Ort oder Adresse suchen', tapA: 'Tippe auf die Karte für den Start (A)', tapB: 'Tippe auf die Karte für das Ziel (B)',
        tapVia: 'Tippe auf die Karte für einen Zwischenpunkt', dragHint: 'Punkte ziehen oder Zwischenpunkt setzen, um die Strecke zu wählen.',
        routing: 'Route wird berechnet…', routeErr: 'Keine Route gefunden. Verbindung prüfen oder Punkte verschieben.',
        km: 'km', curves: 'Kurven', addVia: '+\u00a0Zwischenpunkt', cancel: 'Abbrechen', clear: 'Alles löschen',
        drive: 'Fahren', simulate: 'Simulation', stop: 'Stopp', repeat: 'Wiederholen', mute: 'Stumm', unmute: 'Ton an',
        save: 'Speichern', saved: 'Meine Routen', noSaved: 'Keine gespeicherten Routen.', routeName: 'Routenname', del: 'Löschen', load: 'Laden',
        settings: 'Einstellungen', language: 'Sprache', notation: 'Ansage', words: 'Wörter (leicht, eng…)', numbers: 'Zahlen (rechts 4)',
        lead: 'Ansage im Voraus (Sekunden)', rate: 'Sprechtempo', skipFlat: 'Schnelle (6) Kurven nicht ansagen', notes: 'Aufschrieb', alt: 'Strecke',
        noVoice: 'Keine Stimme für diese Sprache — Standardstimme wird verwendet. In den Telefoneinstellungen (Text-in-Sprache) installierbar.',
        gpsWait: 'Warte auf GPS…', gpsErr: 'GPS nicht verfügbar. Standortzugriff erlauben.',
        simSpeed: 'Simulationstempo', test: 'Stimme testen', close: 'Schließen', setA: 'Start', setB: 'Ziel', then: 'Danach',
        safety: 'Nur eine Fahrhilfe. Immer auf Straße, Schilder und Regeln achten.', noResults: 'Keine Ergebnisse.', finishIn: 'bis zum Ziel', savedOk: 'Route gespeichert.',
        legend: 'Farben: grün schnell/leicht · gelb mittel · orange eng · rot sehr eng/Haarnadel · blau Kreisverkehr · lila Hinweis',
        chooseLang: 'Sprache wählen', secVoice: 'Stimme', secNotes: 'Aufschrieb', secTimer: 'Stoppuhr', secScreen: 'Bildschirm',
        volume: 'Lautstärke', sayDist: 'Entfernung zur Kurve ansagen', sayJunctions: 'Kreuzungen und Kreisverkehre ansagen',
        timerOn: 'Stoppuhr von A nach B', countdownOn: 'Start-Countdown (READY, 3, 2, 1, GO)', autoCountdown: 'Countdown startet automatisch, wenn du bei A stehst',
        beeps: 'Signaltöne', keepAwake: 'Bildschirm beim Fahren anlassen', reset: 'Standard wiederherstellen',
        time: 'Zeit', goToStart: 'Fahre zu Punkt A, um die Stoppuhr zu starten', atStart: 'Am Start', startCountdown: 'Countdown starten',
        holdStill: 'Stehen bleiben — Countdown in {n} s', goWhenMove: 'Die Zeit läuft, sobald du losfährst', jump: 'Frühstart!', best: 'Bestzeit',
        newRecord: 'Neuer Rekord!', min: 'Minuten', min1: 'Minute', sec: 'Sekunden',
        addHazard: '+\u00a0Hinweis', addSplit: '+\u00a0Zwischenzeit', history: 'Verlauf', tapHazard: 'Tippe auf die Route, wo der Hinweis hin soll',
        tapSplit: 'Tippe auf die Route für eine Zwischenzeit. Tippe auf ein M, um es zu entfernen.', notOnRoute: 'Tippe näher an die Route.',
        editNote: 'Notiz bearbeiten', newNote: 'Neuer Hinweis', type: 'Art', direction: 'Richtung', left: 'Links', right: 'Rechts',
        customText: 'Eigener Text (von der Computerstimme gelesen)', custom: 'Eigener Text', curveType: 'Kurve', hazardType: 'Hinweis',
        editsReset: 'Route geändert — manuelle Änderungen wurden zurückgesetzt.', edited: 'geändert',
        recordRoute: 'Route abfahren und aufzeichnen', recording: 'Route wird aufgezeichnet', recHint: 'Fahre die Strecke langsam ab. Am Ende auf Fertig tippen.',
        recFinish: 'Fertig', recTooShort: 'Aufzeichnung ist zu kurz.', recPts: 'Punkte', recorded: 'Aufgezeichnete Route',
        splitLbl: 'Zwischenzeit', autoSplit: 'Automatische Zwischenzeit bei halber Strecke', noRuns: 'Noch keine Fahrten auf dieser Route.', avg: 'Ø',
        clearHistory: 'Verlauf löschen', jumpTag: 'Frühstart', secSpeed: 'Tempowarnung', speedWarn: 'Warnen, wenn du zu schnell in eine Kurve fährst',
        warnOff: 'Aus', warnCalm: 'Ruhig', warnSport: 'Sportlich',
        voiceSel: 'Stimme', voiceAuto: 'Automatisch (beste verfügbare)', voiceAi: 'KI-Stimme (integriert)', voiceMine: 'Meine aufgenommene Stimme', pitch: 'Tonhöhe',
        myVoice: 'Eigene Stimme aufnehmen', myVoiceHint: 'Nimm jedes Wort einmal auf. Die App setzt sie zu Ansagen zusammen, wie ein echter Beifahrer. Tippe auf Aufnehmen, sprich das Wort klar und schnell, dann Stopp.',
        rec: 'Aufnehmen', play: 'Abspielen', recordedCount: 'aufgenommen', micErr: 'Mikrofon nicht verfügbar. Mikrofonzugriff erlauben.',
        missingClips: '{n} Aufnahmen fehlen — diese Ansagen nutzen die Computerstimme.',
        voiceTip: 'Tipp: Unter Android in den Telefoneinstellungen (Text-in-Sprache) Google wählen und eine hochwertige Stimme laden.',
        grpDist: 'Entfernungen', grpNum: 'Zahlen', grpCurve: 'Kurven', grpWords: 'Weitere Wörter', grpHz: 'Hinweise'
      }
    },
    it: {
      name: 'Italiano', voice: ['it'], dirFirst: true,
      sev: { 6: 'veloce', 5: 'facile', 4: 'media', 3: 'stretta', 2: 'molto stretta' },
      hairpin: 'tornante', square: 'novanta', L: 'sinistra', R: 'destra',
      long: 'lunga', tightens: 'chiude', opens: 'apre', caution: 'attenzione', into: 'poi',
      junction: 'incrocio', keepL: 'tieni la sinistra', keepR: 'tieni la destra', roundabout: 'rotatoria', exit: 'uscita',
      finish: 'arrivo', offRoute: 'fuori percorso', backOn: 'di nuovo sul percorso', ready: 'Pronti. Si parte.',
      slow: 'rallenta', split: 'intermedio', plus: 'più', minus: 'meno',
      hz: { pothole: 'buca', gravel: 'ghiaia', crest: 'dosso', bump: 'cunetta', narrow: 'restringimento', bridge: 'ponte', dontcut: 'non tagliare', slippery: 'scivoloso' },
      ui: {
        search: 'Cerca un luogo o un indirizzo', tapA: 'Tocca la mappa per la partenza (A)', tapB: "Tocca la mappa per l'arrivo (B)",
        tapVia: 'Tocca la mappa per un punto intermedio', dragHint: 'Trascina i punti o aggiungi un punto intermedio per scegliere la strada.',
        routing: 'Calcolo del percorso…', routeErr: 'Percorso non trovato. Controlla la connessione o sposta i punti.',
        km: 'km', curves: 'curve', addVia: '+\u00a0Punto intermedio', cancel: 'Annulla', clear: 'Cancella tutto',
        drive: 'Guida', simulate: 'Simulazione', stop: 'Stop', repeat: 'Ripeti', mute: 'Muto', unmute: 'Audio',
        save: 'Salva', saved: 'I miei percorsi', noSaved: 'Nessun percorso salvato.', routeName: 'Nome del percorso', del: 'Elimina', load: 'Carica',
        settings: 'Impostazioni', language: 'Lingua', notation: 'Stile delle note', words: 'Parole (facile, stretta…)', numbers: 'Numeri (destra 4)',
        lead: 'Anticipo (secondi)', rate: 'Velocità voce', skipFlat: 'Non leggere le curve veloci (6)', notes: 'Note', alt: 'Strada',
        noVoice: 'Nessuna voce per questa lingua — uso quella predefinita. Puoi installarla nelle impostazioni del telefono (Sintesi vocale).',
        gpsWait: 'In attesa del GPS…', gpsErr: "GPS non disponibile. Consenti all'app l'accesso alla posizione.",
        simSpeed: 'Velocità simulazione', test: 'Prova voce', close: 'Chiudi', setA: 'Partenza', setB: 'Arrivo', then: 'Poi',
        safety: 'Solo un aiuto alla guida. Guarda sempre la strada, i segnali e il codice.', noResults: 'Nessun risultato.', finishIn: "all'arrivo", savedOk: 'Percorso salvato.',
        legend: 'Colori: verde veloce/facile · giallo media · arancione stretta · rosso molto stretta/tornante · blu rotatoria · viola nota',
        chooseLang: 'Scegli la lingua', secVoice: 'Voce', secNotes: 'Note', secTimer: 'Cronometro', secScreen: 'Schermo',
        volume: 'Volume voce', sayDist: 'Leggi la distanza dalla curva', sayJunctions: 'Leggi incroci e rotatorie',
        timerOn: 'Cronometro da A a B', countdownOn: 'Conto alla rovescia (READY, 3, 2, 1, GO)', autoCountdown: 'Il conto parte da solo quando ti fermi in A',
        beeps: 'Segnali acustici', keepAwake: 'Schermo sempre acceso durante la guida', reset: 'Ripristina predefiniti',
        time: 'Tempo', goToStart: 'Vai al punto A per avviare il cronometro', atStart: 'Alla partenza', startCountdown: 'Avvia il conto',
        holdStill: 'Fermo — conto alla rovescia tra {n} s', goWhenMove: 'Il tempo parte appena ti muovi', jump: 'Partenza anticipata!', best: 'Migliore',
        newRecord: 'Nuovo record!', min: 'minuti', min1: 'minuto', sec: 'secondi',
        addHazard: '+\u00a0Nota', addSplit: '+\u00a0Intermedio', history: 'Storico', tapHazard: 'Tocca il percorso dove va la nota',
        tapSplit: 'Tocca il percorso per un intermedio. Tocca una M per rimuoverlo.', notOnRoute: 'Tocca più vicino al percorso.',
        editNote: 'Modifica nota', newNote: 'Nuova nota', type: 'Tipo', direction: 'Direzione', left: 'Sinistra', right: 'Destra',
        customText: 'Il tuo testo (letto dalla voce sintetica)', custom: 'Testo libero', curveType: 'Curva', hazardType: 'Nota',
        editsReset: 'Percorso cambiato — le modifiche manuali sono state annullate.', edited: 'modificata',
        recordRoute: 'Registra il percorso guidando', recording: 'Registrazione percorso', recHint: 'Percorri la strada lentamente. Alla fine tocca Fine.',
        recFinish: 'Fine', recTooShort: 'Registrazione troppo corta.', recPts: 'punti', recorded: 'Percorso registrato',
        splitLbl: 'Intermedio', autoSplit: 'Intermedio automatico a metà percorso', noRuns: 'Ancora nessuna prova su questo percorso.', avg: 'media',
        clearHistory: 'Cancella storico', jumpTag: 'partenza anticipata', secSpeed: 'Avviso velocità', speedWarn: 'Avvisa se entri troppo veloce in curva',
        warnOff: 'Spento', warnCalm: 'Tranquillo', warnSport: 'Sportivo',
        voiceSel: 'Voce', voiceAuto: 'Automatica (la migliore disponibile)', voiceAi: 'Voce IA (integrata)', voiceMine: 'La mia voce registrata', pitch: 'Tono della voce',
        myVoice: 'Registra la tua voce', myVoiceHint: "Registra ogni parola una volta. L'app le unisce come un vero navigatore. Tocca Registra, di' la parola in modo chiaro e veloce, poi Stop.",
        rec: 'Registra', play: 'Ascolta', recordedCount: 'registrate', micErr: "Microfono non disponibile. Consenti l'accesso al microfono.",
        missingClips: 'Mancano {n} registrazioni — per quelle note si usa la voce sintetica.',
        voiceTip: 'Consiglio: su Android, nelle impostazioni (Sintesi vocale) scegli Google e scarica una voce di alta qualità.',
        grpDist: 'Distanze', grpNum: 'Numeri', grpCurve: 'Curve', grpWords: 'Altre parole', grpHz: 'Note'
      }
    },
    es: {
      name: 'Español', voice: ['es'], dirFirst: true,
      sev: { 6: 'rápida', 5: 'suave', 4: 'media', 3: 'cerrada', 2: 'muy cerrada' },
      hairpin: 'horquilla', square: 'noventa', L: 'izquierda', R: 'derecha',
      long: 'larga', tightens: 'cierra', opens: 'abre', caution: 'cuidado', into: 'y',
      junction: 'cruce', keepL: 'mantente a la izquierda', keepR: 'mantente a la derecha', roundabout: 'rotonda', exit: 'salida',
      finish: 'meta', offRoute: 'fuera de ruta', backOn: 'de vuelta en la ruta', ready: 'Listos. Vamos.',
      slow: 'frena', split: 'parcial', plus: 'más', minus: 'menos',
      hz: { pothole: 'bache', gravel: 'grava', crest: 'rasante', bump: 'badén', narrow: 'estrechamiento', bridge: 'puente', dontcut: 'no cortar', slippery: 'resbaladizo' },
      ui: {
        search: 'Busca un lugar o dirección', tapA: 'Toca el mapa para fijar la salida (A)', tapB: 'Toca el mapa para fijar la meta (B)',
        tapVia: 'Toca el mapa para añadir un punto intermedio', dragHint: 'Arrastra los puntos o añade un punto intermedio para elegir la carretera.',
        routing: 'Calculando ruta…', routeErr: 'No se encontró ruta. Revisa la conexión o mueve los puntos.',
        km: 'km', curves: 'curvas', addVia: '+\u00a0Punto intermedio', cancel: 'Cancelar', clear: 'Borrar todo',
        drive: 'Conducir', simulate: 'Simulación', stop: 'Parar', repeat: 'Repetir', mute: 'Silenciar', unmute: 'Activar sonido',
        save: 'Guardar', saved: 'Mis rutas', noSaved: 'No hay rutas guardadas.', routeName: 'Nombre de la ruta', del: 'Borrar', load: 'Cargar',
        settings: 'Ajustes', language: 'Idioma', notation: 'Estilo de notas', words: 'Palabras (suave, cerrada…)', numbers: 'Números (derecha 4)',
        lead: 'Aviso anticipado (segundos)', rate: 'Velocidad de voz', skipFlat: 'No leer curvas rápidas (6)', notes: 'Notas', alt: 'Carretera',
        noVoice: 'No hay voz para este idioma — se usa la predeterminada. Puedes instalarla en los ajustes del teléfono (Texto a voz).',
        gpsWait: 'Esperando GPS…', gpsErr: 'GPS no disponible. Permite el acceso a la ubicación.',
        simSpeed: 'Velocidad de simulación', test: 'Probar voz', close: 'Cerrar', setA: 'Salida', setB: 'Meta', then: 'Después',
        safety: 'Solo es una ayuda. Mira siempre la carretera, las señales y las normas.', noResults: 'Sin resultados.', finishIn: 'a la meta', savedOk: 'Ruta guardada.',
        legend: 'Colores: verde rápida/suave · amarillo media · naranja cerrada · rojo muy cerrada/horquilla · azul rotonda · morado nota',
        chooseLang: 'Elige idioma', secVoice: 'Voz', secNotes: 'Notas', secTimer: 'Cronómetro', secScreen: 'Pantalla',
        volume: 'Volumen de voz', sayDist: 'Decir la distancia a la curva', sayJunctions: 'Avisar cruces y rotondas',
        timerOn: 'Cronómetro de A a B', countdownOn: 'Cuenta atrás de salida (READY, 3, 2, 1, GO)', autoCountdown: 'La cuenta empieza sola al detenerte en A',
        beeps: 'Pitidos', keepAwake: 'Mantener la pantalla encendida', reset: 'Restablecer',
        time: 'Tiempo', goToStart: 'Ve al punto A para iniciar el cronómetro', atStart: 'En la salida', startCountdown: 'Iniciar cuenta atrás',
        holdStill: 'Quieto — cuenta atrás en {n} s', goWhenMove: 'El tiempo empieza al moverte', jump: '¡Salida anticipada!', best: 'Mejor',
        newRecord: '¡Nuevo récord!', min: 'minutos', min1: 'minuto', sec: 'segundos',
        addHazard: '+\u00a0Nota', addSplit: '+\u00a0Parcial', history: 'Historial', tapHazard: 'Toca la ruta donde va la nota',
        tapSplit: 'Toca la ruta para un parcial. Toca una M para quitarlo.', notOnRoute: 'Toca más cerca de la ruta.',
        editNote: 'Editar nota', newNote: 'Nueva nota', type: 'Tipo', direction: 'Dirección', left: 'Izquierda', right: 'Derecha',
        customText: 'Tu texto (lo lee la voz sintética)', custom: 'Texto propio', curveType: 'Curva', hazardType: 'Nota',
        editsReset: 'La ruta cambió — se anularon los cambios manuales.', edited: 'editada',
        recordRoute: 'Grabar ruta conduciendo', recording: 'Grabando ruta', recHint: 'Conduce despacio por la carretera. Al final pulsa Terminar.',
        recFinish: 'Terminar', recTooShort: 'La grabación es demasiado corta.', recPts: 'puntos', recorded: 'Ruta grabada',
        splitLbl: 'Parcial', autoSplit: 'Parcial automático a mitad de ruta', noRuns: 'Aún no hay tiempos en esta ruta.', avg: 'media',
        clearHistory: 'Borrar historial', jumpTag: 'salida anticipada', secSpeed: 'Aviso de velocidad', speedWarn: 'Avisar si entras demasiado rápido en una curva',
        warnOff: 'Apagado', warnCalm: 'Tranquilo', warnSport: 'Deportivo',
        voiceSel: 'Voz', voiceAuto: 'Automática (la mejor disponible)', voiceAi: 'Voz IA (integrada)', voiceMine: 'Mi voz grabada', pitch: 'Tono de voz',
        myVoice: 'Graba tu voz', myVoiceHint: 'Graba cada palabra una vez. La app las une como un copiloto de verdad. Pulsa Grabar, di la palabra clara y rápida, y pulsa Parar.',
        rec: 'Grabar', play: 'Escuchar', recordedCount: 'grabadas', micErr: 'Micrófono no disponible. Permite el acceso al micrófono.',
        missingClips: 'Faltan {n} grabaciones — esas notas usan la voz sintética.',
        voiceTip: 'Consejo: en Android, en los ajustes (Texto a voz) elige Google y descarga una voz de alta calidad.',
        grpDist: 'Distancias', grpNum: 'Números', grpCurve: 'Curvas', grpWords: 'Otras palabras', grpHz: 'Notas'
      }
    },
    fr: {
      name: 'Français', voice: ['fr'], dirFirst: true,
      sev: { 6: 'rapide', 5: 'facile', 4: 'moyen', 3: 'serré', 2: 'très serré' },
      hairpin: 'épingle', square: 'équerre', L: 'gauche', R: 'droite',
      long: 'long', tightens: 'se referme', opens: "s'ouvre", caution: 'attention', into: 'puis',
      junction: 'carrefour', keepL: 'restez à gauche', keepR: 'restez à droite', roundabout: 'rond-point', exit: 'sortie',
      finish: 'arrivée', offRoute: 'hors itinéraire', backOn: "de retour sur l'itinéraire", ready: "Prêts. C'est parti.",
      slow: 'ralentis', split: 'intermédiaire', plus: 'plus', minus: 'moins',
      hz: { pothole: 'nid-de-poule', gravel: 'gravier', crest: 'sommet', bump: 'bosse', narrow: 'rétrécissement', bridge: 'pont', dontcut: 'ne coupe pas', slippery: 'glissant' },
      ui: {
        search: 'Chercher un lieu ou une adresse', tapA: 'Touchez la carte pour le départ (A)', tapB: "Touchez la carte pour l'arrivée (B)",
        tapVia: 'Touchez la carte pour ajouter un point de passage', dragHint: 'Déplacez les points ou ajoutez un point de passage pour choisir la route.',
        routing: "Calcul de l'itinéraire…", routeErr: 'Aucun itinéraire. Vérifiez la connexion ou déplacez les points.',
        km: 'km', curves: 'virages', addVia: '+\u00a0Point de passage', cancel: 'Annuler', clear: 'Tout effacer',
        drive: 'Rouler', simulate: 'Simulation', stop: 'Stop', repeat: 'Répéter', mute: 'Muet', unmute: 'Son',
        save: 'Enregistrer', saved: 'Mes itinéraires', noSaved: 'Aucun itinéraire enregistré.', routeName: "Nom de l'itinéraire", del: 'Supprimer', load: 'Charger',
        settings: 'Réglages', language: 'Langue', notation: 'Style des notes', words: 'Mots (facile, serré…)', numbers: 'Chiffres (droite 4)',
        lead: "Annonce à l'avance (secondes)", rate: 'Vitesse de la voix', skipFlat: 'Ne pas annoncer les virages rapides (6)', notes: 'Notes', alt: 'Route',
        noVoice: 'Pas de voix pour cette langue — voix par défaut utilisée. Installable dans les réglages du téléphone (Synthèse vocale).',
        gpsWait: 'En attente du GPS…', gpsErr: "GPS indisponible. Autorisez l'accès à la position.",
        simSpeed: 'Vitesse de simulation', test: 'Tester la voix', close: 'Fermer', setA: 'Départ', setB: 'Arrivée', then: 'Ensuite',
        safety: 'Simple aide à la conduite. Regardez toujours la route, les panneaux et le code.', noResults: 'Aucun résultat.', finishIn: "jusqu'à l'arrivée", savedOk: 'Itinéraire enregistré.',
        legend: 'Couleurs : vert rapide/facile · jaune moyen · orange serré · rouge très serré/épingle · bleu rond-point · violet note',
        chooseLang: 'Choisir la langue', secVoice: 'Voix', secNotes: 'Notes', secTimer: 'Chronomètre', secScreen: 'Écran',
        volume: 'Volume de la voix', sayDist: 'Annoncer la distance au virage', sayJunctions: 'Annoncer carrefours et ronds-points',
        timerOn: 'Chronomètre de A à B', countdownOn: 'Compte à rebours (READY, 3, 2, 1, GO)', autoCountdown: "Le compte démarre seul à l'arrêt au point A",
        beeps: 'Bips', keepAwake: "Garder l'écran allumé en roulant", reset: 'Réglages par défaut',
        time: 'Temps', goToStart: 'Allez au point A pour lancer le chrono', atStart: 'Au départ', startCountdown: 'Lancer le compte',
        holdStill: 'Restez immobile — départ dans {n} s', goWhenMove: 'Le temps démarre dès que vous roulez', jump: 'Départ anticipé !', best: 'Meilleur',
        newRecord: 'Nouveau record !', min: 'minutes', min1: 'minute', sec: 'secondes',
        addHazard: '+\u00a0Note', addSplit: '+\u00a0Intermédiaire', history: 'Historique', tapHazard: "Touchez l'itinéraire à l'endroit de la note",
        tapSplit: "Touchez l'itinéraire pour un intermédiaire. Touchez un M pour le retirer.", notOnRoute: "Touchez plus près de l'itinéraire.",
        editNote: 'Modifier la note', newNote: 'Nouvelle note', type: 'Type', direction: 'Direction', left: 'Gauche', right: 'Droite',
        customText: 'Votre texte (lu par la voix de synthèse)', custom: 'Texte libre', curveType: 'Virage', hazardType: 'Note',
        editsReset: 'Itinéraire modifié — les changements manuels sont annulés.', edited: 'modifiée',
        recordRoute: "Enregistrer l'itinéraire en roulant", recording: 'Enregistrement', recHint: 'Roulez lentement sur la route. À la fin, touchez Terminer.',
        recFinish: 'Terminer', recTooShort: 'Enregistrement trop court.', recPts: 'points', recorded: 'Itinéraire enregistré',
        splitLbl: 'Intermédiaire', autoSplit: 'Intermédiaire automatique à mi-parcours', noRuns: 'Aucun passage sur cet itinéraire.', avg: 'moy.',
        clearHistory: "Effacer l'historique", jumpTag: 'départ anticipé', secSpeed: 'Alerte vitesse', speedWarn: 'Alerter si vous entrez trop vite dans un virage',
        warnOff: 'Désactivée', warnCalm: 'Tranquille', warnSport: 'Sportive',
        voiceSel: 'Voix', voiceAuto: 'Automatique (la meilleure disponible)', voiceAi: 'Voix IA (intégrée)', voiceMine: 'Ma voix enregistrée', pitch: 'Hauteur de la voix',
        myVoice: 'Enregistrer votre voix', myVoiceHint: "Enregistrez chaque mot une fois. L'app les assemble comme un vrai copilote. Touchez Enregistrer, dites le mot clairement et vite, puis Stop.",
        rec: 'Enregistrer', play: 'Écouter', recordedCount: 'enregistrés', micErr: "Micro indisponible. Autorisez l'accès au micro.",
        missingClips: '{n} enregistrements manquent — ces notes utilisent la voix de synthèse.',
        voiceTip: 'Astuce : sur Android, dans les réglages (Synthèse vocale), choisissez Google et téléchargez une voix haute qualité.',
        grpDist: 'Distances', grpNum: 'Chiffres', grpCurve: 'Virages', grpWords: 'Autres mots', grpHz: 'Notes'
      }
    }
  };

  /* Tekstovi za stranice Podešavanja i Statistika */
  var MORE = {
    sr: {
      secMap: 'Mapa', secVoiceSound: 'Glas i zvuk', secCurves: 'Krivine', secComfort: 'Udobna brzina po jačini', secLeadDist: 'Najava krivina', secStats: 'Statistika',
      darkMap: 'Tamna mapa', darkMapD: 'Mapa u tamnim bojama umesto obične',
      perfMode: 'Režim performansi', perfModeD: 'Mreža umesto mape tokom vožnje i pregleda ruta. Glatkije i štedi bateriju',
      persp: '3D mapa u vožnji', perspD: 'Tokom vožnje mapa je nagnuta i okreće se sa autom, pa uvek vidiš put ispred sebe',
      trackMode: 'Režim staze', trackModeD: 'Tokom vožnje samo bitno i krupnije: beleške, ruta na crnoj podlozi, napredak i vreme',
      offline: 'Mape bez interneta', offlineD: 'Sačuvane rute i beleške rade bez interneta. Delovi mape koje si već gledao ostaju sačuvani.',
      offlineNote: 'OpenStreetMap ne dozvoljava masovno preuzimanje mapa, pa se čuvaju samo delovi koje si već video. Za vožnju bez signala uključi Režim staze — tada mapa nije potrebna.',
      cacheSize: 'Sačuvano na telefonu: {n} MB', clearCache: 'Obriši sačuvane delove mape',
      precision: 'Preciznost rute', precisionD: 'Razmak između tačaka za računanje krivina (manje = preciznije)',
      maxRadius: 'Najveći radijus krivine', maxRadiusD: 'Krivine blaže od ovoga smatraju se pravcem',
      comfortD: 'Najveća udobna brzina za jačinu {n}', leadIntro: 'Koliko ranije se najavljuje krivina, zavisno od brzine',
      below: 'Ispod {a} km/h', range: '{a} – {b} km/h', above: '{a} km/h i više', leadD: 'Najava {n} m pre krivine',
      warnOn: 'Upozori kad ulaziš prebrzo u krivinu', warnTol: 'Dozvoljeno prekoračenje', warnTolD: 'Upozorenje kad si brži od udobne brzine za više od ovoga',
      statsSim: 'Računaj i simulaciju u statistiku', clearStats: 'Obriši statistiku', resetSec: 'Vrati podrazumevano', resetAll: 'Vrati sva podešavanja',
      stats: 'Statistika', times: 'Vremena', distDriven: 'Pređeno', topSpeed: 'Najveća brzina', avgSpeed: 'Prosečna brzina',
      wheelTime: 'Vreme za volanom', routesDone: 'Završene rute', cornersCalled: 'Pročitane krivine', longest: 'Najduža ruta',
      statsEmpty: 'Kreni na rutu i ovde će se pojaviti tvoja statistika.', noTimes: 'Još nema izmerenih vremena.', runsN: 'vožnji', back: 'Nazad', hMin: 'min', hH: 'h'
    },
    en: {
      secMap: 'Map', secVoiceSound: 'Voice and sound', secCurves: 'Corners', secComfort: 'Comfort speed by severity', secLeadDist: 'Corner calls', secStats: 'Statistics',
      darkMap: 'Dark map', darkMapD: 'Use a map with dark colours instead of the normal map',
      perfMode: 'Performance mode', perfModeD: 'Shows a grid instead of the map while driving and viewing routes. Smoother and saves battery',
      persp: '3D map while driving', perspD: 'While driving, the map is tilted and turns with the car, so you always see the road ahead',
      trackMode: 'Track mode', trackModeD: 'While driving, only the essentials and bigger: notes, route on a black background, progress and time',
      offline: 'Maps without internet', offlineD: 'Saved routes and pace notes work offline. Map areas you have already viewed stay stored.',
      offlineNote: "OpenStreetMap doesn't allow bulk map downloads, so only areas you've already viewed are kept. For driving without signal, turn on Track mode — no map is needed then.",
      cacheSize: 'Stored on this phone: {n} MB', clearCache: 'Clear stored map areas',
      precision: 'Route precision', precisionD: 'Distance between sampled points used to find corners (smaller = more precise)',
      maxRadius: 'Maximum corner radius', maxRadiusD: 'Bends gentler than this count as straight',
      comfortD: 'Maximum comfortable speed for severity {n}', leadIntro: 'How early a corner is called, depending on your speed',
      below: 'Below {a} km/h', range: '{a} – {b} km/h', above: '{a} km/h or more', leadD: 'Call the corner {n} m before',
      warnOn: 'Warn when entering a corner too fast', warnTol: 'Allowed margin', warnTolD: 'Warn when faster than the comfort speed by more than this',
      statsSim: 'Count simulations in statistics', clearStats: 'Clear statistics', resetSec: 'Reset to default', resetAll: 'Reset all settings',
      stats: 'Statistics', times: 'Times', distDriven: 'Distance driven', topSpeed: 'Top speed', avgSpeed: 'Average speed',
      wheelTime: 'Time behind the wheel', routesDone: 'Routes finished', cornersCalled: 'Corners called', longest: 'Longest route',
      statsEmpty: 'Start a route and your statistics will show up here.', noTimes: 'No times recorded yet.', runsN: 'runs', back: 'Back', hMin: 'min', hH: 'h'
    },
    de: {
      secMap: 'Karte', secVoiceSound: 'Stimme und Ton', secCurves: 'Kurven', secComfort: 'Komfortgeschwindigkeit je Kurve', secLeadDist: 'Kurvenansage', secStats: 'Statistik',
      darkMap: 'Dunkle Karte', darkMapD: 'Karte in dunklen Farben statt der normalen Karte',
      perfMode: 'Leistungsmodus', perfModeD: 'Raster statt Karte beim Fahren und Anzeigen von Routen. Flüssiger und spart Akku',
      persp: '3D-Karte beim Fahren', perspD: 'Beim Fahren ist die Karte geneigt und dreht sich mit dem Auto, sodass du immer die Straße vor dir siehst',
      trackMode: 'Streckenmodus', trackModeD: 'Beim Fahren nur das Wichtigste und größer: Ansagen, Route auf Schwarz, Fortschritt und Zeit',
      offline: 'Karten ohne Internet', offlineD: 'Gespeicherte Routen und Aufschriebe funktionieren offline. Bereits angesehene Kartenteile bleiben gespeichert.',
      offlineNote: 'OpenStreetMap erlaubt keine Massen-Downloads, daher bleiben nur bereits angesehene Bereiche gespeichert. Ohne Empfang den Streckenmodus einschalten — dann braucht es keine Karte.',
      cacheSize: 'Auf dem Telefon gespeichert: {n} MB', clearCache: 'Gespeicherte Kartenteile löschen',
      precision: 'Routengenauigkeit', precisionD: 'Abstand der Punkte zur Kurvenberechnung (kleiner = genauer)',
      maxRadius: 'Maximaler Kurvenradius', maxRadiusD: 'Flachere Bögen gelten als gerade',
      comfortD: 'Maximale Komfortgeschwindigkeit für Stufe {n}', leadIntro: 'Wie früh eine Kurve angesagt wird, je nach Tempo',
      below: 'Unter {a} km/h', range: '{a} – {b} km/h', above: '{a} km/h und mehr', leadD: 'Ansage {n} m vor der Kurve',
      warnOn: 'Warnen bei zu schneller Kurveneinfahrt', warnTol: 'Erlaubte Abweichung', warnTolD: 'Warnung, wenn du um mehr als dies schneller als die Komfortgeschwindigkeit bist',
      statsSim: 'Simulationen in der Statistik zählen', clearStats: 'Statistik löschen', resetSec: 'Standard wiederherstellen', resetAll: 'Alle Einstellungen zurücksetzen',
      stats: 'Statistik', times: 'Zeiten', distDriven: 'Gefahrene Strecke', topSpeed: 'Höchstgeschwindigkeit', avgSpeed: 'Durchschnitt',
      wheelTime: 'Zeit am Steuer', routesDone: 'Beendete Routen', cornersCalled: 'Angesagte Kurven', longest: 'Längste Route',
      statsEmpty: 'Starte eine Route, dann erscheint hier deine Statistik.', noTimes: 'Noch keine Zeiten.', runsN: 'Fahrten', back: 'Zurück', hMin: 'min', hH: 'h'
    },
    it: {
      secMap: 'Mappa', secVoiceSound: 'Voce e suoni', secCurves: 'Curve', secComfort: 'Velocità di comfort per gravità', secLeadDist: 'Annuncio curve', secStats: 'Statistiche',
      darkMap: 'Mappa scura', darkMapD: 'Mappa con colori scuri invece di quella normale',
      perfMode: 'Modalità prestazioni', perfModeD: 'Griglia al posto della mappa durante la guida e la visione dei percorsi. Più fluida e risparmia batteria',
      persp: 'Mappa 3D durante la guida', perspD: "Durante la guida la mappa è inclinata e ruota con l'auto, così vedi sempre la strada davanti a te",
      trackMode: 'Modalità pista', trackModeD: "Durante la guida solo l'essenziale e più grande: note, percorso su sfondo nero, avanzamento e tempo",
      offline: 'Mappe senza internet', offlineD: 'Percorsi e note salvati funzionano offline. Le zone della mappa già viste restano salvate.',
      offlineNote: 'OpenStreetMap non consente download massivi, quindi restano salvate solo le zone già viste. Senza segnale attiva la Modalità pista: la mappa non serve.',
      cacheSize: 'Salvato sul telefono: {n} MB', clearCache: 'Elimina le zone di mappa salvate',
      precision: 'Precisione del percorso', precisionD: 'Distanza tra i punti usati per calcolare le curve (minore = più preciso)',
      maxRadius: 'Raggio massimo di curva', maxRadiusD: 'Le curve più dolci di così contano come rettilineo',
      comfortD: 'Velocità massima di comfort per gravità {n}', leadIntro: 'Quanto prima viene annunciata la curva, in base alla velocità',
      below: 'Sotto {a} km/h', range: '{a} – {b} km/h', above: '{a} km/h o più', leadD: 'Annuncio {n} m prima della curva',
      warnOn: 'Avvisa se entri troppo veloce in curva', warnTol: 'Margine consentito', warnTolD: 'Avviso quando superi la velocità di comfort di più di questo',
      statsSim: 'Conta le simulazioni nelle statistiche', clearStats: 'Azzera statistiche', resetSec: 'Ripristina predefiniti', resetAll: 'Ripristina tutte le impostazioni',
      stats: 'Statistiche', times: 'Tempi', distDriven: 'Distanza percorsa', topSpeed: 'Velocità massima', avgSpeed: 'Velocità media',
      wheelTime: 'Tempo alla guida', routesDone: 'Percorsi completati', cornersCalled: 'Curve annunciate', longest: 'Percorso più lungo',
      statsEmpty: 'Inizia un percorso e qui appariranno le tue statistiche.', noTimes: 'Ancora nessun tempo.', runsN: 'prove', back: 'Indietro', hMin: 'min', hH: 'h'
    },
    es: {
      secMap: 'Mapa', secVoiceSound: 'Voz y sonido', secCurves: 'Curvas', secComfort: 'Velocidad cómoda por severidad', secLeadDist: 'Aviso de curvas', secStats: 'Estadísticas',
      darkMap: 'Mapa oscuro', darkMapD: 'Usa un mapa con colores oscuros en lugar del normal',
      perfMode: 'Modo rendimiento', perfModeD: 'Muestra una cuadrícula en lugar del mapa al conducir y ver rutas. Más fluido y ahorra batería',
      persp: 'Mapa 3D al conducir', perspD: 'Al conducir, el mapa se inclina y gira con el coche, así siempre ves la carretera por delante',
      trackMode: 'Modo circuito', trackModeD: 'Al conducir, solo lo esencial y más grande: notas, ruta sobre fondo negro, progreso y tiempo',
      offline: 'Mapas sin internet', offlineD: 'Las rutas y notas guardadas funcionan sin conexión. Las zonas del mapa que ya viste quedan guardadas.',
      offlineNote: 'OpenStreetMap no permite descargas masivas, así que solo se guardan las zonas ya vistas. Sin cobertura, activa el Modo circuito: no necesita mapa.',
      cacheSize: 'Guardado en el teléfono: {n} MB', clearCache: 'Borrar zonas de mapa guardadas',
      precision: 'Precisión de la ruta', precisionD: 'Distancia entre puntos usados para calcular curvas (menor = más preciso)',
      maxRadius: 'Radio máximo de curva', maxRadiusD: 'Las curvas más suaves que esto cuentan como recta',
      comfortD: 'Velocidad cómoda máxima para severidad {n}', leadIntro: 'Con cuánta antelación se avisa la curva, según tu velocidad',
      below: 'Menos de {a} km/h', range: '{a} – {b} km/h', above: '{a} km/h o más', leadD: 'Avisar {n} m antes de la curva',
      warnOn: 'Avisar si entras demasiado rápido en una curva', warnTol: 'Margen permitido', warnTolD: 'Aviso cuando superas la velocidad cómoda en más de esto',
      statsSim: 'Contar simulaciones en estadísticas', clearStats: 'Borrar estadísticas', resetSec: 'Restablecer', resetAll: 'Restablecer todos los ajustes',
      stats: 'Estadísticas', times: 'Tiempos', distDriven: 'Distancia recorrida', topSpeed: 'Velocidad máxima', avgSpeed: 'Velocidad media',
      wheelTime: 'Tiempo al volante', routesDone: 'Rutas terminadas', cornersCalled: 'Curvas avisadas', longest: 'Ruta más larga',
      statsEmpty: 'Empieza una ruta y aquí aparecerán tus estadísticas.', noTimes: 'Aún no hay tiempos.', runsN: 'pasadas', back: 'Atrás', hMin: 'min', hH: 'h'
    },
    fr: {
      secMap: 'Carte', secVoiceSound: 'Voix et son', secCurves: 'Virages', secComfort: 'Vitesse confortable par sévérité', secLeadDist: 'Annonce des virages', secStats: 'Statistiques',
      darkMap: 'Carte sombre', darkMapD: 'Utiliser une carte aux couleurs sombres au lieu de la carte normale',
      perfMode: 'Mode performance', perfModeD: 'Affiche une grille au lieu de la carte en roulant et en consultant les itinéraires. Plus fluide et économise la batterie',
      persp: 'Carte 3D en roulant', perspD: 'En roulant, la carte est inclinée et tourne avec la voiture : vous voyez toujours la route devant vous',
      trackMode: 'Mode circuit', trackModeD: "En roulant, seulement l'essentiel en plus grand : notes, itinéraire sur fond noir, progression et temps",
      offline: 'Cartes sans internet', offlineD: 'Les itinéraires et notes enregistrés fonctionnent hors ligne. Les zones de carte déjà vues restent enregistrées.',
      offlineNote: "OpenStreetMap n'autorise pas le téléchargement massif ; seules les zones déjà vues sont gardées. Sans réseau, activez le Mode circuit : la carte n'est alors pas nécessaire.",
      cacheSize: 'Stocké sur le téléphone : {n} Mo', clearCache: 'Effacer les zones de carte stockées',
      precision: "Précision de l'itinéraire", precisionD: 'Distance entre les points utilisés pour calculer les virages (plus petit = plus précis)',
      maxRadius: 'Rayon de virage maximal', maxRadiusD: 'Les courbes plus douces comptent comme ligne droite',
      comfortD: 'Vitesse confortable maximale pour la sévérité {n}', leadIntro: "À quelle distance le virage est annoncé, selon votre vitesse",
      below: 'Moins de {a} km/h', range: '{a} – {b} km/h', above: '{a} km/h ou plus', leadD: 'Annonce {n} m avant le virage',
      warnOn: 'Alerter si vous entrez trop vite dans un virage', warnTol: 'Marge autorisée', warnTolD: 'Alerte quand vous dépassez la vitesse confortable de plus de cela',
      statsSim: 'Compter les simulations dans les statistiques', clearStats: 'Effacer les statistiques', resetSec: 'Réglages par défaut', resetAll: 'Réinitialiser tous les réglages',
      stats: 'Statistiques', times: 'Temps', distDriven: 'Distance parcourue', topSpeed: 'Vitesse max', avgSpeed: 'Vitesse moyenne',
      wheelTime: 'Temps au volant', routesDone: 'Itinéraires terminés', cornersCalled: 'Virages annoncés', longest: 'Plus long itinéraire',
      statsEmpty: 'Lancez un itinéraire et vos statistiques apparaîtront ici.', noTimes: 'Aucun temps enregistré.', runsN: 'passages', back: 'Retour', hMin: 'min', hH: 'h'
    }
  };
  Object.keys(MORE).forEach(function (k) { Object.assign(LANGS[k].ui, MORE[k]); });

  /* Deonice, profili i tabele */
  var STG = {
    sr: {
      stages: 'Deonice', login: 'Prijava', signup: 'Registracija', logout: 'Odjava', email: 'Email', password: 'Lozinka',
      google: 'Nastavi preko Google-a', orEmail: 'ili emailom', forgot: 'Zaboravljena lozinka?', resetSent: 'Poslali smo ti email za novu lozinku.',
      confirmSent: 'Poslali smo ti email — potvrdi nalog, pa se prijavi.', authErr: 'Prijava nije uspela. Proveri email i lozinku.',
      authOff: 'Nalozi još nisu uključeni na serveru (Netlify Identity).', loginToRank: 'Prijavi se da bi tvoja vremena ušla u tabelu.',
      profile: 'Profil', nickname: 'Nadimak (vidi se u tabeli)', car: 'Auto (nije obavezno)', saveProfile: 'Sačuvaj profil',
      nickTaken: 'Taj nadimak je zauzet.', nickBad: 'Nadimak: 3–20 slova ili brojeva.', needProfile: 'Napravi profil da bi učestvovao.',
      tabList: 'Deonice', tabProposals: 'Predlozi', propose: 'Predloži deonicu',
      proposeHint: 'Predloži trenutnu rutu sa mape kao deonicu. Pojaviće se kad je administrator odobri.',
      noRouteForStage: 'Prvo napravi rutu na mapi (A i B) ili snimi rutu vožnjom, pa se vrati ovde.',
      stageName: 'Naziv deonice', stageDesc: 'Opis (nije obavezno)', kindReg: 'Regularnost — javni put',
      kindRegD: 'Pobeđuje onaj ko je najbliži zadatom vremenu, ne najbrži. Vozi se po propisima.',
      kindClosed: 'Zatvorena staza', kindClosedD: 'Samo staza ili put zatvoren za saobraćaj (trka, karting). Pobeđuje najbrže vreme.',
      targetSpeed: 'Zadata prosečna brzina', send: 'Pošalji predlog', sent: 'Predlog je poslat. Čeka odobrenje.',
      pendingNone: 'Nema predloga na čekanju.', approve: 'Odobri', reject: 'Odbij', statusPending: 'čeka odobrenje', statusRejected: 'odbijeno',
      noStages: 'Još nema odobrenih deonica.', loadDrive: 'Učitaj na mapu', leaderboard: 'Tabela', driver: 'Vozač', diff: 'Razlika',
      targetTime: 'Zadato vreme', bestTime: 'Najbolje', noRuns2: 'Još niko nije vozio ovu deonicu. Budi prvi!', deleteStage: 'Obriši deonicu',
      confirmDelete: 'Obrisati deonicu i sva njena vremena?', loading: 'Učitavam…', netErr: 'Nema veze sa serverom. Pokušaj ponovo.',
      serverOff: 'Server za deonice nije dostupan.', simNoRank: 'Simulacija se ne upisuje u tabelu.',
      submitted: 'Vreme je upisano! Mesto {r} od {n}.', willSubmit: 'Vreme je sačuvano i biće poslato kad se prijaviš.',
      pendingSent: 'Poslato sačuvanih vremena: {n}.', late: 'kasniš', early: 'žuriš', onPace: 'tačno na vreme', stageMode: 'Deonica',
      by: 'predložio', admin: 'Administrator', runsCount: 'vožnji', tooFast: 'Sačekaj malo pre sledećeg upisa.',
      implausible: 'Vreme deluje nemoguće — nije upisano.', yourRank: 'Tvoje mesto', backList: 'Sve deonice', secLeft: 's'
    },
    en: {
      stages: 'Stages', login: 'Log in', signup: 'Sign up', logout: 'Log out', email: 'Email', password: 'Password',
      google: 'Continue with Google', orEmail: 'or with email', forgot: 'Forgot password?', resetSent: 'We sent you an email to reset your password.',
      confirmSent: 'We sent you an email — confirm your account, then log in.', authErr: 'Login failed. Check your email and password.',
      authOff: 'Accounts are not enabled on the server yet (Netlify Identity).', loginToRank: 'Log in so your times go on the leaderboard.',
      profile: 'Profile', nickname: 'Nickname (shown on the leaderboard)', car: 'Car (optional)', saveProfile: 'Save profile',
      nickTaken: 'That nickname is taken.', nickBad: 'Nickname: 3–20 letters or digits.', needProfile: 'Create a profile to take part.',
      tabList: 'Stages', tabProposals: 'Proposals', propose: 'Propose a stage',
      proposeHint: 'Propose the current route on the map as a stage. It appears once the administrator approves it.',
      noRouteForStage: 'First make a route on the map (A and B) or record one by driving, then come back here.',
      stageName: 'Stage name', stageDesc: 'Description (optional)', kindReg: 'Regularity — public road',
      kindRegD: 'Whoever is closest to the target time wins, not the fastest. Drive within the law.',
      kindClosed: 'Closed course', kindClosedD: 'Only a track or a road closed to traffic (race, karting). Fastest time wins.',
      targetSpeed: 'Target average speed', send: 'Send proposal', sent: 'Proposal sent. Waiting for approval.',
      pendingNone: 'No proposals waiting.', approve: 'Approve', reject: 'Reject', statusPending: 'waiting for approval', statusRejected: 'rejected',
      noStages: 'No approved stages yet.', loadDrive: 'Load on the map', leaderboard: 'Leaderboard', driver: 'Driver', diff: 'Difference',
      targetTime: 'Target time', bestTime: 'Best', noRuns2: 'Nobody has driven this stage yet. Be the first!', deleteStage: 'Delete stage',
      confirmDelete: 'Delete the stage and all its times?', loading: 'Loading…', netErr: 'No connection to the server. Try again.',
      serverOff: 'The stages server is not available.', simNoRank: 'Simulations do not go on the leaderboard.',
      submitted: 'Time recorded! Place {r} of {n}.', willSubmit: 'Time saved — it will be sent when you log in.',
      pendingSent: 'Saved times sent: {n}.', late: 'late', early: 'early', onPace: 'right on time', stageMode: 'Stage',
      by: 'proposed by', admin: 'Administrator', runsCount: 'runs', tooFast: 'Wait a moment before the next submission.',
      implausible: 'The time looks impossible — not recorded.', yourRank: 'Your place', backList: 'All stages', secLeft: 's'
    },
    de: {
      stages: 'Etappen', login: 'Anmelden', signup: 'Registrieren', logout: 'Abmelden', email: 'E-Mail', password: 'Passwort',
      google: 'Weiter mit Google', orEmail: 'oder per E-Mail', forgot: 'Passwort vergessen?', resetSent: 'Wir haben dir eine E-Mail zum Zurücksetzen geschickt.',
      confirmSent: 'Wir haben dir eine E-Mail geschickt — bestätige dein Konto und melde dich an.', authErr: 'Anmeldung fehlgeschlagen. E-Mail und Passwort prüfen.',
      authOff: 'Konten sind auf dem Server noch nicht aktiviert (Netlify Identity).', loginToRank: 'Melde dich an, damit deine Zeiten in die Rangliste kommen.',
      profile: 'Profil', nickname: 'Spitzname (in der Rangliste sichtbar)', car: 'Auto (optional)', saveProfile: 'Profil speichern',
      nickTaken: 'Dieser Spitzname ist vergeben.', nickBad: 'Spitzname: 3–20 Buchstaben oder Ziffern.', needProfile: 'Erstelle ein Profil, um teilzunehmen.',
      tabList: 'Etappen', tabProposals: 'Vorschläge', propose: 'Etappe vorschlagen',
      proposeHint: 'Schlage die aktuelle Route auf der Karte als Etappe vor. Sie erscheint nach Freigabe durch den Administrator.',
      noRouteForStage: 'Erstelle zuerst eine Route auf der Karte (A und B) oder zeichne eine auf, dann komm hierher zurück.',
      stageName: 'Name der Etappe', stageDesc: 'Beschreibung (optional)', kindReg: 'Gleichmäßigkeit — öffentliche Straße',
      kindRegD: 'Es gewinnt, wer der Sollzeit am nächsten ist, nicht der Schnellste. Nach Verkehrsregeln fahren.',
      kindClosed: 'Geschlossene Strecke', kindClosedD: 'Nur Rennstrecke oder gesperrte Straße (Rennen, Kart). Die schnellste Zeit gewinnt.',
      targetSpeed: 'Soll-Durchschnitt', send: 'Vorschlag senden', sent: 'Vorschlag gesendet. Wartet auf Freigabe.',
      pendingNone: 'Keine Vorschläge offen.', approve: 'Freigeben', reject: 'Ablehnen', statusPending: 'wartet auf Freigabe', statusRejected: 'abgelehnt',
      noStages: 'Noch keine freigegebenen Etappen.', loadDrive: 'Auf Karte laden', leaderboard: 'Rangliste', driver: 'Fahrer', diff: 'Abweichung',
      targetTime: 'Sollzeit', bestTime: 'Beste', noRuns2: 'Noch niemand ist diese Etappe gefahren. Sei der Erste!', deleteStage: 'Etappe löschen',
      confirmDelete: 'Etappe und alle Zeiten löschen?', loading: 'Lädt…', netErr: 'Keine Verbindung zum Server. Erneut versuchen.',
      serverOff: 'Der Etappen-Server ist nicht erreichbar.', simNoRank: 'Simulationen kommen nicht in die Rangliste.',
      submitted: 'Zeit eingetragen! Platz {r} von {n}.', willSubmit: 'Zeit gespeichert — wird nach der Anmeldung gesendet.',
      pendingSent: 'Gespeicherte Zeiten gesendet: {n}.', late: 'zu spät', early: 'zu früh', onPace: 'genau in der Zeit', stageMode: 'Etappe',
      by: 'vorgeschlagen von', admin: 'Administrator', runsCount: 'Fahrten', tooFast: 'Kurz warten vor dem nächsten Eintrag.',
      implausible: 'Die Zeit wirkt unmöglich — nicht eingetragen.', yourRank: 'Dein Platz', backList: 'Alle Etappen', secLeft: 's'
    },
    it: {
      stages: 'Prove', login: 'Accedi', signup: 'Registrati', logout: 'Esci', email: 'Email', password: 'Password',
      google: 'Continua con Google', orEmail: 'o con email', forgot: 'Password dimenticata?', resetSent: 'Ti abbiamo inviato una email per reimpostare la password.',
      confirmSent: "Ti abbiamo inviato una email — conferma l'account e accedi.", authErr: 'Accesso non riuscito. Controlla email e password.',
      authOff: 'Gli account non sono ancora attivi sul server (Netlify Identity).', loginToRank: 'Accedi perché i tuoi tempi entrino in classifica.',
      profile: 'Profilo', nickname: 'Soprannome (visibile in classifica)', car: 'Auto (facoltativo)', saveProfile: 'Salva profilo',
      nickTaken: 'Soprannome già usato.', nickBad: 'Soprannome: 3–20 lettere o cifre.', needProfile: 'Crea un profilo per partecipare.',
      tabList: 'Prove', tabProposals: 'Proposte', propose: 'Proponi una prova',
      proposeHint: "Proponi il percorso attuale sulla mappa come prova. Apparirà quando l'amministratore la approva.",
      noRouteForStage: 'Prima crea un percorso sulla mappa (A e B) o registralo guidando, poi torna qui.',
      stageName: 'Nome della prova', stageDesc: 'Descrizione (facoltativa)', kindReg: 'Regolarità — strada pubblica',
      kindRegD: 'Vince chi è più vicino al tempo imposto, non il più veloce. Guida nel rispetto del codice.',
      kindClosed: 'Percorso chiuso', kindClosedD: 'Solo pista o strada chiusa al traffico (gara, kart). Vince il tempo più veloce.',
      targetSpeed: 'Media imposta', send: 'Invia proposta', sent: 'Proposta inviata. In attesa di approvazione.',
      pendingNone: 'Nessuna proposta in attesa.', approve: 'Approva', reject: 'Rifiuta', statusPending: 'in attesa', statusRejected: 'rifiutata',
      noStages: 'Ancora nessuna prova approvata.', loadDrive: 'Carica sulla mappa', leaderboard: 'Classifica', driver: 'Pilota', diff: 'Scarto',
      targetTime: 'Tempo imposto', bestTime: 'Migliore', noRuns2: 'Nessuno ha ancora fatto questa prova. Sii il primo!', deleteStage: 'Elimina prova',
      confirmDelete: 'Eliminare la prova e tutti i tempi?', loading: 'Caricamento…', netErr: 'Nessuna connessione al server. Riprova.',
      serverOff: 'Il server delle prove non è disponibile.', simNoRank: 'Le simulazioni non entrano in classifica.',
      submitted: 'Tempo registrato! Posizione {r} su {n}.', willSubmit: "Tempo salvato — sarà inviato dopo l'accesso.",
      pendingSent: 'Tempi salvati inviati: {n}.', late: 'in ritardo', early: 'in anticipo', onPace: 'perfettamente in tempo', stageMode: 'Prova',
      by: 'proposta da', admin: 'Amministratore', runsCount: 'prove', tooFast: "Attendi un attimo prima dell'invio successivo.",
      implausible: 'Il tempo sembra impossibile — non registrato.', yourRank: 'La tua posizione', backList: 'Tutte le prove', secLeft: 's'
    },
    es: {
      stages: 'Tramos', login: 'Entrar', signup: 'Registrarse', logout: 'Salir', email: 'Email', password: 'Contraseña',
      google: 'Continuar con Google', orEmail: 'o con email', forgot: '¿Olvidaste la contraseña?', resetSent: 'Te enviamos un email para restablecer la contraseña.',
      confirmSent: 'Te enviamos un email — confirma tu cuenta y entra.', authErr: 'No se pudo entrar. Revisa email y contraseña.',
      authOff: 'Las cuentas aún no están activadas en el servidor (Netlify Identity).', loginToRank: 'Entra para que tus tiempos vayan a la clasificación.',
      profile: 'Perfil', nickname: 'Apodo (visible en la clasificación)', car: 'Coche (opcional)', saveProfile: 'Guardar perfil',
      nickTaken: 'Ese apodo ya existe.', nickBad: 'Apodo: 3–20 letras o números.', needProfile: 'Crea un perfil para participar.',
      tabList: 'Tramos', tabProposals: 'Propuestas', propose: 'Proponer un tramo',
      proposeHint: 'Propón la ruta actual del mapa como tramo. Aparecerá cuando el administrador la apruebe.',
      noRouteForStage: 'Primero crea una ruta en el mapa (A y B) o grábala conduciendo, y vuelve aquí.',
      stageName: 'Nombre del tramo', stageDesc: 'Descripción (opcional)', kindReg: 'Regularidad — vía pública',
      kindRegD: 'Gana quien más se acerca al tiempo fijado, no el más rápido. Conduce respetando las normas.',
      kindClosed: 'Circuito cerrado', kindClosedD: 'Solo circuito o carretera cerrada al tráfico (carrera, karting). Gana el más rápido.',
      targetSpeed: 'Media fijada', send: 'Enviar propuesta', sent: 'Propuesta enviada. Pendiente de aprobación.',
      pendingNone: 'No hay propuestas pendientes.', approve: 'Aprobar', reject: 'Rechazar', statusPending: 'pendiente', statusRejected: 'rechazada',
      noStages: 'Aún no hay tramos aprobados.', loadDrive: 'Cargar en el mapa', leaderboard: 'Clasificación', driver: 'Piloto', diff: 'Diferencia',
      targetTime: 'Tiempo fijado', bestTime: 'Mejor', noRuns2: 'Nadie ha corrido este tramo todavía. ¡Sé el primero!', deleteStage: 'Borrar tramo',
      confirmDelete: '¿Borrar el tramo y todos sus tiempos?', loading: 'Cargando…', netErr: 'Sin conexión con el servidor. Inténtalo de nuevo.',
      serverOff: 'El servidor de tramos no está disponible.', simNoRank: 'Las simulaciones no entran en la clasificación.',
      submitted: '¡Tiempo registrado! Puesto {r} de {n}.', willSubmit: 'Tiempo guardado — se enviará al entrar.',
      pendingSent: 'Tiempos guardados enviados: {n}.', late: 'vas tarde', early: 'vas adelantado', onPace: 'justo a tiempo', stageMode: 'Tramo',
      by: 'propuesto por', admin: 'Administrador', runsCount: 'pasadas', tooFast: 'Espera un momento antes del siguiente envío.',
      implausible: 'El tiempo parece imposible — no registrado.', yourRank: 'Tu puesto', backList: 'Todos los tramos', secLeft: 's'
    },
    fr: {
      stages: 'Spéciales', login: 'Connexion', signup: 'Inscription', logout: 'Déconnexion', email: 'Email', password: 'Mot de passe',
      google: 'Continuer avec Google', orEmail: 'ou par email', forgot: 'Mot de passe oublié ?', resetSent: 'Nous vous avons envoyé un email pour réinitialiser le mot de passe.',
      confirmSent: 'Nous vous avons envoyé un email — confirmez le compte puis connectez-vous.', authErr: 'Connexion échouée. Vérifiez email et mot de passe.',
      authOff: 'Les comptes ne sont pas encore activés sur le serveur (Netlify Identity).', loginToRank: 'Connectez-vous pour que vos temps entrent au classement.',
      profile: 'Profil', nickname: 'Pseudo (visible au classement)', car: 'Voiture (facultatif)', saveProfile: 'Enregistrer le profil',
      nickTaken: 'Ce pseudo est déjà pris.', nickBad: 'Pseudo : 3 à 20 lettres ou chiffres.', needProfile: 'Créez un profil pour participer.',
      tabList: 'Spéciales', tabProposals: 'Propositions', propose: 'Proposer une spéciale',
      proposeHint: "Proposez l'itinéraire actuel de la carte comme spéciale. Elle apparaîtra après validation par l'administrateur.",
      noRouteForStage: "Créez d'abord un itinéraire sur la carte (A et B) ou enregistrez-le en roulant, puis revenez ici.",
      stageName: 'Nom de la spéciale', stageDesc: 'Description (facultatif)', kindReg: 'Régularité — route ouverte',
      kindRegD: 'Gagne celui qui est le plus proche du temps imposé, pas le plus rapide. Roulez dans le respect du code.',
      kindClosed: 'Circuit fermé', kindClosedD: 'Uniquement circuit ou route fermée à la circulation (course, karting). Le plus rapide gagne.',
      targetSpeed: 'Moyenne imposée', send: 'Envoyer la proposition', sent: 'Proposition envoyée. En attente de validation.',
      pendingNone: 'Aucune proposition en attente.', approve: 'Valider', reject: 'Refuser', statusPending: 'en attente', statusRejected: 'refusée',
      noStages: 'Aucune spéciale validée pour le moment.', loadDrive: 'Charger sur la carte', leaderboard: 'Classement', driver: 'Pilote', diff: 'Écart',
      targetTime: 'Temps imposé', bestTime: 'Meilleur', noRuns2: "Personne n'a encore roulé ici. Soyez le premier !", deleteStage: 'Supprimer la spéciale',
      confirmDelete: 'Supprimer la spéciale et tous ses temps ?', loading: 'Chargement…', netErr: 'Pas de connexion au serveur. Réessayez.',
      serverOff: "Le serveur des spéciales n'est pas disponible.", simNoRank: "Les simulations n'entrent pas au classement.",
      submitted: 'Temps enregistré ! Place {r} sur {n}.', willSubmit: 'Temps gardé — il sera envoyé après connexion.',
      pendingSent: 'Temps gardés envoyés : {n}.', late: 'en retard', early: 'en avance', onPace: "pile à l'heure", stageMode: 'Spéciale',
      by: 'proposée par', admin: 'Administrateur', runsCount: 'passages', tooFast: "Attendez un peu avant l'envoi suivant.",
      implausible: 'Le temps semble impossible — non enregistré.', yourRank: 'Votre place', backList: 'Toutes les spéciales', secLeft: 's'
    }
  };
  Object.keys(STG).forEach(function (k) { Object.assign(LANGS[k].ui, STG[k]); });

  /* jačina GPS signala */
  var GPS = {
    sr: { gpsLost: 'GPS signal je izgubljen. Čekam da se vrati…', gpsWeak: 'Slab GPS (±{n} m). Najave mogu da budu neprecizne.', gpsWeakStart: 'Slab GPS (±{n} m). Sačekaj bolji signal pre starta.', gpsHold: 'Slab GPS (±{n} m) — odbrojavanje čeka bolji signal', gpsWeakSay: 'Slab GPS signal' },
    en: { gpsLost: 'GPS signal lost. Waiting for it to return…', gpsWeak: 'Weak GPS (±{n} m). Calls may be inaccurate.', gpsWeakStart: 'Weak GPS (±{n} m). Wait for a better signal before you start.', gpsHold: 'Weak GPS (±{n} m) — the countdown is waiting for a better signal', gpsWeakSay: 'Weak GPS signal' },
    de: { gpsLost: 'GPS-Signal verloren. Warte auf Empfang…', gpsWeak: 'Schwaches GPS (±{n} m). Ansagen können ungenau sein.', gpsWeakStart: 'Schwaches GPS (±{n} m). Warte vor dem Start auf besseren Empfang.', gpsHold: 'Schwaches GPS (±{n} m) — der Countdown wartet auf besseren Empfang', gpsWeakSay: 'Schwaches GPS-Signal' },
    it: { gpsLost: 'Segnale GPS perso. In attesa che ritorni…', gpsWeak: 'GPS debole (±{n} m). Le note possono essere imprecise.', gpsWeakStart: 'GPS debole (±{n} m). Aspetta un segnale migliore prima di partire.', gpsHold: 'GPS debole (±{n} m) — il conto alla rovescia attende un segnale migliore', gpsWeakSay: 'Segnale GPS debole' },
    es: { gpsLost: 'Señal GPS perdida. Esperando a que vuelva…', gpsWeak: 'GPS débil (±{n} m). Los avisos pueden ser imprecisos.', gpsWeakStart: 'GPS débil (±{n} m). Espera una señal mejor antes de salir.', gpsHold: 'GPS débil (±{n} m) — la cuenta atrás espera una señal mejor', gpsWeakSay: 'Señal GPS débil' },
    fr: { gpsLost: 'Signal GPS perdu. En attente de son retour…', gpsWeak: 'GPS faible (±{n} m). Les annonces peuvent être imprécises.', gpsWeakStart: 'GPS faible (±{n} m). Attendez un meilleur signal avant de partir.', gpsHold: 'GPS faible (±{n} m) — le compte à rebours attend un meilleur signal', gpsWeakSay: 'Signal GPS faible' }
  };
  Object.keys(GPS).forEach(function (k) { Object.assign(LANGS[k].ui, GPS[k]); });

  /* verzija aplikacije */
  var UPD = {
    sr: { version: 'Verzija', updReady: 'Stigla je nova verzija. Zatvori aplikaciju i ponovo je otvori.' },
    en: { version: 'Version', updReady: 'A new version is ready. Close the app and open it again.' },
    de: { version: 'Version', updReady: 'Eine neue Version ist bereit. App schließen und wieder öffnen.' },
    it: { version: 'Versione', updReady: "È pronta una nuova versione. Chiudi l'app e riaprila." },
    es: { version: 'Versión', updReady: 'Hay una nueva versión. Cierra la aplicación y vuelve a abrirla.' },
    fr: { version: 'Version', updReady: "Une nouvelle version est prête. Fermez l'application puis rouvrez-la." }
  };
  Object.keys(UPD).forEach(function (k) { Object.assign(LANGS[k].ui, UPD[k]); });

  /* moja vremena i ponuđene rute */
  var RUNS = {
    sr: {
      myTimes: 'Moja vremena',
      myTimesD: 'Ovu tabelu vidiš samo ti. Čuva se na ovom telefonu. Simulacije se ne upisuju.',
      sortNew: 'Najnovije',
      sortBest: 'Najbolje',
      avgTime: 'Prosek',
      lastRun: 'Poslednja',
      maxSp: 'najviše',
      date: 'Datum',
      delRun: 'Obrisati ovu vožnju?',
      delRuns: 'Obrisati sva tvoja vremena na ovoj ruti?',
      delRoute: 'Obrisati rutu „{n}“? Vremena ostaju u Statistici.',
      storeFull: 'Memorija aplikacije je puna. Obriši neke rute ili stara vremena.',
      offered: 'Ponuđene rute',
      offeredD: 'Gotove rute za vožnju. Izaberi jednu, vidi svoja vremena i uporedi se sa ostalim vozačima.',
      allTimes: 'Sva vremena',
      byDriver: 'Najbolje po vozaču',
      showMore: 'Prikaži još',
      yourResults: 'Tvoji rezultati',
      noMine: 'Još nemaš upisanu vožnju na ovoj deonici.',
      allMine: 'Sve tvoje vožnje'
    },
    en: {
      myTimes: 'My times',
      myTimesD: 'Only you can see this table. It is kept on this phone. Simulations are not recorded.',
      sortNew: 'Newest',
      sortBest: 'Best',
      avgTime: 'Average',
      lastRun: 'Last',
      maxSp: 'max',
      date: 'Date',
      delRun: 'Delete this run?',
      delRuns: 'Delete all your times on this route?',
      delRoute: 'Delete the route “{n}”? Its times stay in Statistics.',
      storeFull: 'The app storage is full. Delete some routes or old times.',
      offered: 'Suggested routes',
      offeredD: 'Ready-made routes. Pick one, see your times and compare with other drivers.',
      allTimes: 'All times',
      byDriver: 'Best per driver',
      showMore: 'Show more',
      yourResults: 'Your results',
      noMine: "You don't have a run on this stage yet.",
      allMine: 'All your runs'
    },
    de: {
      myTimes: 'Meine Zeiten',
      myTimesD: 'Nur du siehst diese Tabelle. Sie bleibt auf diesem Telefon. Simulationen werden nicht gespeichert.',
      sortNew: 'Neueste',
      sortBest: 'Beste',
      avgTime: 'Durchschnitt',
      lastRun: 'Letzte',
      maxSp: 'max.',
      date: 'Datum',
      delRun: 'Diese Fahrt löschen?',
      delRuns: 'Alle deine Zeiten auf dieser Strecke löschen?',
      delRoute: 'Strecke „{n}“ löschen? Die Zeiten bleiben in der Statistik.',
      storeFull: 'Der App-Speicher ist voll. Lösche einige Strecken oder alte Zeiten.',
      offered: 'Vorgeschlagene Strecken',
      offeredD: 'Fertige Strecken. Wähle eine, sieh deine Zeiten und vergleiche dich mit anderen Fahrern.',
      allTimes: 'Alle Zeiten',
      byDriver: 'Beste pro Fahrer',
      showMore: 'Mehr anzeigen',
      yourResults: 'Deine Ergebnisse',
      noMine: 'Du hast auf dieser Etappe noch keine Fahrt.',
      allMine: 'Alle deine Fahrten'
    },
    it: {
      myTimes: 'I miei tempi',
      myTimesD: 'Solo tu vedi questa tabella. Resta su questo telefono. Le simulazioni non vengono registrate.',
      sortNew: 'Più recenti',
      sortBest: 'Migliori',
      avgTime: 'Media',
      lastRun: 'Ultima',
      maxSp: 'max',
      date: 'Data',
      delRun: 'Eliminare questa corsa?',
      delRuns: 'Eliminare tutti i tuoi tempi su questo percorso?',
      delRoute: 'Eliminare il percorso “{n}”? I tempi restano nelle statistiche.',
      storeFull: "La memoria dell'app è piena. Elimina alcuni percorsi o vecchi tempi.",
      offered: 'Percorsi proposti',
      offeredD: 'Percorsi già pronti. Scegline uno, guarda i tuoi tempi e confrontati con gli altri piloti.',
      allTimes: 'Tutti i tempi',
      byDriver: 'Migliore per pilota',
      showMore: 'Mostra altri',
      yourResults: 'I tuoi risultati',
      noMine: 'Non hai ancora una corsa su questa prova.',
      allMine: 'Tutte le tue corse'
    },
    es: {
      myTimes: 'Mis tiempos',
      myTimesD: 'Solo tú ves esta tabla. Se guarda en este teléfono. Las simulaciones no se registran.',
      sortNew: 'Recientes',
      sortBest: 'Mejores',
      avgTime: 'Media',
      lastRun: 'Última',
      maxSp: 'máx.',
      date: 'Fecha',
      delRun: '¿Borrar esta vuelta?',
      delRuns: '¿Borrar todos tus tiempos en esta ruta?',
      delRoute: '¿Borrar la ruta «{n}»? Los tiempos siguen en Estadísticas.',
      storeFull: 'La memoria de la aplicación está llena. Borra algunas rutas o tiempos antiguos.',
      offered: 'Rutas propuestas',
      offeredD: 'Rutas ya preparadas. Elige una, mira tus tiempos y compárate con otros pilotos.',
      allTimes: 'Todos los tiempos',
      byDriver: 'Mejor por piloto',
      showMore: 'Mostrar más',
      yourResults: 'Tus resultados',
      noMine: 'Aún no tienes ninguna vuelta en este tramo.',
      allMine: 'Todas tus vueltas'
    },
    fr: {
      myTimes: 'Mes temps',
      myTimesD: 'Vous seul voyez ce tableau. Il reste sur ce téléphone. Les simulations ne sont pas enregistrées.',
      sortNew: 'Récents',
      sortBest: 'Meilleurs',
      avgTime: 'Moyenne',
      lastRun: 'Dernier',
      maxSp: 'max',
      date: 'Date',
      delRun: 'Supprimer ce passage ?',
      delRuns: 'Supprimer tous vos temps sur cet itinéraire ?',
      delRoute: "Supprimer l'itinéraire « {n} » ? Les temps restent dans les statistiques.",
      storeFull: "La mémoire de l'application est pleine. Supprimez des itinéraires ou d'anciens temps.",
      offered: 'Itinéraires proposés',
      offeredD: 'Des itinéraires prêts à rouler. Choisissez-en un, voyez vos temps et comparez-vous aux autres pilotes.',
      allTimes: 'Tous les temps',
      byDriver: 'Meilleur par pilote',
      showMore: 'Afficher plus',
      yourResults: 'Vos résultats',
      noMine: "Vous n'avez pas encore de passage sur cette spéciale.",
      allMine: 'Tous vos passages'
    }
  };
  Object.keys(RUNS).forEach(function (k) { Object.assign(LANGS[k].ui, RUNS[k]); });

  var COMMON = { cdReady: 'Ready', cdGo: 'Go!' };
  var HAZARDS = ['pothole', 'gravel', 'crest', 'bump', 'narrow', 'bridge', 'dontcut', 'slippery'];
  var DISTS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 150, 200, 250, 300, 350, 400];

  function lang(l) { return LANGS[l] || LANGS.en; }

  /* reč za token */
  function word(t, l) {
    var L = lang(l);
    if (t.t != null) return t.t;               // slobodan tekst
    if (t.n != null) return String(t.n);       // broj (udaljenost, 1–6, izlaz)
    var k = t.k;
    if (/^s[2-6]$/.test(k)) return L.sev[k[1]];
    if (k.indexOf('hz_') === 0) return L.hz[k.slice(3)];
    if (COMMON[k]) return COMMON[k];
    return L[k];
  }
  /* ključ snimka za token (null = ne može da se snimi, npr. slobodan tekst) */
  function clipKey(t) {
    if (t.t != null) return null;
    if (t.n != null) return (t.d ? 'd' : 'n') + t.n;
    return t.k;
  }

  /* Tokeni jedne beleške */
  function noteTokens(n, l, notation) {
    var L = lang(l), out = [];
    function k(x) { out.push({ k: x }); }
    if (n.caution) { k('caution'); out.push({ p: 1 }); }
    if (n.junction) { k('junction'); out.push({ p: 1 }); }
    if (n.type === 'roundabout') { k('roundabout'); k('exit'); out.push({ n: Math.min(6, n.exit || 1) }); return out; }
    if (n.type === 'keep' || n.kind === 'keep') { k(n.dir === 'L' ? 'keepL' : 'keepR'); return out; }
    if (n.type === 'hazard') { if (n.hazard === 'custom') out.push({ t: n.text || '' }); else k('hz_' + n.hazard); return out; }
    if (n.kind === 'hairpin' || n.kind === 'square') { k(n.kind); k(n.dir); }
    else if (notation === 'numbers') { k(n.dir); out.push({ n: n.sev }); if (n.long) k('long'); }
    else if (L.dirFirst) { k(n.dir); k('s' + n.sev); if (n.long) k('long'); }
    else { if (n.long) k('long'); k('s' + n.sev); k(n.dir); }
    if (n.tightens) k('tightens');
    if (n.opens) k('opens');
    return out;
  }

  /* Cela najava: [udaljenost] beleška [pa beleška …] */
  function callTokens(dist, notes, l, notation) {
    var out = [];
    if (dist != null) out.push({ n: roundDist(dist), d: 1 });
    notes.forEach(function (n, i) {
      if (i > 0) out.push({ k: 'into' });
      out = out.concat(noteTokens(n, l, notation));
    });
    return out;
  }

  /* Tekst za sintetički glas: bez nepotrebnih zareza, da teče kao kod suvozača */
  function tokensText(tokens, l) {
    var s = '';
    tokens.forEach(function (t) {
      if (t.p) { s += ','; return; }
      s += (s ? ' ' : '') + word(t, l);
    });
    return s;
  }

  function noteText(n, l, notation) { return tokensText(noteTokens(n, l, notation), l); }

  /* Zaokruživanje udaljenosti kao kod suvozača: 10 m ispod 100, inače 50 m (najviše 400). */
  function roundDist(m) {
    if (m < 95) return Math.max(10, Math.round(m / 10) * 10);
    return Math.min(400, Math.round(m / 50) * 50);
  }

  /* Spisak reči za snimanje sopstvenog glasa, po grupama */
  function recordList(l) {
    var L = lang(l);
    var g = [];
    g.push({ grp: 'grpDist', items: DISTS.map(function (d) { return { key: 'd' + d, label: String(d) }; }) });
    g.push({ grp: 'grpNum', items: [1, 2, 3, 4, 5, 6].map(function (d) { return { key: 'n' + d, label: String(d) }; }) });
    g.push({ grp: 'grpCurve', items: ['L', 'R', 's6', 's5', 's4', 's3', 's2', 'hairpin', 'square', 'long', 'tightens', 'opens']
      .map(function (k) { return { key: k, label: word({ k: k }, l) }; }) });
    g.push({ grp: 'grpWords', items: ['caution', 'into', 'junction', 'keepL', 'keepR', 'roundabout', 'exit', 'finish', 'slow', 'offRoute', 'backOn', 'cdReady', 'cdGo']
      .map(function (k) { return { key: k, label: word({ k: k }, l) }; }) });
    g.push({ grp: 'grpHz', items: HAZARDS.map(function (h) { return { key: 'hz_' + h, label: L.hz[h] }; }) });
    return g;
  }

  root.I18N = {
    LANGS: LANGS, HAZARDS: HAZARDS, word: word, clipKey: clipKey,
    noteTokens: noteTokens, callTokens: callTokens, tokensText: tokensText, noteText: noteText,
    roundDist: roundDist, recordList: recordList
  };
})(typeof self !== 'undefined' ? self : this);
