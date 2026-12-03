'use strict';
/* TafelArena – Jeopardy. Reines JS, keine Abhängigkeiten, tonlos. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clone = o => JSON.parse(JSON.stringify(o));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const VALUES = [
  { k: 'A', pl: 'Asse', sub: 'Ass' }, { k: '2', pl: 'Zweien' }, { k: '3', pl: 'Dreien' }, { k: '4', pl: 'Vieren' },
  { k: '5', pl: 'Fünfen' }, { k: '6', pl: 'Sechsen' }, { k: '7', pl: 'Siebenen' }, { k: '8', pl: 'Achten' },
  { k: '9', pl: 'Neunen' }, { k: '10', pl: 'Zehnen' }, { k: 'B', pl: 'Buben', sub: 'Bube · J' },
  { k: 'D', pl: 'Damen', sub: 'Dame · Q' }, { k: 'K', pl: 'Könige', sub: 'König · K' }
];
const SUITS = [ // Spielfarbe je Mannschaft in fester Reihenfolge
  { s: '♠︎', n: 'Pik', red: false }, { s: '♥︎', n: 'Herz', red: true },
  { s: '♦︎', n: 'Karo', red: true }, { s: '♣︎', n: 'Kreuz', red: false }
];
const SWATCHES = ['#5E88D9', '#F46A8A', '#46C2B5', '#F2C14E', '#7B61FF', '#F59A3D', '#59B85C', '#243457', '#AFCBFF', '#C9A27A'];
const MODES = [['team', 'Mannschaftsduell'], ['cards', 'Kartenduell'], ['numbers', 'Geheimes Zahlenduell']];
// Farbwelt je Kategorie (ab der 7. wiederholt): Akzent, Kapsel, Feld, Schrift – abgestimmt auf ../brand.css, warm/kühl im Wechsel
const THEMES = [
  ['#5E88D9', '#DCE7FB', '#F2F6FE', '#2B4F9E'], ['#F46A8A', '#FDDDE5', '#FEF3F6', '#B02E4E'],
  ['#46C2B5', '#D3F1ED', '#EFFAF8', '#17766C'], ['#F59A3D', '#FDE5CC', '#FEF6EC', '#A65A10'],
  ['#7B61FF', '#E4DEFF', '#F6F3FF', '#4C35C9'], ['#59B85C', '#DAF0DA', '#F2FAF2', '#2F7A32']
];
const themeVars = i => { const [b, tn, l, t] = THEMES[i % THEMES.length]; return `--b:${b};--tn:${tn};--l:${l};--i:${t};--rgb:${hexRgb(b).join(',')}`; };
const ICONS = [ // Mannschaftssymbole: Stern, Blitz, Flamme, Krone
  'M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z',
  'M13.5 2 4.5 13.5h6.5L10 22l9.5-12H13z',
  'M12 2c.8 3.6 5.5 5.6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.3 1-3.9 2.2-5 .1 2.1 1 3.2 2.1 3.4C10.6 8.6 10.4 5 12 2z',
  'M3 7.5l4.6 4L12 4.5l4.4 7 4.6-4-2 11.5H5z'
];
const icon = i => `<svg viewBox="0 0 24 24"><path d="${ICONS[i]}"/></svg>`;
let lastKey = null;
const DEF = {
  teams: [{ name: 'Team Blau', color: '#5E88D9' }, { name: 'Team Rosa', color: '#F46A8A' }, { name: 'Team Türkis', color: '#46C2B5' }, { name: 'Team Gold', color: '#F2C14E' }],
  teamCount: 2, cats: 5, qpc: 5, timer: 0, penalty: false,
  mode: 'team', release: true, pool: VALUES.map(v => v.k), noRepeat: true, numMin: 1, numMax: 30
};
const qs5 = (a) => a.map(([question, answer], i) => ({ points: (i + 1) * 100, question, answer }));
const SAMPLE = {
  title: 'Querbeet – Allgemeinwissen', subject: 'Fächerübergreifend', grade: 6,
  categories: [
    { name: 'Geografie', questions: qs5([
      ['Wie heißt die Hauptstadt von Deutschland?', 'Berlin'],
      ['Auf welchem Kontinent liegt Ägypten?', 'Afrika'],
      ['Wie viele Bundesländer hat Deutschland?', '16'],
      ['Wie heißt der höchste Berg Deutschlands?', 'Die Zugspitze'],
      ['Welcher ist der größte Ozean der Erde?', 'Der Pazifik (Pazifischer Ozean)']]) },
    { name: 'Natur & Tiere', questions: qs5([
      ['Wie viele Beine hat eine Spinne?', 'Acht'],
      ['Wie nennt man Tiere, die sich nur von Pflanzen ernähren?', 'Pflanzenfresser'],
      ['Welches Gas nehmen Pflanzen für die Fotosynthese aus der Luft auf?', 'Kohlenstoffdioxid (CO₂)'],
      ['Welches ist das größte Tier der Erde?', 'Der Blauwal'],
      ['Wie heißt die Umwandlung einer Raupe zum Schmetterling?', 'Metamorphose']]) },
    { name: 'Mathematik', questions: qs5([
      ['Wie viel ist 7 · 8?', '56'],
      ['Wie viele Ecken hat ein Würfel?', 'Acht'],
      ['Wie viel sind 25 % von 80?', '20'],
      ['Wie heißt ein Dreieck mit drei gleich langen Seiten?', 'Gleichseitiges Dreieck'],
      ['Wie groß ist die Summe der Innenwinkel eines Dreiecks?', '180°']]) },
    { name: 'Sprache', questions: qs5([
      ['Wie lautet die Mehrzahl von „Haus“?', 'Häuser'],
      ['Zu welcher Wortart gehört „schnell“?', 'Adjektiv (Eigenschaftswort)'],
      ['Wie viele Fälle (Kasus) gibt es im Deutschen?', 'Vier'],
      ['Wie nennt man ein Wort mit gegenteiliger Bedeutung?', 'Antonym (Gegenwort)'],
      ['In welcher Zeitform steht „Ich war gelaufen“?', 'Plusquamperfekt']]) },
    { name: 'Sport', questions: qs5([
      ['Wie viele Spielerinnen oder Spieler einer Fußballmannschaft stehen gleichzeitig auf dem Feld?', 'Elf'],
      ['Wie viele Ringe zeigt das olympische Symbol?', 'Fünf'],
      ['Wie viele Kilometer ist ein Marathon lang (gerundet)?', '42 km (genau 42,195 km)'],
      ['In welcher Sportart gibt es den „Slam Dunk“?', 'Basketball'],
      ['In welcher deutschen Stadt fanden 1972 die Olympischen Sommerspiele statt?', 'München']]) }
  ]
};
/* Fest eingebaute Allgemeinwissen-Quizze Kl. 5–9 (Schulstoff + Allgemeinwissen, 500 = schwer) */
const GQ = (grade, cats) => ({ title: `Allgemeinwissen Klasse ${grade}`, subject: 'Allgemeinwissen', grade,
  categories: cats.map(([name, qs]) => ({ name, questions: qs5(qs) })) });
const BUILTIN = [
  GQ(5, [
    ['Geografie', [
      ['In welchem Bundesland liegt München?', 'Bayern'],
      ['Wie heißt die Hauptstadt von Österreich?', 'Wien'],
      ['Wie viele Kontinente gibt es?', 'Sieben (Afrika, Antarktika, Asien, Australien, Europa, Nordamerika, Südamerika)'],
      ['Welcher große Fluss fließt durch Hamburg?', 'Die Elbe'],
      ['Wie nennt man die Angabe „1 : 25 000“ auf einer Landkarte?', 'Maßstab (1 cm auf der Karte = 250 m in der Wirklichkeit)']]],
    ['Geschichte', [
      ['Wie nennt man die Zeit, in der Menschen ihre Werkzeuge vor allem aus Stein herstellten?', 'Steinzeit'],
      ['An welchem Fluss entstand die Hochkultur der alten Ägypter?', 'Am Nil'],
      ['Wie heißt die Bilderschrift der alten Ägypter?', 'Hieroglyphen'],
      ['Wie wird die Gletschermumie genannt, die 1991 in den Ötztaler Alpen gefunden wurde?', 'Ötzi'],
      ['Welche ägyptische Königin war die Geliebte des römischen Feldherrn Julius Caesar?', 'Kleopatra']]],
    ['Tiere & Pflanzen', [
      ['Wie nennt man Tiere, die ihre Jungen mit Milch ernähren?', 'Säugetiere'],
      ['Wer hält Winterschlaf: der Igel oder das Eichhörnchen?', 'Der Igel (das Eichhörnchen hält nur Winterruhe)'],
      ['Wie viele Mägen (Magenabschnitte) hat eine Kuh?', 'Vier (Pansen, Netzmagen, Blättermagen, Labmagen)'],
      ['Aus welchen drei Grundorganen besteht eine Blütenpflanze?', 'Wurzel, Sprossachse und Blätter'],
      ['Wie nennt man die Übertragung von Blütenstaub (Pollen) auf die Narbe einer Blüte?', 'Bestäubung']]],
    ['Mathematik', [
      ['Wie viel ist 12 · 12?', '144'],
      ['Wie groß ist der Flächeninhalt eines Rechtecks mit 7 cm Länge und 4 cm Breite?', '28 cm²'],
      ['Wie viele Minuten hat ein Tag?', '1440 Minuten'],
      ['Welche Zahl ist die römische Zahl MMXXVI?', '2026'],
      ['Welche beiden Zahlen zwischen 20 und 30 sind Primzahlen?', '23 und 29']]],
    ['Sprache', [
      ['Wie lautet die Mehrzahl des englischen Wortes „child“?', 'children'],
      ['In welchem Fall steht „des Hundes“?', 'Genitiv (2. Fall, Wessen?)'],
      ['Wie heißt „Mittwoch“ auf Englisch – und wie schreibt man es?', 'Wednesday (W-e-d-n-e-s-d-a-y)'],
      ['Wie nennt man Wörter mit gleicher oder ähnlicher Bedeutung, z. B. „schnell“ und „flink“?', 'Synonyme'],
      ['Wann schreibt man „dass“ mit Doppel-s statt „das“?', 'Wenn es eine Konjunktion ist, die einen Nebensatz einleitet – „das“ lässt sich durch „dieses“, „jenes“ oder „welches“ ersetzen, „dass“ nicht']]],
    ['Bunt gemischt', [
      ['Welche Farbe entsteht, wenn man Blau und Gelb mischt?', 'Grün'],
      ['Wie viele Tage hat ein Schaltjahr?', '366'],
      ['Welcher Planet wird „der Rote Planet“ genannt?', 'Mars'],
      ['In welcher italienischen Stadt steht ein berühmter schiefer Turm?', 'In Pisa'],
      ['Wie viele Felder hat ein Schachbrett?', '64']]]
  ]),
  GQ(6, [
    ['Geografie', [
      ['Wie heißt die Hauptstadt von Italien?', 'Rom'],
      ['Welcher große Fluss fließt durch Köln und Düsseldorf?', 'Der Rhein'],
      ['Welches ist das flächenmäßig größte Land der Erde?', 'Russland'],
      ['Wie heißt die gedachte Linie, die die Erde in Nord- und Südhalbkugel teilt?', 'Der Äquator'],
      ['Wie heißt der längste Fluss Europas?', 'Die Wolga']]],
    ['Antike', [
      ['Wie nannte man die Könige im alten Ägypten?', 'Pharaonen'],
      ['In welcher Stadt steht das Kolosseum?', 'In Rom'],
      ['In welchem Land fanden die Olympischen Spiele der Antike statt?', 'In Griechenland (in Olympia)'],
      ['Wie heißt die Herrschaftsform, die im antiken Athen entstand und „Volksherrschaft“ bedeutet?', 'Demokratie'],
      ['Welcher römische Feldherr und Politiker wurde 44 v. Chr. ermordet?', 'Gaius Julius Caesar']]],
    ['Biologie', [
      ['Wie viele Beine hat ein Insekt?', 'Sechs'],
      ['Welches ist das schnellste Landtier der Erde?', 'Der Gepard'],
      ['Welches ist das größte Organ des Menschen?', 'Die Haut'],
      ['Welches Säugetier legt Eier und hat einen Schnabel wie eine Ente?', 'Das Schnabeltier'],
      ['Wie heißt der grüne Farbstoff, den Pflanzen für die Fotosynthese brauchen?', 'Chlorophyll (Blattgrün)']]],
    ['Mathematik', [
      ['Wie viele Minuten sind eine Dreiviertelstunde?', '45 Minuten'],
      ['Wie schreibt man ¼ als Dezimalzahl?', '0,25'],
      ['Wie viele Sekunden hat eine Stunde?', '3600'],
      ['Wie viel ist die Hälfte von ¾?', '3/8'],
      ['Wie viele Ecken, Kanten und Flächen hat ein Würfel?', '8 Ecken, 12 Kanten, 6 Flächen']]],
    ['Physik & Weltall', [
      ['Wie lange braucht die Erde einmal um die Sonne?', 'Ein Jahr (etwa 365 Tage)'],
      ['Welches ist der größte Planet unseres Sonnensystems?', 'Jupiter'],
      ['Wer betrat 1969 als erster Mensch den Mond?', 'Neil Armstrong'],
      ['Wie heißt die Galaxie, in der unser Sonnensystem liegt?', 'Die Milchstraße'],
      ['Wie lange braucht der Mond ungefähr einmal um die Erde?', 'Etwa einen Monat (rund 27–29 Tage)']]],
    ['Deutsch & Kultur', [
      ['Welche Brüder sammelten Märchen wie „Hänsel und Gretel“?', 'Die Brüder Grimm (Jacob und Wilhelm)'],
      ['Wer malte die „Mona Lisa“?', 'Leonardo da Vinci'],
      ['Welche Schreibweise ist richtig: „Reperatur“, „Reparatur“ oder „Repparatur“?', '„Reparatur“ (wie „reparieren“)'],
      ['Wie lautet die Mehrzahl von „Atlas“?', 'Atlanten (auch: Atlasse)'],
      ['Welcher berühmte Komponist wurde 1770 in Bonn geboren und wurde später taub?', 'Ludwig van Beethoven']]]
  ]),
  GQ(7, [
    ['Geografie', [
      ['Wie heißt der höchste Berg der Erde?', 'Mount Everest'],
      ['Wie heißt die größte Wüste Afrikas?', 'Sahara'],
      ['Wie heißt der kälteste Kontinent der Erde?', 'Antarktis (Antarktika)'],
      ['Welches Land hat die meisten Einwohner der Erde?', 'Indien (seit 2023, vor China)'],
      ['Wie heißt die Hauptstadt von Australien?', 'Canberra (nicht Sydney!)']]],
    ['Mittelalter', [
      ['Wie nannte man im Mittelalter einen gepanzerten Krieger zu Pferd?', 'Ritter'],
      ['Wer wurde im Jahr 800 in Rom zum Kaiser gekrönt?', 'Karl der Große'],
      ['Wie nennt man die Kriegszüge der Christen nach Jerusalem ins „Heilige Land“?', 'Kreuzzüge'],
      ['Welche Seuche tötete um 1350 etwa ein Drittel der Menschen in Europa?', 'Die Pest („Schwarzer Tod“)'],
      ['Wie nennt man die Ordnung, in der ein Herr Land an Vasallen verleiht und dafür Treue und Dienste erhält?', 'Lehnswesen (Feudalismus)']]],
    ['Mathematik', [
      ['Wie viel sind 10 % von 250?', '25'],
      ['Ein Pullover kostet 60 € und wird um 25 % reduziert. Was kostet er jetzt?', '45 €'],
      ['Wie viel Grad hat ein rechter Winkel?', '90°'],
      ['Morgens zeigt das Thermometer −5 °C, mittags ist es 12 Grad wärmer. Wie warm ist es mittags?', '7 °C'],
      ['3 Arbeiter brauchen 12 Tage für eine Arbeit. Wie lange brauchen 4 Arbeiter?', '9 Tage']]],
    ['Biologie', [
      ['Wie nennt man die kleinste Einheit aller Lebewesen?', 'Die Zelle'],
      ['Wie heißt der Vorgang, bei dem Pflanzen mit Sonnenlicht Zucker und Sauerstoff herstellen?', 'Fotosynthese'],
      ['Welches Organ reinigt das Blut und bildet den Urin?', 'Die Niere(n)'],
      ['Welcher Vogel kann als einziger auch rückwärts fliegen?', 'Der Kolibri'],
      ['Zu wie viel Prozent besteht der Körper eines Erwachsenen ungefähr aus Wasser?', 'Etwa 60 % (gelten lassen: 50–70 %)']]],
    ['Physik & Chemie', [
      ['In welchen drei Zustandsformen kann Wasser vorkommen?', 'Fest (Eis), flüssig (Wasser), gasförmig (Dampf)'],
      ['Warum sieht man bei einem Gewitter zuerst den Blitz und hört erst danach den Donner?', 'Licht ist viel schneller als Schall'],
      ['Welches Gas atmen wir ein, das der Körper braucht – und welches atmen wir vermehrt aus?', 'Ein: Sauerstoff – aus: Kohlenstoffdioxid'],
      ['Warum schwimmt Eis auf dem Wasser?', 'Eis ist leichter als die gleiche Menge flüssiges Wasser (geringere Dichte)'],
      ['Aus welchem Gas besteht die Luft zum größten Teil?', 'Stickstoff (etwa 78 %)']]],
    ['Sprache', [
      ['Wie lautet die Mehrzahl des englischen Wortes „mouse“?', 'mice'],
      ['Was bedeutet die Redewendung „jemandem einen Bären aufbinden“?', 'Jemandem eine Lüge oder Unwahrheit erzählen'],
      ['Aus welcher Sprache stammen Wörter wie „Pizza“, „Konto“ und „Cello“?', 'Italienisch'],
      ['Welche Schreibweise ist richtig: „Rytmus“, „Rhytmus“ oder „Rhythmus“?', '„Rhythmus“ (zweimal h: Rh… und …th…)'],
      ['Was ist ein Anglizismus? Nenne ein Beispiel.', 'Ein aus dem Englischen übernommenes Wort, z. B. Team, Computer, cool, chatten']]]
  ]),
  GQ(8, [
    ['Geschichte', [
      ['Wer veröffentlichte 1517 seine 95 Thesen?', 'Martin Luther'],
      ['In welchem Jahr begann die Französische Revolution?', '1789'],
      ['Welcher französische König nannte sich „Sonnenkönig“?', 'Ludwig XIV.'],
      ['Wessen Expedition umsegelte 1519–1522 als erste die ganze Welt?', 'Die Expedition von Ferdinand Magellan'],
      ['Welcher Krieg endete 1648 mit dem Westfälischen Frieden?', 'Der Dreißigjährige Krieg']]],
    ['Mathematik', [
      ['Löse: 3x = 21', 'x = 7'],
      ['Löse: 2x + 5 = 17', 'x = 6'],
      ['Wie lautet die Kreiszahl π auf zwei Nachkommastellen?', '3,14'],
      ['Wie groß ist die Summe der Innenwinkel in einem Viereck?', '360°'],
      ['Ein Auto fährt gleichmäßig 90 km/h. Wie weit kommt es in 20 Minuten?', '30 km']]],
    ['Chemie & Physik', [
      ['Welcher Stoff hat die Formel H₂O?', 'Wasser'],
      ['In welcher Einheit misst man die elektrische Spannung?', 'Volt (V)'],
      ['Welche drei Dinge braucht ein Feuer zum Brennen?', 'Brennstoff, Sauerstoff, Zündtemperatur (Hitze)'],
      ['Welches chemische Symbol hat Gold?', 'Au'],
      ['Welches Metall ist bei Zimmertemperatur flüssig?', 'Quecksilber']]],
    ['Biologie', [
      ['In welchem Organ nimmt das Blut beim Atmen Sauerstoff auf?', 'In der Lunge'],
      ['Welche vier Blutgruppen gibt es?', 'A, B, AB und 0'],
      ['Wie heißt das größte innere Organ des Menschen?', 'Die Leber'],
      ['Welches Vitamin bildet unser Körper mithilfe von Sonnenlicht?', 'Vitamin D'],
      ['Wie viel Blut hat ein erwachsener Mensch ungefähr?', 'Etwa 5–6 Liter']]],
    ['Geografie & Welt', [
      ['Wie heißt die Hauptstadt der USA?', 'Washington, D.C.'],
      ['Aus wie vielen Bundesstaaten bestehen die USA?', '50'],
      ['Wie heißt die Währung Großbritanniens?', 'Pfund Sterling'],
      ['Wie viele Mitgliedstaaten hat die Europäische Union?', '27'],
      ['Durch welchen Kanal fahren Schiffe vom Mittelmeer ins Rote Meer?', 'Den Suezkanal']]],
    ['Deutsch & Kultur', [
      ['Wer schrieb „Romeo und Julia“?', 'William Shakespeare'],
      ['Wie nennt man ein sprachliches Bild ohne „wie“, z. B. „Er ist ein schlauer Fuchs“?', 'Metapher'],
      ['Was bedeutet die Redewendung „etwas auf dem Kerbholz haben“?', 'Etwas angestellt / etwas Unrechtes getan haben'],
      ['Welche Schreibweise ist richtig: „agressiv“, „aggressiv“ oder „aggresiv“?', '„aggressiv“ (doppeltes g und doppeltes s)'],
      ['Wie nennt man ein Wort, das vorwärts und rückwärts gelesen gleich ist, z. B. „Anna“ oder „Rentner“?', 'Palindrom']]]
  ]),
  GQ(9, [
    ['Geschichte', [
      ['In welchem Jahr begann der Zweite Weltkrieg?', '1939'],
      ['In welchem Jahr begann der Erste Weltkrieg?', '1914'],
      ['Wie heißt die erste deutsche Demokratie (1918/19–1933)?', 'Weimarer Republik'],
      ['Welche von James Watt verbesserte Maschine trieb die Industrialisierung voran?', 'Die Dampfmaschine'],
      ['Durch welches Gesetz von 1933 konnte Hitler ohne das Parlament Gesetze erlassen?', 'Ermächtigungsgesetz']]],
    ['Politik', [
      ['Wie heißt das Parlament der Bundesrepublik Deutschland?', 'Bundestag'],
      ['Wie heißt das Amt des Staatsoberhaupts in Deutschland?', 'Bundespräsident(in)'],
      ['Wie heißt die Verfassung Deutschlands und in welchem Jahr trat sie in Kraft?', 'Grundgesetz, 1949'],
      ['Wie lautet der erste Satz von Artikel 1 des Grundgesetzes?', '„Die Würde des Menschen ist unantastbar.“'],
      ['Wie nennt man die Aufteilung der Staatsgewalt in Legislative, Exekutive und Judikative?', 'Gewaltenteilung']]],
    ['Mathematik', [
      ['Wie viel ist √144?', '12'],
      ['Wie viele Nullen hat eine Milliarde?', 'Neun (1 000 000 000)'],
      ['Wie lautet der Satz des Pythagoras?', 'a² + b² = c² (im rechtwinkligen Dreieck, c = längste Seite)'],
      ['Wie viel ist 2¹⁰ (2 hoch 10)?', '1024'],
      ['Nenne alle Lösungen der Gleichung x² = 49.', 'x = 7 und x = −7']]],
    ['Biologie', [
      ['Gegen welche Erreger helfen Antibiotika: gegen Bakterien oder gegen Viren?', 'Gegen Bakterien'],
      ['Wer begründete die Evolutionstheorie der natürlichen Auslese?', 'Charles Darwin'],
      ['Wie viele Chromosomen hat eine normale menschliche Körperzelle?', '46 (23 Paare)'],
      ['Welcher Mönch entdeckte mit Erbsen-Kreuzungen die Grundregeln der Vererbung?', 'Gregor Mendel'],
      ['Wofür steht die Abkürzung DNS (DNA)?', 'Desoxyribonukleinsäure']]],
    ['Chemie & Physik', [
      ['Mit welchem Gas sind Luftballons gefüllt, die von allein nach oben steigen?', 'Helium'],
      ['Welches Gas entsteht bei der Verbrennung von Kohle, Öl und Gas und verstärkt den Treibhauseffekt?', 'Kohlenstoffdioxid (CO₂)'],
      ['Welches Element hat das chemische Symbol Fe?', 'Eisen'],
      ['Welches Element steht im Periodensystem an erster Stelle?', 'Wasserstoff (H)'],
      ['Welche Einheit steht auf Lebensmittelverpackungen neben „kcal“?', 'kJ (Kilojoule)']]],
    ['Deutsch & Kultur', [
      ['Wer schrieb das Drama „Faust“?', 'Johann Wolfgang von Goethe'],
      ['Welches jüdische Mädchen schrieb im Versteck in Amsterdam ein berühmtes Tagebuch?', 'Anne Frank'],
      ['Welche Schreibweise ist richtig: „Resource“, „Ressource“ oder „Ressourse“?', '„Ressource“ (doppeltes s, c am Ende)'],
      ['Was bedeutet die Redewendung „Perlen vor die Säue werfen“?', 'Etwas Wertvolles jemandem geben, der es nicht zu schätzen weiß'],
      ['Was bedeutet das Fremdwort „ambivalent“?', 'Zwiespältig, widersprüchlich (gleichzeitig positive und negative Gefühle/Seiten)']]]
  ])
];

/* ---------- Speicher ---------- */
const KEY = { set: 'tafelarena-jeopardy-settings', game: 'tafelarena-jeopardy-game', quiz: 'tafelarena-jeopardy-quiz', lib: 'tafelarena-jeopardy-sammlungen' };
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { toast('Lokales Speichern nicht möglich'); } }
};
const NEWGAME = () => ({ scores: [0, 0, 0, 0], played: {}, used: [], card: null, nused: [], num: null });
let S = Object.assign(clone(DEF), store.get(KEY.set, {}));
let Q = store.get(KEY.quiz, null);
if (!validate(Q).ok) Q = clone(SAMPLE);
{ const b = BUILTIN.concat([SAMPLE]).find(x => x.title === Q.title); if (b) Q = clone(b); } // fertige Quizze immer in aktueller Fassung
let G = Object.assign(NEWGAME(), store.get(KEY.game, {}));
let H = [], cur = null, D = null, E = null, tab = 'edit', SC = 1, cardToken = 0;
let PR = { subject: '', grade: '', topic: '', cats: 5, qpc: 5, extra: '' };
const save = () => { store.set(KEY.set, S); store.set(KEY.game, G); store.set(KEY.quiz, Q); };

/* ---------- Hilfen ---------- */
const stage = $('#stage');
const hexRgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, c => c + c); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const textOn = h => { const [r, g, b] = hexRgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.58 ? '#243457' : '#ffffff'; };
const restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
const show = id => $(id).classList.add('show');
const hide = id => $(id).classList.remove('show');
const teams = () => S.teams.slice(0, S.teamCount);
const toStage = el => { const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect(); return { x: (r.left - s.left) / SC, y: (r.top - s.top) / SC, w: r.width / SC, h: r.height / SC }; };

function fit() {
  SC = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.style.transform = `translate(-50%,-50%) scale(${SC})`;
}
let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
}
function fitText(el, max, min) {
  let f = max; el.style.fontSize = f + 'px';
  while ((el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) && f > min) el.style.fontSize = (f -= 2) + 'px';
}
function confetti(colors, n) {
  const box = $('#confetti'); let h = '';
  for (let i = 0; i < n; i++) {
    h += `<i style="left:${Math.random() * 1920 | 0}px;background:${colors[i % colors.length]};--dx:${(Math.random() * 400 - 200) | 0}px;` +
      `--r:${(Math.random() * 1440 - 720) | 0}deg;--d:${(2.2 + Math.random() * 2).toFixed(2)}s;animation-delay:${(Math.random() * .6).toFixed(2)}s;` +
      `width:${10 + Math.random() * 10 | 0}px"></i>`;
  }
  box.innerHTML = h;
  clearTimeout(confetti.t); confetti.t = setTimeout(() => box.innerHTML = '', 5000);
}
let cfFn = null;
function confirmBox(title, text, yes, fn) {
  $('#cfTitle').textContent = title; $('#cfText').textContent = text; $('#cfYes').textContent = yes;
  cfFn = fn; show('#confirmOv');
}

/* ---------- Validierung ---------- */
function validate(o) {
  const e = [], str = v => typeof v === 'string' && v.trim() !== '';
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { ok: false, errors: ['Die Daten müssen ein JSON-Objekt sein, das mit { beginnt und mit } endet.'] };
  if (!str(o.title)) e.push('„title“ (Titel des Quiz) fehlt oder ist leer.');
  if (!Array.isArray(o.categories) || !o.categories.length) { e.push('„categories“ fehlt oder enthält keine Kategorien.'); return { ok: false, errors: e }; }
  if (o.categories.length > 6) e.push(`Zu viele Kategorien (${o.categories.length}). Erlaubt sind höchstens 6.`);
  const quiz = { title: String(o.title || '').trim(), subject: o.subject == null ? '' : String(o.subject).trim(), grade: o.grade == null ? '' : o.grade, categories: [] };
  o.categories.forEach((c, ci) => {
    const where = `Kategorie ${ci + 1}${c && str(c.name) ? ` („${c.name.trim()}“)` : ''}`;
    if (!c || typeof c !== 'object') return e.push(`${where}: ist kein gültiges Objekt.`);
    if (!str(c.name)) e.push(`${where}: „name“ (Kategoriename) fehlt oder ist leer.`);
    if (!Array.isArray(c.questions) || !c.questions.length) return e.push(`${where}: „questions“ fehlt oder enthält keine Fragen.`);
    if (c.questions.length > 5) e.push(`${where}: zu viele Fragen (${c.questions.length}). Erlaubt sind höchstens 5.`);
    const list = [];
    c.questions.forEach((q, qi) => {
      const w = `${where}, Frage ${qi + 1}`;
      if (!q || typeof q !== 'object') return e.push(`${w}: ist kein gültiges Objekt.`);
      const p = Number(q.points);
      if (!Number.isInteger(p) || p <= 0) e.push(`${w}: „points“ muss eine positive ganze Zahl sein (z. B. 100).`);
      if (!str(q.question)) e.push(`${w}: „question“ (Fragetext) fehlt oder ist leer.`);
      if (!str(q.answer) && typeof q.answer !== 'number') e.push(`${w}: „answer“ (Musterlösung) fehlt oder ist leer.`);
      list.push({ points: p, question: String(q.question == null ? '' : q.question).trim(), answer: String(q.answer == null ? '' : q.answer).trim() });
    });
    quiz.categories.push({ name: String(c.name || '').trim(), questions: list });
  });
  if (e.length > 30) e.splice(30, e.length, `… und ${e.length - 30} weitere Fehler.`);
  return { ok: !e.length, errors: e, quiz };
}

/* ---------- Spielfeld ---------- */
function boardData() {
  return Q.categories.slice(0, S.cats).map((c, ci) => {
    const sorted = c.questions.slice().sort((a, b) => a.points - b.points);
    return { name: c.name, qs: Array.from({ length: S.qpc }, (_, qi) => sorted[qi] ? Object.assign({ key: ci + '-' + qi }, sorted[qi]) : null) };
  });
}
function findQ(key) {
  for (const c of boardData()) for (const q of c.qs) if (q && q.key === key) return { q, cat: c.name };
  return null;
}
function renderBoard() {
  const bd = boardData(), b = $('#board');
  b.style.gridTemplateColumns = `repeat(${bd.length},1fr)`;
  b.style.gridTemplateRows = `108px repeat(${S.qpc},1fr)`;
  let h = bd.map((c, ci) => `<div class="cat" style="${themeVars(ci)}"><span>${esc(c.name)}</span></div>`).join('');
  for (let qi = 0; qi < S.qpc; qi++) bd.forEach((c, ci) => {
    const q = c.qs[qi];
    if (!q) { h += '<div class="cell empty"></div>'; return; }
    const p = G.played[q.key], t = p && p.t != null ? S.teams[p.t] : null;
    h += `<button class="cell${p ? ' played' : ''}${p && q.key === lastKey ? ' fresh' : ''}" data-key="${q.key}" type="button" style="${themeVars(ci)}"><span class="pts">${q.points}</span>` +
      (p ? `<span class="who" style="--c:${t ? t.color : '#a5abc4'};--t:${t ? textOn(t.color) : '#fff'}">${t ? esc(t.name) : 'Ohne Wertung'}</span>` : '') + '</button>';
  });
  b.innerHTML = h; lastKey = null;
  $$('.cat').forEach(el => fitText(el, 34, 16));
}
function renderTeams() {
  $('#teams').innerHTML = teams().map((t, i) =>
    `<div class="team${G.scores[i] < 0 ? ' neg' : ''}" style="--c:${t.color};--t:${textOn(t.color)};--rgb:${hexRgb(t.color).join(',')}">` +
    `<div class="ic">${icon(i)}</div><div class="tn">${S.mode === 'cards' ? `<i>${SUITS[i].s}</i>` : ''}${esc(t.name)}</div><div class="ts">${G.scores[i]}</div></div>`).join('');
  markLead();
}
function markLead() { // Führende Mannschaft(en) hervorheben, sobald Punkte vergeben sind
  const sc = G.scores.slice(0, S.teamCount), max = Math.max(...sc);
  $$('.team').forEach((el, i) => el.classList.toggle('lead', max > 0 && sc[i] === max));
}
function applyTheme() {
  $('#qTitle').textContent = Q.title;
  $('#qSub').textContent = [Q.subject, Q.grade !== '' ? 'Klasse ' + Q.grade : ''].filter(Boolean).join(' · ');
  document.body.classList.toggle('mode-team', S.mode === 'team');
  document.body.classList.toggle('no-release', S.mode === 'team' && !S.release);
  $('#callBtn').textContent = { cards: 'Karte ziehen', team: 'Antwort freigeben', numbers: 'Nummer ziehen' }[S.mode];
  $('#pickBtn').innerHTML = S.mode === 'numbers' ? 'Nummer<br>wählen' : 'Karte<br>wählen';
  renderBoard(); renderTeams(); renderChip();
}

/* ---------- Frage ---------- */
function openQ(cell) {
  const key = cell.dataset.key;
  if (G.played[key]) return toast('Dieses Feld wurde bereits gespielt. „Zurück“ nimmt die letzte Wertung zurück.');
  const f = findQ(key); if (!f) return;
  cur = { key, q: f.q };
  $('#qCat').textContent = f.cat; $('#qPts').textContent = f.q.points;
  $('#qText').textContent = f.q.question; $('#qAnsText').textContent = f.q.answer;
  $('#qAns').classList.remove('show'); $('#showAns').textContent = 'Lösung zeigen';
  renderAwards();
  const card = $('#qCard'), r = toStage(cell);
  card.setAttribute('style', themeVars(+key.split('-')[0]));
  card.classList.remove('anim'); card.classList.add('closed');
  card.style.transform = `translate(${r.x - 50}px,${r.y - 36}px) scale(${r.w / 1820},${r.h / 1008})`;
  show('#qOv'); void card.offsetWidth;
  card.classList.add('anim'); card.classList.remove('closed'); card.style.transform = '';
  fitText($('#qText'), 80, 34);
  startTimer();
}
function closeQ() { stopTimer(); hide('#qOv'); cur = null; }
function renderAwards() {
  const pts = cur.q.points;
  $('#awards').innerHTML = teams().map((t, i) =>
    `<div class="award" style="--c:${t.color};--t:${textOn(t.color)}"><button class="plus" type="button" data-award="${i}">${icon(i)}<span class="aw"><b>+${pts}</b><span>${esc(t.name)}</span></span></button>` +
    (S.penalty ? `<button class="minus" type="button" data-pen="${i}" aria-label="Punktabzug">−${pts}</button>` : '') + '</div>').join('') +
    '<button id="noScore" class="btn ghost" type="button">Ohne Wertung</button>';
}
function showAnswer() {
  const on = $('#qAns').classList.toggle('show'); $('#showAns').textContent = on ? 'Lösung verbergen' : 'Lösung zeigen';
  fitText($('#qText'), parseInt($('#qText').style.fontSize) || 80, 30);
}
const snap = () => { H.push(clone({ scores: G.scores, played: G.played })); if (H.length > 200) H.shift(); };

function award(i) {
  const pts = cur.q.points, from = G.scores[i];
  snap(); G.scores[i] += pts; G.played[cur.key] = { t: i }; lastKey = cur.key; save();
  closeQ(); renderBoard();
  fly(i, '+' + pts, () => countUp(i, from, G.scores[i]));
}
function penalty(i) {
  const pts = cur.q.points;
  snap(); G.scores[i] -= pts; save(); renderTeams();
  restart($$('.team')[i], 'minus');
  toast(`−${pts} Punkte für ${S.teams[i].name}`);
}
function noScore() {
  snap(); G.played[cur.key] = { t: null }; lastKey = cur.key; save();
  closeQ(); renderBoard(); checkEnd(300);
}
function fly(i, txt, done) {
  const f = $('#fly'), r = toStage($$('.team')[i]);
  f.style.setProperty('--c', S.teams[i].color);
  f.style.setProperty('--t', textOn(S.teams[i].color));
  f.textContent = txt;
  f.style.transition = 'none'; f.style.opacity = 1;
  f.style.transform = 'translate(960px,470px) translate(-50%,-50%) scale(1.25)';
  void f.offsetWidth;
  f.style.transition = 'transform .8s cubic-bezier(.5,0,.3,1) .35s, opacity .25s 1s';
  f.style.transform = `translate(${r.x + r.w / 2}px,${r.y + r.h / 2}px) translate(-50%,-50%) scale(.3)`;
  f.style.opacity = 0;
  setTimeout(done, 1100);
}
function countUp(i, from, to) {
  const el = $$('.team')[i], num = el.querySelector('.ts'), t0 = performance.now();
  restart(el, 'bump');
  const step = now => {
    const k = Math.min(1, (now - t0) / 700);
    num.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step); else { el.classList.toggle('neg', to < 0); markLead(); checkEnd(500); }
  };
  requestAnimationFrame(step);
}
function checkEnd(delay) {
  const all = boardData().flatMap(c => c.qs).filter(Boolean);
  if (all.length && all.every(q => G.played[q.key])) setTimeout(endGame, delay);
}
function endGame() {
  const list = teams().map((t, i) => Object.assign({ s: G.scores[i] }, t)).sort((a, b) => b.s - a.s);
  const top = list.filter(t => t.s === list[0].s);
  $('.end-title').textContent = top.length > 1 ? 'ENDE!' : 'SIEG!';
  $('#endSub').textContent = top.length > 1 ? 'Gleichstand: ' + top.map(t => t.name).join(' & ') : `${list[0].name} gewinnt!`;
  $('#endRank').innerHTML = list.map((t, n) => `<div style="--c:${t.color}">${n + 1}. ${esc(t.name)}<b>${t.s}</b></div>`).join('');
  closeQ(); show('#endOv');
  confetti(top.map(t => t.color).concat('#F2C14E', '#5E88D9', '#F46A8A', '#46C2B5'), 220);
}
function undo() {
  if (!H.length) return toast('Nichts zum Rückgängigmachen');
  const s = H.pop(); G.scores = s.scores; G.played = s.played; save();
  renderBoard(); renderTeams(); hide('#endOv');
  toast('Letzte Wertung zurückgenommen');
}
function newGame() {
  G = NEWGAME(); H = []; save();
  $$('.overlay').forEach(o => o.classList.remove('show')); closeQ();
  renderBoard(); renderTeams(); renderChip();
}

/* ---------- Countdown (nur während einer Frage) ---------- */
let tT = null, tLeft = 0;
function drawTimer() {
  const el = $('#timer');
  el.querySelector('.t-bar').style.width = (tLeft / S.timer * 100) + '%';
  el.querySelector('.t-num').textContent = tLeft <= 0 ? 'ZEIT!' : Math.ceil(tLeft) + ' s' + (tT ? '' : ' · Pause');
  el.classList.toggle('out', tLeft <= 0);
}
function runTimer() {
  if (tT || tLeft <= 0) return;
  let last = performance.now();
  tT = setInterval(() => {
    const n = performance.now(); tLeft -= (n - last) / 1000; last = n;
    if (tLeft <= 0) { tLeft = 0; stopTimer(); }
    drawTimer();
  }, 200);
  drawTimer();
}
function stopTimer() { clearInterval(tT); tT = null; if (S.timer && cur) drawTimer(); }
function startTimer() {
  stopTimer();
  $('#timer').classList.toggle('off', !S.timer);
  if (!S.timer) return;
  tLeft = S.timer; runTimer();
}
$('#timer').addEventListener('click', () => { if (tT) stopTimer(); else if (tLeft <= 0) startTimer(); else runTimer(); });

/* ---------- Antwortmodi (wie Tafelfußball) ---------- */
const val = k => VALUES.find(v => v.k === k);
const suitColor = s => s.red ? '#d0142c' : '#111';
const numRange = () => Array.from({ length: S.numMax - S.numMin + 1 }, (_, i) => String(S.numMin + i));

function renderChip() {
  if (S.mode === 'numbers') {
    const all = numRange(), left = all.filter(n => !G.nused.includes(n)).length;
    const rest = S.noRepeat ? `noch ${left} von ${all.length}` : `Nummern ${S.numMin}–${S.numMax}`;
    $('#chip').innerHTML = G.num ? `<span class="cv">${G.num}</span><span><b>Nummer ${G.num}</b>${rest}</span>` : `<span><b>Keine Nummer</b>${rest}</span>`;
    return;
  }
  const left = S.pool.filter(k => !G.used.includes(k)).length;
  const rest = S.noRepeat ? `noch ${left} von ${S.pool.length}` : `${S.pool.length} Karten im Pool`;
  $('#chip').innerHTML = G.card && val(G.card) ? `<span class="cv">${G.card}</span><span><b>${val(G.card).pl}</b>${rest}</span>` : `<span><b>Keine Karte</b>${rest}</span>`;
}
let callT;
function primary() {
  if (S.mode === 'team') {
    restart($('#callFx'), 'show');
    clearTimeout(callT); callT = setTimeout(() => $('#callFx').classList.remove('show'), 1800);
    return;
  }
  const num = S.mode === 'numbers', all = num ? numRange() : S.pool.slice(), used = num ? G.nused : G.used, last = num ? G.num : G.card;
  if (!all.length) return toast('Kartenpool ist leer – siehe Einstellungen');
  let av = S.noRepeat ? all.filter(k => !used.includes(k)) : all.slice();
  if (!av.length) { if (num) G.nused = []; else G.used = []; av = all.slice(); toast('Alle gezogen – neu gemischt'); }
  if (!S.noRepeat && av.length > 1 && last) av = av.filter(k => k !== last);
  openCard(av[Math.random() * av.length | 0], true);
}
function openCard(k, shuffle) {
  const my = ++cardToken, card = $('#bigCard'), head = $('#cardHead'), num = S.mode === 'numbers', T = teams();
  $('#cardKicker').textContent = num ? 'Nummernaufruf' : 'Kartenaufruf';
  $('#cardNote').textContent = num ? 'Nur wer diese Nummer hat, darf antworten.' : 'Nur wer diese Karte hat, darf antworten.';
  if (num) {
    $('#cardFront').innerHTML = `<div class="corner tl"><b>${k}</b></div><div class="corner br"><b>${k}</b></div>` +
      `<div class="c-mid"><div class="c-sub">Geheime Nummer</div><div class="c-val">${k}</div></div>`;
    $('#cardTeams').innerHTML = '';
    head.textContent = `Nummer ${k} antwortet!`;
  } else {
    const v = val(k), suit = i => `<span style="color:${suitColor(SUITS[i])}">${SUITS[i].s}</span>`;
    $('#cardFront').innerHTML = `<div class="corner tl"><b>${k}</b>${suit(0)}</div><div class="corner br"><b>${k}</b>${suit(1)}</div>` +
      `<div class="c-mid"><div class="c-val">${k}</div>${v.sub ? `<div class="c-sub">${v.sub}</div>` : ''}<div class="c-suits">${T.map((_, i) => suit(i)).join('')}</div></div>`;
    $('#cardTeams').innerHTML = T.map((t, i) => `<span style="--c:${t.color};--t:${textOn(t.color)}">${SUITS[i].s} ${SUITS[i].n} · ${esc(t.name)}</span>`).join('');
    head.textContent = `Die ${v.pl} antworten!`;
  }
  head.classList.remove('in'); card.classList.remove('flipped', 'shuffling');
  hide('#pickOv'); show('#cardOv');
  const reveal = () => {
    if (my !== cardToken) return;
    card.classList.remove('shuffling'); card.classList.add('flipped');
    setTimeout(() => my === cardToken && head.classList.add('in'), 350);
  };
  if (shuffle) { card.classList.add('shuffling'); setTimeout(reveal, 1000); } else setTimeout(reveal, 120);
  if (num) { G.num = k; if (!G.nused.includes(k)) G.nused.push(k); } else { G.card = k; if (!G.used.includes(k)) G.used.push(k); }
  save(); renderChip();
}
function openPicker() {
  const num = S.mode === 'numbers';
  $('#pickTitle').textContent = num ? 'Nummer wählen' : 'Karte wählen';
  $('#pickGrid').classList.toggle('nums', num);
  $('#pickGrid').innerHTML = num
    ? numRange().map(n => `<button class="pick${G.nused.includes(n) ? ' used' : ''}" data-k="${n}" type="button"><b>${n}</b></button>`).join('')
    : VALUES.filter(v => S.pool.includes(v.k)).map(v => `<button class="pick${G.used.includes(v.k) ? ' used' : ''}" data-k="${v.k}" type="button"><b>${v.k}</b><small>${v.sub || v.pl}</small></button>`).join('');
  show('#pickOv');
}

/* ---------- Einstellungen ---------- */
function seg(key, opts, cls = '') {
  return `<div class="seg">${opts.map(([v, l]) =>
    `<button type="button" class="${cls} ${D[key] === v ? 'sel' : ''}" data-k="${key}" data-v='${JSON.stringify(v)}'>${l}</button>`).join('')}</div>`;
}
function renderSettings() {
  const teamBlock = (t, i) => `
    <div class="set-team${i >= D.teamCount ? ' off' : ''}" style="--c:${t.color}">
      <input type="text" maxlength="18" data-tname="${i}" value="${esc(t.name)}" placeholder="Mannschaft ${i + 1}">
      <div class="sw-row">${SWATCHES.map(c => `<button type="button" class="sw ${t.color.toLowerCase() === c ? 'sel' : ''}" style="background:${c}" data-tcolor="${i}" data-c="${c}" aria-label="Farbe ${c}"></button>`).join('')}
        <input type="color" data-tcolor-in="${i}" value="${t.color}" aria-label="Eigene Farbe"></div>
    </div>`;
  const specific = D.mode === 'cards' ? `<div class="set-row full"><h3>Kartenpool · Ziehung</h3>
        <div class="seg">${VALUES.map(v => `<button type="button" class="pc ${D.pool.includes(v.k) ? 'sel' : ''}" data-pool="${v.k}">${v.k}</button>`).join('')}
          <button type="button" data-poolset="all">Alle</button><button type="button" data-poolset="none">Keine</button></div>
        ${seg('noRepeat', [[true, 'Ohne Wiederholung'], [false, 'Mit Wiederholung']])}
        <p class="set-note">Spielfarben: Mannschaft 1 ♠ Pik, 2 ♥ Herz, 3 ♦ Karo, 4 ♣ Kreuz.</p></div>`
    : D.mode === 'numbers' ? `<div class="set-row full"><h3>Zahlenbereich · Ziehung</h3>
        <div class="seg stepper">Von <button type="button" data-step="numMin:-1">−</button><b>${D.numMin}</b><button type="button" data-step="numMin:1">+</button>
          &nbsp; bis <button type="button" data-step="numMax:-5">−5</button><button type="button" data-step="numMax:-1">−</button><b>${D.numMax}</b><button type="button" data-step="numMax:1">+</button><button type="button" data-step="numMax:5">+5</button></div>
        ${seg('noRepeat', [[true, 'Ohne Wiederholung'], [false, 'Mit Wiederholung']])}</div>`
    : `<div class="set-row full"><h3>Button „Antwort freigeben“</h3>${seg('release', [[true, 'Anzeigen'], [false, 'Ausblenden']])}</div>`;
  $('#setBody').innerHTML = `
    <h3>Mannschaften</h3>${seg('teamCount', [[2, '2'], [3, '3'], [4, '4']])}
    <div class="set-teams" style="margin-top:12px">${D.teams.map(teamBlock).join('')}</div>
    <div class="set-grid">
      <div class="set-row"><h3>Kategorien</h3>${seg('cats', [3, 4, 5, 6].map(n => [n, n]))}</div>
      <div class="set-row"><h3>Fragen je Kategorie</h3>${seg('qpc', [3, 4, 5].map(n => [n, n]))}</div>
      <div class="set-row"><h3>Countdown je Frage</h3>${seg('timer', [[0, 'Aus'], [15, '15 s'], [30, '30 s'], [45, '45 s'], [60, '60 s'], [90, '90 s']])}</div>
      <div class="set-row"><h3>Punktabzug bei falscher Antwort</h3>${seg('penalty', [[false, 'Aus'], [true, 'An']])}</div>
      <div class="set-row full"><h3>Antwortmodus</h3>${seg('mode', MODES)}</div>
      ${specific}
      <p class="set-row full set-note">Das Spielfeld zeigt die ersten ${D.cats} Kategorien mit je ${D.qpc} Fragen des aktuellen Quiz (enthält ${Q.categories.length} Kategorien).</p>
    </div>`;
}
function openSettings() { D = clone(S); renderSettings(); show('#setOv'); }
function applySettings() {
  D.teams.forEach((t, i) => { t.name = t.name.trim() || 'Team ' + (i + 1); });
  D.pool = VALUES.map(v => v.k).filter(k => D.pool.includes(k));
  S = D;
  G.used = G.used.filter(k => S.pool.includes(k));
  const range = numRange(); G.nused = G.nused.filter(n => range.includes(n));
  if (G.num && !range.includes(G.num)) G.num = null;
  save(); applyTheme(); hide('#setOv');
}
$('#setBody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.k) D[d.k] = JSON.parse(d.v);
  else if (d.tcolor) D.teams[d.tcolor].color = d.c;
  else if (d.pool) D.pool = D.pool.includes(d.pool) ? D.pool.filter(x => x !== d.pool) : D.pool.concat(d.pool);
  else if (d.poolset) D.pool = d.poolset === 'all' ? VALUES.map(v => v.k) : [];
  else if (d.step) {
    const [k, n] = d.step.split(':');
    D[k] = Math.max(1, Math.min(99, D[k] + +n));
    if (k === 'numMin') D.numMin = Math.min(D.numMin, D.numMax); else D.numMax = Math.max(D.numMax, D.numMin);
  } else return;
  renderSettings();
});
$('#setBody').addEventListener('input', e => {
  const d = e.target.dataset;
  if (d.tname) D.teams[d.tname].name = e.target.value;
  if (d.tcolorIn) D.teams[d.tcolorIn].color = e.target.value;
});
$('#setBody').addEventListener('change', e => { if (e.target.dataset.tcolorIn) renderSettings(); });

/* ---------- Fragen verwalten ---------- */
function msg(type, html) { const m = $('#qmMsg'); m.className = 'msg ' + (type || ''); m.innerHTML = html || ''; }
const errList = errs => `<b>Bitte korrigieren:</b><ul>${errs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
const lib = () => store.get(KEY.lib, []);
const countQ = q => q.categories.reduce((n, c) => n + c.questions.length, 0);

function openQM(t) { E = clone(Q); setTab(t || 'edit'); show('#qmOv'); }
function setTab(t) {
  tab = t; msg();
  $$('.tabs [data-tab]').forEach(b => b.classList.toggle('sel', b.dataset.tab === t));
  const body = $('#qmBody'), foot = $('#qmFoot');
  if (t === 'edit') {
    body.innerHTML = `
      <div class="meta"><label><h3>Titel</h3><input type="text" data-e="title" value="${esc(E.title)}"></label>
        <label><h3>Fach</h3><input type="text" data-e="subject" value="${esc(E.subject)}"></label>
        <label><h3>Klasse</h3><input type="text" data-e="grade" value="${esc(E.grade)}"></label></div>
      ${E.categories.map((c, ci) => `<div class="cat-ed"><div class="ch">
          <input type="text" data-e="c.${ci}.name" value="${esc(c.name)}" placeholder="Kategoriename">
          <button type="button" class="add" data-act="addq" data-c="${ci}"${c.questions.length >= 5 ? ' disabled' : ''}>+ Frage</button>
          <button type="button" class="x" data-act="delc" data-c="${ci}" aria-label="Kategorie löschen">✕</button></div>
        <div class="lbls"><span>Punkte</span><span>Frage</span><span>Musterlösung</span><span></span></div>
        ${c.questions.map((q, qi) => `<div class="q-ed">
          <input type="number" min="1" step="100" data-e="c.${ci}.q.${qi}.points" value="${esc(q.points)}">
          <textarea rows="1" data-e="c.${ci}.q.${qi}.question">${esc(q.question)}</textarea>
          <input type="text" data-e="c.${ci}.q.${qi}.answer" value="${esc(q.answer)}">
          <button type="button" class="x" data-act="delq" data-c="${ci}" data-q="${qi}" aria-label="Frage löschen">✕</button></div>`).join('')}
        </div>`).join('')}
      ${E.categories.length < 6 ? '<button type="button" class="add" data-act="addc">+ Kategorie</button>' : ''}`;
    foot.innerHTML = '<button type="button" class="btn navy" data-act="export">Als JSON exportieren</button>' +
      '<button type="button" class="btn navy" data-act="csv">Als Excel-Tabelle</button>' +
      '<button type="button" class="btn navy" data-act="save">Lokal speichern</button>' +
      '<button type="button" class="btn gold" data-act="use">Prüfen &amp; spielen</button>';
  } else if (t === 'import') {
    body.innerHTML = `<div class="import-grid">
      <div class="drop">JSON- oder Excel-Datei (CSV) laden<button type="button" class="btn gold" data-act="file">Datei wählen</button>
        <button type="button" class="btn navy" data-act="tpl" style="margin-top:14px">Leere Excel-Vorlage</button>
        <p class="set-note" style="margin-top:14px">Excel: Vorlage ausfüllen und als „CSV UTF-8“ speichern.</p></div>
      <div><h3>JSON-Text einfügen</h3><textarea id="pasteIn" spellcheck="false" placeholder='{ "title": "…", "subject": "…", "grade": 7, "categories": [ … ] }'></textarea></div></div>`;
    foot.innerHTML = '<button type="button" class="btn gold" data-act="paste">Prüfen &amp; Vorschau öffnen</button>';
  } else if (t === 'ready') {
    body.innerHTML = `<div class="set-list">${BUILTIN.concat([SAMPLE]).map((q, i) => `<div class="set-item"><div><b>${esc(q === SAMPLE ? 'Beispielquiz: ' + q.title : q.title)}</b>
        <small>Fest eingebaut · Klasse ${esc(q.grade)} · ${q.categories.map(c => esc(c.name)).join(', ')} · ${countQ(q)} Fragen</small></div>
        <button type="button" class="btn ghost" data-act="look" data-i="${i}">Ansehen</button>
        <button type="button" class="btn gold" data-act="play" data-i="${i}">Spielen</button></div>`).join('')}</div>`;
    foot.innerHTML = '';
  } else if (t === 'saved') {
    const items = lib();
    body.innerHTML = `<div class="set-list">
      ${items.length ? items.map((it, i) => `<div class="set-item"><div><b>${esc(it.quiz.title)}</b>
        <small>${esc([it.quiz.subject, it.quiz.grade !== '' ? 'Klasse ' + it.quiz.grade : ''].filter(Boolean).join(' · '))} · ${it.quiz.categories.length} Kategorien · ${countQ(it.quiz)} Fragen · gespeichert ${new Date(it.saved).toLocaleDateString('de-DE')}</small></div>
        <button type="button" class="btn navy" data-act="load" data-i="${i}">Laden</button>
        <button type="button" class="btn navy" data-act="exp" data-i="${i}">Export</button>
        <button type="button" class="btn ghost" data-act="del" data-i="${i}">Löschen</button></div>`).join('')
      : '<p class="empty-note">Noch keine eigenen Sammlungen gespeichert. Im Reiter „Aktuelles Quiz“ auf „Lokal speichern“ tippen.</p>'}</div>`;
    foot.innerHTML = '';
  } else {
    body.innerHTML = `<div class="prompt-grid"><div>
      <label><span>Unterrichtsfach</span><input type="text" data-p="subject" value="${esc(PR.subject)}" placeholder="z. B. Religion"></label>
      <label><span>Klassenstufe</span><input type="text" data-p="grade" value="${esc(PR.grade)}" placeholder="z. B. 7"></label>
      <label><span>Unterrichtsthema</span><input type="text" data-p="topic" value="${esc(PR.topic)}" placeholder="z. B. Die Reformation"></label>
      <div class="two"><label><span>Kategorien</span><div class="seg">${[3, 4, 5, 6].map(n => `<button type="button" data-pk="cats" data-v="${n}" class="${PR.cats === n ? 'sel' : ''}">${n}</button>`).join('')}</div></label>
        <label><span>Fragen je Kategorie</span><div class="seg">${[3, 4, 5].map(n => `<button type="button" data-pk="qpc" data-v="${n}" class="${PR.qpc === n ? 'sel' : ''}">${n}</button>`).join('')}</div></label></div>
      <label><span>Zusätzliche inhaltliche Vorgaben</span><textarea rows="5" data-p="extra" placeholder="z. B. Schwerpunkt auf Luthers Leben, keine Jahreszahlen außer 1517">${esc(PR.extra)}</textarea></label>
      </div><div><h3>Prompt für eine externe KI-Anwendung</h3><textarea id="promptOut" readonly>${esc(buildPrompt())}</textarea></div></div>`;
    foot.innerHTML = '<button type="button" class="btn ghost" data-tab-go="import">Antwort der KI importieren</button><button type="button" class="btn gold" data-act="copy">Prompt kopieren</button>';
  }
}
function buildPrompt() {
  const p = PR, pts = Array.from({ length: p.qpc }, (_, i) => (i + 1) * 100);
  const subject = p.subject.trim() || '[Fach]', grade = p.grade.trim() || '[Klassenstufe]', topic = p.topic.trim() || '[Thema]';
  const ex = { title: topic, subject, grade: /^\d+$/.test(grade) ? +grade : grade,
    categories: [{ name: 'Kategoriename', questions: pts.map(x => ({ points: x, question: 'Fragetext', answer: 'Musterlösung' })) }] };
  return `Du bist eine erfahrene Lehrkraft und erstellst ein Jeopardy-Quiz für den Unterricht.

Fach: ${subject}
Klassenstufe: ${grade}
Thema: ${topic}

Umfang: genau ${p.cats} Kategorien mit jeweils genau ${p.qpc} Fragen. Punktwerte in jeder Kategorie: ${pts.join(', ')}.

Anforderungen:
- Alle Fragen sind altersgerecht für Klassenstufe ${grade} formuliert und fachlich korrekt.
- Der Schwierigkeitsgrad steigt mit dem Punktwert an (${pts[0]} = leicht, ${pts[pts.length - 1]} = anspruchsvoll).
- Jede Frage hat genau eine eindeutige, kurze Musterlösung (Stichwort oder kurzer Satz).
- Die Kategorien behandeln unterschiedliche Teilaspekte des Themas, ohne Wiederholungen.
- Die Antwort ist nicht bereits in der Frage enthalten.
- Kategorienamen sind kurz (höchstens drei Wörter).
${p.extra.trim() ? `- Zusätzliche Vorgaben: ${p.extra.trim()}\n` : ''}
Ausgabe: Antworte ausschließlich mit gültigem JSON – ohne Einleitung, ohne Erklärungen, ohne Markdown-Codeblock. Verwende exakt dieses Format mit genau diesen Feldnamen und gib alle ${p.cats} Kategorien vollständig aus:

${JSON.stringify(ex, null, 2)}`;
}
function setPath(path, v) {
  const p = path.split('.');
  if (p.length === 1) { E[p[0]] = p[0] === 'grade' && /^\d+$/.test(v.trim()) ? +v.trim() : v; return; }
  const c = E.categories[+p[1]];
  if (p[2] === 'name') c.name = v;
  else c.questions[+p[3]][p[4]] = p[4] === 'points' ? (v === '' ? '' : Number(v)) : v;
}
function download(quiz) {
  const blob = new Blob([JSON.stringify(quiz, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (quiz.title || 'quiz').replace(/[^\wäöüÄÖÜß-]+/g, '_').slice(0, 60) + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
/* Excel über CSV (Semikolon, UTF-8 mit BOM) */
function saveFile(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const csvCell = v => /[;"\n\r]/.test(v = String(v == null ? '' : v)) ? '"' + v.replace(/"/g, '""') + '"' : v;
function exportCsv(q, name) {
  const rows = [['Titel', q.title], ['Fach', q.subject], ['Klasse', q.grade], [], ['Kategorie', 'Punkte', 'Frage', 'Lösung']];
  q.categories.forEach(c => c.questions.forEach(x => rows.push([c.name, x.points, x.question, x.answer])));
  saveFile(name || (q.title || 'quiz').replace(/[^\wäöüÄÖÜß-]+/g, '_').slice(0, 60) + '.csv', '\ufeff' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
}
const TPL = { title: 'Mein Quiz', subject: '', grade: '', categories: [1, 2, 3, 4, 5, 6].map(n => ({ name: 'Kategorie ' + n, questions: [1, 2, 3, 4, 5].map(k => ({ points: k * 100, question: '', answer: '' })) })) };
function parseCsv(t) {
  t = t.replace(/^\ufeff/, '');
  const first = t.split(/\r?\n/).find(l => l.trim()) || '', sep = ['\t', ';', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  row.push(cell); rows.push(row);
  const o = { title: '', subject: '', grade: '', categories: [] }, meta = { titel: 'title', fach: 'subject', klasse: 'grade' };
  let body = false;
  rows.forEach(r => {
    const c = r.map(x => x.trim()), k = c[0].toLowerCase();
    if (!body) { if (meta[k]) o[meta[k]] = c[1] || ''; else if (k === 'kategorie') body = true; return; }
    if (!c[0] || !c[2]) return;
    let cat = o.categories.find(x => x.name === c[0]);
    if (!cat) o.categories.push(cat = { name: c[0], questions: [] });
    cat.questions.push({ points: Number(c[1]) || (cat.questions.length + 1) * 100, question: c[2], answer: c[3] || '' });
  });
  return o;
}
function importText(txt, csv) {
  if (csv) {
    const r = validate(parseCsv(txt));
    if (!r.ok) return msg('err', errList(r.errors));
    E = r.quiz; setTab('edit');
    return msg('ok', `Import erfolgreich: ${E.categories.length} Kategorien, ${countQ(E)} Fragen. Bitte prüfen und mit „Prüfen &amp; spielen“ übernehmen.`);
  }
  let o;
  try { o = JSON.parse(txt.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')); }
  catch (err) { return msg('err', errList(['Der Text ist kein gültiges JSON. Häufige Ursachen: fehlende Kommas, Anführungszeichen oder Klammern. (' + err.message + ')'])); }
  const r = validate(o);
  if (!r.ok) return msg('err', errList(r.errors));
  E = r.quiz; setTab('edit');
  msg('ok', `Import erfolgreich: ${E.categories.length} Kategorien, ${countQ(E)} Fragen. Bitte prüfen, ggf. bearbeiten und mit „Prüfen &amp; spielen“ übernehmen.`);
}
function copyText(txt) {
  const fallback = () => { const t = $('#promptOut'); t.select(); try { document.execCommand('copy'); toast('Prompt kopiert'); } catch (e) { toast('Bitte manuell kopieren'); } };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => toast('Prompt kopiert'), fallback);
  else fallback();
}
function useQuiz(quiz, allCats) {
  const go = () => {
    Q = quiz;
    if (allCats) S.cats = Math.min(6, Math.max(3, quiz.categories.length));
    newGame(); applyTheme(); hide('#qmOv'); toast('Quiz übernommen – neues Spiel gestartet');
  };
  if (Object.keys(G.played).length || G.scores.some(x => x)) confirmBox('Quiz übernehmen?', 'Das laufende Spiel wird dabei zurückgesetzt.', 'Übernehmen', go);
  else go();
}
function qmAction(b) {
  const a = b.dataset.act, ci = +b.dataset.c, i = +b.dataset.i;
  if (a === 'addq') { const qs = E.categories[ci].questions; qs.push({ points: (qs.length + 1) * 100, question: '', answer: '' }); setTab('edit'); }
  else if (a === 'delq') { E.categories[ci].questions.splice(+b.dataset.q, 1); setTab('edit'); }
  else if (a === 'addc') { E.categories.push({ name: '', questions: [1, 2, 3, 4, 5].map(n => ({ points: n * 100, question: '', answer: '' })) }); setTab('edit'); $('#qmBody').scrollTop = 1e6; }
  else if (a === 'delc') { E.categories.splice(ci, 1); setTab('edit'); }
  else if (a === 'export' || a === 'save' || a === 'use') {
    const r = validate(E);
    if (!r.ok) return msg('err', errList(r.errors));
    if (a === 'export') { download(r.quiz); msg('ok', 'Export gestartet.'); }
    else if (a === 'save') {
      const l = lib(), n = l.findIndex(it => it.quiz.title === r.quiz.title);
      const it = { saved: Date.now(), quiz: r.quiz };
      if (n >= 0) l[n] = it; else l.push(it);
      store.set(KEY.lib, l);
      msg('ok', n >= 0 ? `Sammlung „${esc(r.quiz.title)}“ aktualisiert.` : `Sammlung „${esc(r.quiz.title)}“ lokal gespeichert.`);
    } else {
      useQuiz(r.quiz);
    }
  }
  else if (a === 'play') useQuiz(clone(BUILTIN.concat([SAMPLE])[i]), true);
  else if (a === 'look') { E = clone(BUILTIN.concat([SAMPLE])[i]); setTab('edit'); msg('ok', 'Fertiges Quiz geladen. Mit „Prüfen &amp; spielen“ übernehmen.'); }
  else if (a === 'file') $('#fileIn').click();
  else if (a === 'tpl') exportCsv(TPL, 'Jeopardy-Vorlage.csv');
  else if (a === 'csv') { const r = validate(E); if (!r.ok) return msg('err', errList(r.errors)); exportCsv(r.quiz); msg('ok', 'Excel-Tabelle (CSV) wird heruntergeladen.'); }
  else if (a === 'paste') { const t = $('#pasteIn').value; if (!t.trim()) return msg('err', 'Bitte zuerst JSON-Text einfügen.'); importText(t); }
  else if (a === 'load') { E = clone(lib()[i].quiz); setTab('edit'); msg('ok', 'Sammlung geladen. Vorschau prüfen und mit „Prüfen &amp; spielen“ übernehmen.'); }
  else if (a === 'exp') download(lib()[i].quiz);
  else if (a === 'del') {
    const it = lib()[i];
    confirmBox('Sammlung löschen?', `„${it.quiz.title}“ wird aus dem lokalen Speicher dieses Browsers gelöscht.`, 'Löschen', () => {
      const l = lib(); l.splice(i, 1); store.set(KEY.lib, l); hide('#confirmOv'); setTab('saved'); toast('Sammlung gelöscht');
    });
  }
  else if (a === 'copy') copyText($('#promptOut').value);
}
$('#qmOv').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tab) setTab(b.dataset.tab);
  else if (b.dataset.tabGo) setTab(b.dataset.tabGo);
  else if (b.dataset.pk) { PR[b.dataset.pk] = +b.dataset.v; setTab('prompt'); }
  else if (b.dataset.act) qmAction(b);
});
$('#qmOv').addEventListener('input', e => {
  const d = e.target.dataset;
  if (d.e) setPath(d.e, e.target.value);
  if (d.p) { PR[d.p] = e.target.value; $('#promptOut').value = buildPrompt(); }
});
$('#fileIn').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  if (/\.xlsx?$/i.test(f.name)) { e.target.value = ''; return msg('err', 'Bitte die Tabelle in Excel über „Speichern unter“ als „CSV UTF-8 (durch Trennzeichen getrennt)“ speichern und diese Datei laden.'); }
  const r = new FileReader();
  r.onload = () => importText(String(r.result), /\.(csv|txt|tsv)$/i.test(f.name));
  r.onerror = () => msg('err', 'Die Datei konnte nicht gelesen werden.');
  r.readAsText(f); e.target.value = '';
});

/* ---------- Vollbild ---------- */
function toggleFs() {
  const d = document, el = d.documentElement;
  if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
  else { const r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el); if (r && r.catch) r.catch(() => toast('Vollbild nicht verfügbar')); }
}

/* ---------- Ereignisse ---------- */
$('#board').addEventListener('click', e => { const c = e.target.closest('.cell'); if (c) openQ(c); });
$('#awards').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !cur) return;
  if (b.dataset.award) award(+b.dataset.award);
  else if (b.dataset.pen) penalty(+b.dataset.pen);
  else if (b.id === 'noScore') noScore();
});
$('#showAns').addEventListener('click', showAnswer);
$('#qBack').addEventListener('click', closeQ);
$('#callBtn').addEventListener('click', primary);
$('#pickBtn').addEventListener('click', openPicker);
$('#pickGrid').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) openCard(b.dataset.k, false); });
$('#clearUsed').addEventListener('click', () => { if (S.mode === 'numbers') G.nused = []; else G.used = []; save(); renderChip(); openPicker(); });
$('#undoBtn').addEventListener('click', undo);
$('#quizBtn').addEventListener('click', () => openQM('ready'));
$('#setBtn').addEventListener('click', openSettings);
$('#setApply').addEventListener('click', applySettings);
$('#fsBtn').addEventListener('click', toggleFs);
$('#endBtn').addEventListener('click', () => confirmBox('Spiel beenden?', 'Der aktuelle Punktestand wird als Endergebnis angezeigt.', 'Spiel beenden', () => { hide('#confirmOv'); endGame(); }));
$('#newBtn').addEventListener('click', () => confirmBox('Neues Spiel starten?', 'Punktestände und gespielte Felder werden zurückgesetzt. Das Quiz bleibt erhalten.', 'Neues Spiel', newGame));
$('#endNew').addEventListener('click', newGame);
$('#cfYes').addEventListener('click', () => { const f = cfFn; cfFn = null; hide('#confirmOv'); if (f) f(); });
$$('.overlay').forEach(o => o.addEventListener('click', e => {
  if (e.target.closest('[data-close]') || (e.target === o && o.id === 'cardOv')) { o.classList.remove('show'); if (o.id === 'cardOv') cardToken++; }
}));
document.addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea')) return;
  const open = $$('.overlay.show').pop();
  if (open) { if (e.key === 'Escape') open.classList.remove('show'); return; }
  if (cur) {
    if (e.key === ' ' && !(S.mode === 'team' && !S.release)) { e.preventDefault(); primary(); }
    else if (e.key === 'Enter') showAnswer();
    return;
  }
  if ((e.key === 'z' && (e.ctrlKey || e.metaKey)) || e.key === 'Backspace') { e.preventDefault(); undo(); }
  else if (e.key.toLowerCase() === 'f') toggleFs();
});
addEventListener('resize', fit);

/* ---------- Start ---------- */
fit(); applyTheme();
