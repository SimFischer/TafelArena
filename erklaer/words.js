'use strict';
/* Erklär-Duell – eingebaute Begriffe. Format je Eintrag: "Begriff|Tabu-Wort|Tabu-Wort|Tabu-Wort" */
const WORDS = {
  'Alltag': [
    'Geburtstag|Kuchen|feiern|Geschenk', 'Regenschirm|Regen|nass|aufspannen', 'Zahnbürste|Zähne|putzen|Zahnpasta', 'Kühlschrank|kalt|Küche|Lebensmittel',
    'Wecker|Uhr|aufwachen|klingeln', 'Brille|Augen|sehen|Gläser', 'Fahrrad|treten|Räder|Lenker', 'Schlüssel|Tür|Schloss|aufschließen',
    'Handy|telefonieren|Smartphone|Nachricht', 'Kino|Film|Leinwand|Popcorn', 'Urlaub|Reise|Ferien|Strand', 'Zug|Bahn|Gleis|fahren',
    'Spiegel|Bild|sehen|Glas', 'Feuerwehr|Brand|löschen|Notruf', 'Pizza|Italien|Käse|Teig', 'Schneemann|Schnee|Winter|Karotte',
    'Kerze|Licht|Flamme|Wachs', 'Leiter|klettern|Sprossen|hoch', 'Zelt|Camping|schlafen|draußen', 'Briefmarke|Post|Brief|kleben'
  ],
  'Tiere': [
    'Elefant|Rüssel|groß|grau', 'Giraffe|Hals|lang|Afrika', 'Pinguin|Eis|Vogel|schwimmen', 'Känguru|springen|Beutel|Australien',
    'Biene|Honig|summen|stechen', 'Schildkröte|Panzer|langsam|Reptil', 'Eichhörnchen|Nüsse|Baum|Schwanz', 'Delfin|Meer|klug|springen',
    'Schnecke|Haus|langsam|Schleim', 'Eule|Nacht|Vogel|Augen', 'Krokodil|Zähne|Fluss|Reptil', 'Fledermaus|fliegen|Nacht|kopfüber',
    'Spinne|acht|Netz|Beine', 'Löwe|König|Mähne|Raubkatze', 'Zebra|Streifen|schwarz|weiß', 'Hamster|Käfig|Haustier|Backen',
    'Frosch|quaken|Teich|springen', 'Kamel|Wüste|Höcker|Wasser', 'Wal|Meer|groß|Säugetier', 'Marienkäfer|Punkte|rot|Glück'
  ],
  'Schule': [
    'Hausaufgaben|Schule|zu Hause|erledigen', 'Zeugnis|Noten|Schuljahr|Ende', 'Pause|Hof|klingeln|Unterricht', 'Tafel|Kreide|schreiben|vorne',
    'Klassenfahrt|Reise|Klasse|übernachten', 'Lineal|messen|Zentimeter|gerade', 'Radiergummi|Fehler|wegmachen|Bleistift', 'Stundenplan|Fächer|Woche|Unterricht',
    'Taschenrechner|rechnen|Mathe|Zahlen', 'Klassenarbeit|Test|Note|schreiben', 'Bibliothek|Bücher|ausleihen|leise', 'Schulranzen|Rucksack|Bücher|tragen',
    'Wörterbuch|Wörter|nachschlagen|Bedeutung', 'Sportunterricht|Turnhalle|bewegen|Fach', 'Lehrerzimmer|Lehrer|Raum|Konferenz', 'Mensa|Essen|Mittag|Schule',
    'Referat|vortragen|Thema|Klasse', 'Atlas|Karten|Länder|Erdkunde', 'Zirkel|Kreis|Mathe|zeichnen', 'Hausmeister|Schule|reparieren|Gebäude'
  ],
  'Berufe': [
    'Arzt|krank|Praxis|Patient', 'Polizist|Verbrecher|Uniform|Streife', 'Bäcker|Brot|backen|früh', 'Pilot|Flugzeug|fliegen|Cockpit',
    'Friseur|Haare|schneiden|Salon', 'Tierarzt|Tiere|krank|Praxis', 'Koch|Küche|kochen|Restaurant', 'Lehrer|Schule|unterrichten|Klasse',
    'Astronaut|Weltall|Rakete|Mond', 'Gärtner|Pflanzen|Garten|gießen', 'Zahnarzt|Zähne|bohren|Praxis', 'Journalist|Zeitung|Artikel|berichten',
    'Architekt|Haus|planen|Gebäude', 'Schauspieler|Film|Theater|Rolle', 'Busfahrer|Bus|fahren|Haltestelle', 'Tischler|Holz|Möbel|sägen',
    'Bauer|Hof|Tiere|Feld', 'Kellner|Restaurant|bedienen|Essen', 'Programmierer|Computer|Code|Software', 'Fotograf|Kamera|Bilder|fotografieren'
  ],
  'Sport & Freizeit': [
    'Fußball|Tor|Ball|Mannschaft', 'Schwimmen|Wasser|Becken|Bahnen', 'Skateboard|Rollen|Brett|Tricks', 'Trampolin|springen|hüpfen|Garten',
    'Schach|König|Figuren|Brett', 'Zirkus|Clown|Manege|Zelt', 'Achterbahn|Freizeitpark|schnell|Looping', 'Basketball|Korb|werfen|Ball',
    'Picknick|Decke|draußen|essen', 'Tennis|Schläger|Netz|Ball', 'Videospiel|Konsole|zocken|Controller', 'Olympische Spiele|Sport|Medaille|Ringe',
    'Skifahren|Schnee|Berg|Piste', 'Lagerfeuer|Feuer|Holz|Stockbrot', 'Puzzle|Teile|zusammensetzen|Bild', 'Karaoke|singen|Mikrofon|Lied',
    'Gitarre|Saiten|Musik|spielen', 'Angeln|Fisch|Haken|Wasser', 'Klettern|Wand|Seil|hoch', 'Marathon|laufen|lang|Kilometer'
  ],
  'Natur & Welt': [
    'Vulkan|Lava|Ausbruch|Berg', 'Regenbogen|Farben|Regen|Sonne', 'Wüste|Sand|heiß|trocken', 'Gewitter|Blitz|Donner|Regen',
    'Insel|Meer|Wasser|umgeben', 'Mond|Nacht|Erde|Himmel', 'Wasserfall|Wasser|fallen|Fluss', 'Erdbeben|Boden|wackeln|Erde',
    'Wald|Bäume|grün|Tiere', 'Gletscher|Eis|Berg|schmelzen', 'Sonnenfinsternis|Mond|Sonne|dunkel', 'Kompass|Norden|Richtung|Nadel',
    'Leuchtturm|Licht|Meer|Schiffe', 'Pyramide|Ägypten|Pharao|Spitze', 'Globus|Erde|Kugel|drehen', 'Jahreszeiten|Frühling|Sommer|Winter',
    'Ebbe|Flut|Meer|Wasser', 'Höhle|dunkel|Berg|Fledermaus', 'Recycling|Müll|wiederverwerten|Umwelt', 'Sternschnuppe|Himmel|wünschen|Nacht'
  ],
  'Wissen (ab Kl. 8)': [
    'Demokratie|Wahl|Volk|Regierung', 'Photosynthese|Pflanze|Licht|Sauerstoff', 'Inflation|Preise|Geld|steigen', 'Klimawandel|Erde|warm|CO2',
    'Mittelalter|Ritter|Burg|Zeit', 'Schwerkraft|Gravitation|fallen|Newton', 'Grundgesetz|Verfassung|Deutschland|Rechte', 'Atom|klein|Teilchen|Kern',
    'Evolution|Darwin|Arten|Entwicklung', 'Globalisierung|Welt|Handel|vernetzt', 'Renaissance|Kunst|Wiedergeburt|Italien', 'Metapher|Bild|Sprache|Vergleich',
    'Algorithmus|Computer|Schritte|Anleitung', 'Bundestag|Parlament|Berlin|Abgeordnete', 'Zelle|Biologie|klein|Kern', 'Satire|lustig|Kritik|übertreiben',
    'Reformation|Luther|Kirche|Thesen', 'Ozonschicht|Atmosphäre|Sonne|schützen', 'Wahrscheinlichkeit|Zufall|Mathe|Prozent', 'Hypothese|Vermutung|Wissenschaft|prüfen'
  ]
};
