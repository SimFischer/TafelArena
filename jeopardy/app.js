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
  steal: false, stealPick: 'random', stealSeen: true, img: false, math: false, // Abstauben (stealSeen: auch nach „Lösung zeigen“) · Bilder in Fragen und Formeln sind zuschaltbar
  mode: 'team', release: true, pool: VALUES.map(v => v.k), noRepeat: true, numMin: 1, numMax: 30,
  // Bonusrunde & Stechen
  bonusOn: true, bonusN: 3, bonusPts: 300, bonusTime: 30, bonusType: 'mix', bonusOrder: 'random', bonusMulti: true, tieOn: true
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
/* Bonusfragen der fertigen Quizze (gehören zum jeweiligen Quiz, keine Wiederholung der regulären Fragen) */
const KQ = (question, answer) => ({ type: 'knowledge', question, answer });
const EQ = (question, answer, unit) => ({ type: 'estimate', question, answer, unit });
[
  [KQ('Welches Säugetier kann als einziges aktiv fliegen?', 'Die Fledermaus'),
   KQ('Welche Farbe hat das Blut eines Tintenfischs?', 'Blau'),
   KQ('Welches Säugetier legt Eier? (Ein Beispiel genügt.)', 'Das Schnabeltier (oder der Ameisenigel)'),
   EQ('Wie viele Knochen hat ein erwachsener Mensch?', 206, 'Knochen'),
   EQ('Wie hoch ist die Zugspitze, der höchste Berg Deutschlands?', 2962, 'Meter'),
   EQ('Wie viele Zähne hat ein erwachsener Mensch einschließlich der Weisheitszähne?', 32, 'Zähne')],
  [KQ('Welches Tier hat Fingerabdrücke, die denen des Menschen zum Verwechseln ähnlich sind?', 'Der Koala'),
   KQ('Welcher Planet dreht sich andersherum um die eigene Achse als die Erde?', 'Die Venus'),
   KQ('Wie nennt man ein Wort, das man vorwärts und rückwärts gleich lesen kann, z. B. „Otto“?', 'Palindrom'),
   EQ('Wie viele Herzen hat ein Oktopus?', 3, 'Herzen'),
   EQ('Wie viele Staaten grenzen an Deutschland?', 9, 'Staaten'),
   EQ('Wie hoch ist der Eiffelturm in Paris mit Antennen (Stand 2022)?', 330, 'Meter')],
  [KQ('Welches Metall ist bei Zimmertemperatur flüssig?', 'Quecksilber'),
   KQ('Wer erfand um 1450 in Mainz den Buchdruck mit beweglichen Metalllettern?', 'Johannes Gutenberg'),
   KQ('Wie nennt man die Angst vor Spinnen?', 'Arachnophobie'),
   EQ('In welchem Jahr fiel die Berliner Mauer?', 1989, ''),
   EQ('Wie viele Beine hat ein Hummer?', 10, 'Beine'),
   EQ('Wie viele Kilometer legt Licht im Vakuum in einer Sekunde zurück (gerundet)?', 299792, 'km')],
  [KQ('Welcher Planet ist der heißeste unseres Sonnensystems?', 'Die Venus (nicht Merkur – ihre dichte Atmosphäre hält die Hitze)'),
   KQ('Welches Land hat – mit seinen Überseegebieten – die meisten Zeitzonen der Welt?', 'Frankreich'),
   KQ('Welches Gas macht den größten Teil der Luft aus?', 'Stickstoff (etwa 78 %)'),
   EQ('Wie weit ist der Mond im Durchschnitt von der Erde entfernt?', 384400, 'km'),
   EQ('In welchem Jahr landeten zum ersten Mal Menschen auf dem Mond?', 1969, ''),
   EQ('Wie viele Saiten hat eine klassische Konzertharfe (Pedalharfe)?', 47, 'Saiten')],
  [KQ('Welcher deutsche Physiker entdeckte 1895 die nach ihm benannten Strahlen?', 'Wilhelm Conrad Röntgen'),
   KQ('Wie heißt die Hauptstadt Australiens?', 'Canberra'),
   KQ('Welches Organ bildet das Hormon Insulin?', 'Die Bauchspeicheldrüse'),
   EQ('Wie viele Milliarden Menschen lebten 2024 ungefähr auf der Erde?', 8.2, 'Milliarden'),
   EQ('In welchem Jahr veröffentlichte Martin Luther seine 95 Thesen?', 1517, ''),
   EQ('Wie hoch ist der Mount Everest (Vermessung von 2020)?', 8849, 'Meter')]
].forEach((b, i) => { BUILTIN[i].bonusQuestions = b; });
SAMPLE.bonusQuestions = [
  KQ('Wie heißt der kleinste Staat der Welt?', 'Vatikanstadt'),
  KQ('Welcher Vogel kann sogar rückwärts fliegen?', 'Der Kolibri'),
  KQ('Welcher ist der größte Kontinent der Erde?', 'Asien'),
  EQ('Wie viele Tasten hat ein klassisches Klavier?', 88, 'Tasten'),
  EQ('Wie breit ist ein Fußballtor (Innenmaß)?', 7.32, 'Meter'),
  EQ('Wie lang ist der Äquator ungefähr?', 40075, 'km')
];

/* ---------- Speicher ---------- */
const KEY = { set: 'tafelarena-jeopardy-settings', game: 'tafelarena-jeopardy-game', quiz: 'tafelarena-jeopardy-quiz', lib: 'tafelarena-jeopardy-sammlungen' };
const IMG_OK = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+\/=]+$/; // nur eingebettete Bilder, keine fremden Adressen
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { toast('Speicher voll oder gesperrt – Quiz bitte als JSON exportieren'); return false; } }
};
// bonusUsed: bereits gestellte Bonusfragen (Index) dieser Partie · tb: Ergebnis des Stechens
const NEWGAME = () => ({ scores: [0, 0, 0, 0], played: {}, used: [], card: null, nused: [], num: null, bonusUsed: [], tb: null, turn: Math.random() * S.teamCount | 0 }); // turn: Team am Zug, Startteam wird ausgelost
let S = Object.assign(clone(DEF), store.get(KEY.set, {}));
let Q = store.get(KEY.quiz, null);
if (!validate(Q).ok) Q = clone(SAMPLE);
{ const b = BUILTIN.concat([SAMPLE]).find(x => x.title === Q.title); if (b) Q = clone(b); } // fertige Quizze immer in aktueller Fassung
let G = Object.assign(NEWGAME(), store.get(KEY.game, {}));
let H = [], cur = null, D = null, E = null, tab = 'edit', SC = 1, cardToken = 0;
let PR = { subject: '', grade: '', topic: '', cats: 5, qpc: 5, extra: '', bonus: true, bn: 10, bt: 'mix' };
const save = () => { store.set(KEY.set, S); store.set(KEY.game, G); if (savedQ !== Q) { savedQ = Q; quizSaved = store.set(KEY.quiz, Q); } }; // Quiz (evtl. mit Bildern) nur bei Änderung schreiben
let savedQ = null, quizSaved = true;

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

/* ---------- Formeln: kleine eigene Darstellung für Text zwischen $…$ (ohne Bibliothek, immer maskiert) ---------- */
const SYM = { cdot: '·', times: '×', div: '÷', pm: '±', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', approx: '≈', sim: '∼', infty: '∞', degree: '°', circ: '°', angle: '∠', perp: '⊥', parallel: '∥',
  to: '→', rightarrow: '→', leftarrow: '←', Rightarrow: '⇒', Leftrightarrow: '⇔', rightleftharpoons: '⇌', in: '∈', notin: '∉', subset: '⊂', cup: '∪', cap: '∩', emptyset: '∅', forall: '∀', exists: '∃',
  sum: '∑', prod: '∏', int: '∫', partial: '∂', nabla: '∇', dots: '…', ldots: '…', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', eta: 'η', theta: 'θ', lambda: 'λ', mu: 'μ', nu: 'ν',
  pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω' };
const WORDS = /^(alpha|beta|gamma|delta|epsilon|theta|lambda|mu|pi|rho|sigma|phi|omega|Delta|Sigma|Omega|infty)$/; // auch ohne Backslash
const UPRIGHT = /^([cdkm]m|[km]?g|[cdm]l|ha|min|mol|sin|cos|tan|log|ln|lg|lim|exp|max|mod|und)$/;
const OPS = [['<=>', '⇔'], ['<->', '⇌'], ['->', '→'], ['=>', '⇒'], ['<=', '≤'], ['>=', '≥'], ['!=', '≠'], ['+-', '±'], ['*', '·'], ['=', '='], ['<', '&lt;'], ['>', '&gt;'], ['+', '+'], ['-', '−']];
function mathHtml(s) {
  let p = 0;
  const at = t => s.startsWith(t, p), ws = () => { while (s[p] === ' ') p++; };
  const frac = (a, b) => '<span class="mf"><span>' + a + '</span><span>' + b + '</span></span>';
  const root = (x, n) => (n ? '<sup class="mn">' + n + '</sup>' : '') + '<span class="mr"><svg viewBox="0 0 10 20" preserveAspectRatio="none"><path d="M0 12 3 10 6 19 10 .6"/></svg><span>' + x + '</span></span>';
  const raw = () => { ws(); if (s[p] !== '{') return s[p++] || ''; let d = 0, a = p + 1; do { if (s[p] === '{') d++; if (s[p] === '}') d--; p++; } while (p < s.length && d); return s.slice(a, d ? p : p - 1); };
  const letter = w => /^[a-z]{1,3}$/.test(w) && !UPRIGHT.test(w) ? '<i>' + w + '</i>' : esc(w); // Variablen kursiv, Einheiten und Funktionen gerade
  const arg = () => { // Argument von ^ _ \frac: {Gruppe}, (Klammer) bleibt sichtbar, Zahl mit Vorzeichen oder ein Zeichen
    ws();
    if (s[p] === '{') { p++; return seq('}'); }
    const m = /^[+-]?\d+(?:[.,]\d+)?/.exec(s.slice(p)); if (m) { p += m[0].length; return m[0].replace('-', '−'); }
    if (s[p] === '\\' || s[p] === '(') return atom('').h;
    const c = s[p++] || ''; return c === '-' ? '−' : letter(c);
  };
  const rootArg = () => {
    let n = ''; ws();
    if (s[p] === '[') { const e = s.indexOf(']', p); if (e > 0) { n = esc(s.slice(p + 1, e)); p = e + 1; } }
    ws(); if (s[p] === '(' || s[p] === '{') { const c = s[p++] === '(' ? ')' : '}'; return root(seq(c), n); }
    return root(arg(), n);
  };
  function atom(prev) { // h: HTML · f: darf Zähler/Nenner sein · bare: Inhalt ohne Klammern · t: Art
    const r = s.slice(p); let m;
    if (s[p] === '{') { p++; const h = seq('}'); return { h, f: true, t: 'x' }; }
    if (s[p] === '(') { p++; const h = seq(')'); return { h: '(' + h + ')', bare: h, f: prev !== 'a', t: 'x' }; }
    if ((m = /^\d+(?:[.,]\d+)*/.exec(r))) { p += m[0].length; return { h: m[0], f: true, t: 'n' }; }
    if ((m = /^\\([A-Za-z]+)/.exec(r))) {
      p += m[0].length; const c = m[1];
      if (/^[dt]?frac$/.test(c)) { const a = arg(), b = arg(); return { h: frac(a, b), f: true, t: 'x' }; }
      if (c === 'sqrt') return { h: rootArg(), f: true, t: 'x' };
      if (c === 'ce') return { h: mathHtml(raw().replace(/([A-Za-z)\]])(\d+)/g, '$1_{$2}').replace(/\^(\d*[+-])/g, '^{$1}')), t: 'x' };
      if (/^(text|mathrm|mathbf|operatorname)$/.test(c)) return { h: esc(raw()), t: 'x' };
      if (/^(left|right|displaystyle)$/.test(c)) return { h: '', t: prev };
      if (/^q?quad$/.test(c)) return { h: '&emsp;', t: 'o' };
      return SYM[c] ? { h: SYM[c], t: /[→←⇒⇔⇌≤≥≠≈·×÷±∈]/.test(SYM[c]) ? 'o' : 'x', rel: 1 } : { h: esc(c), t: 'x' };
    }
    if (s[p] === '\\') { p += 2; const c = s[p - 1] || ''; return { h: /[,;:! ]/.test(c) ? '&thinsp;' : esc(c), t: prev }; }
    if ((m = /^[A-Za-zÄÖÜäöüß]+/.exec(r))) {
      p += m[0].length; const w = m[0];
      if (/^(sqrt|wurzel)$/i.test(w) && /^\s*[({[]/.test(s.slice(p))) return { h: rootArg(), f: true, t: 'x' };
      return WORDS.test(w) ? { h: SYM[w], f: true, t: 'a' } : { h: letter(w), f: w.length === 1, t: 'a' };
    }
    const op = OPS.find(o => at(o[0]));
    if (op) { p += op[0].length; return { h: op[1], t: 'o' }; }
    return { h: esc(s[p++]), t: 'x' };
  }
  function seq(stop) {
    let out = '', prev = '', gap = false;
    while (p < s.length && s[p] !== stop) {
      if (s[p] === ' ') { p++; gap = true; continue; }
      const a = atom(prev); let h = a.h, plain = true;
      while (s[p] === '^' || s[p] === '_') { const t = s[p++] === '^' ? 'sup' : 'sub'; h += '<' + t + '>' + arg() + '</' + t + '>'; plain = false; }
      if (a.f && s[p] === '/') {
        const q = p++; ws(); const b = p < s.length && s[p] !== stop ? atom('') : {};
        if (b.f) {
          let d = b.bare != null && !/[\^_]/.test(s[p] || '') ? b.bare : b.h;
          while (s[p] === '^' || s[p] === '_') { const t = s[p++] === '^' ? 'sup' : 'sub'; d += '<' + t + '>' + arg() + '</' + t + '>'; }
          h = frac(plain && a.bare != null ? a.bare : h, d);
        } else p = q;
      }
      if (a.t === 'o') out += prev && prev !== 'o' && p < s.length && s[p] !== stop ? '&thinsp;' + h + '&thinsp;' : h; // Vorzeichen ohne Abstand
      else out += (gap && prev && prev !== 'o' ? '&thinsp;' : '') + h;
      prev = a.t; gap = false;
    }
    p++; return out;
  }
  let h = ''; while (p < s.length) h += seq(''); // überzählige Klammern werden einfach übergangen
  return h;
}
const FORMULA = /\$([^\s$](?:[^$\n]*[^\s$])?)\$|\\\((.+?)\\\)/g;
const hasMath = t => new RegExp(FORMULA.source).test(t);
function richHtml(t) {
  t = String(t == null ? '' : t); let h = '', i = 0;
  t.replace(FORMULA, (m, a, b, pos) => { h += esc(t.slice(i, pos)) + '<span class="mx">' + mathHtml(a || b) + '</span>'; i = pos + m.length; return m; });
  return h + esc(t.slice(i));
}
const setRich = (el, t) => { if (S.math && hasMath(t)) el.innerHTML = '<div>' + richHtml(t) + '</div>'; else el.textContent = t; };
const quizHas = q => { const l = q.categories.flatMap(c => c.questions).concat(q.bonusQuestions || []); return {
  img: l.some(x => x.image), ansImg: l.some(x => x.answerImage), math: l.some(x => hasMath(x.question) || hasMath(String(x.answer))) }; };

/* ---------- Validierung ---------- */
function copyImgs(from, to) { ['image', 'answerImage'].forEach(k => { if (typeof from[k] === 'string' && IMG_OK.test(from[k])) to[k] = from[k]; }); }
function bonusType(t) { // als Funktionsdeklaration: wird schon beim Laden des gespeicherten Quiz gebraucht
  t = String(t == null ? '' : t).trim().toLowerCase();
  return /^(knowledge|wissen|fun ?fact)/.test(t) ? 'knowledge' : /^(estimate|sch[äa]tz)/.test(t) ? 'estimate' : null;
}
function parseNum(v) { // 653 · "653" · "1.234,5" · "8,2" · "8.2" → Zahl, sonst null
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v == null ? '' : v).trim().replace(/[\s ']/g, '');
  if (!s) return null;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}
const fmtNum = n => Number(n).toLocaleString('de-DE', { maximumFractionDigits: 6 });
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
      const x = { points: p, question: String(q.question == null ? '' : q.question).trim(), answer: String(q.answer == null ? '' : q.answer).trim() };
      copyImgs(q, x);
      list.push(x);
    });
    quiz.categories.push({ name: String(c.name || '').trim(), questions: list });
  });
  // Bonusfragen (optional): knowledge = Textlösung, estimate = Zahl + optionale Einheit
  if (o.bonusQuestions != null) {
    if (!Array.isArray(o.bonusQuestions)) e.push('„bonusQuestions“ muss eine Liste [ … ] sein.');
    else {
      if (o.bonusQuestions.length > 60) e.push(`Zu viele Bonusfragen (${o.bonusQuestions.length}). Erlaubt sind höchstens 60.`);
      const bq = [];
      o.bonusQuestions.forEach((b, bi) => {
        const w = `Bonusfrage ${bi + 1}`;
        if (!b || typeof b !== 'object') return e.push(`${w}: ist kein gültiges Objekt.`);
        const type = bonusType(b.type);
        if (!type) e.push(`${w}: „type“ muss "knowledge" (Wissensfrage) oder "estimate" (Schätzfrage) sein.`);
        if (!str(b.question)) e.push(`${w}: „question“ (Fragetext) fehlt oder ist leer.`);
        const x = { type: type || 'knowledge', question: String(b.question == null ? '' : b.question).trim() };
        if (type === 'estimate') {
          const n = parseNum(b.answer);
          if (n == null) e.push(`${w}: Bei Schätzfragen muss „answer“ eine Zahl sein (z. B. 653).`);
          x.answer = n == null ? '' : n;
          const u = String(b.unit == null ? '' : b.unit).trim(); if (u) x.unit = u;
        } else {
          if (!str(b.answer) && typeof b.answer !== 'number') e.push(`${w}: „answer“ (Musterlösung) fehlt oder ist leer.`);
          x.answer = String(b.answer == null ? '' : b.answer).trim();
        }
        copyImgs(b, x);
        bq.push(x);
      });
      if (bq.length) quiz.bonusQuestions = bq;
    }
  }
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
const allPlayed = () => boardData().flatMap(c => c.qs).filter(Boolean).every(q => G.played[q.key]);
function renderTeams() {
  const turn = allPlayed() ? -1 : G.turn;
  $('#teams').innerHTML = teams().map((t, i) =>
    `<div class="team${G.scores[i] < 0 ? ' neg' : ''}${i === turn ? ' turn' : ''}" data-team="${i}" style="--c:${t.color};--t:${textOn(t.color)};--rgb:${hexRgb(t.color).join(',')}">` +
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
  cur = { key, q: f.q, turn: G.turn, ph: 'turn', out: [], sel: [], st: null, wrong: false, seen: false };
  $('#qCat').textContent = f.cat; $('#qPts').textContent = f.q.points;
  setRich($('#qText'), f.q.question); setRich($('#qAnsText'), f.q.answer);
  $('#qAns').classList.remove('show'); $('#showAns').textContent = 'Lösung zeigen';
  renderAwards(); setImg(); fitQ();
  const card = $('#qCard'), r = toStage(cell);
  card.setAttribute('style', themeVars(+key.split('-')[0]));
  card.classList.remove('anim'); card.classList.add('closed');
  card.style.transform = `translate(${r.x - 50}px,${r.y - 36}px) scale(${r.w / 1820},${r.h / 1008})`;
  show('#qOv'); void card.offsetWidth;
  card.classList.add('anim'); card.classList.remove('closed'); card.style.transform = '';
  startTimer();
}
function closeQ() { stopTimer(); hide('#qOv'); cur = null; }
function turnChip(i, txt) { // i = null: niemand ist dran
  $('#qTurn').setAttribute('style', i == null ? 'display:none' : tStyle(i));
  if (i != null) $('#qTurn').innerHTML = icon(i) + '<span>' + esc(S.teams[i].name) + txt + '</span>';
}
function renderAwards() {
  const pts = cur.q.points;
  turnChip(cur.turn, ' ist dran');
  if (S.steal) return renderSteal();
  $('#awards').innerHTML = teams().map((t, i) =>
    `<div class="award${i === cur.turn ? ' turn' : ''}" style="--c:${t.color};--t:${textOn(t.color)}"><button class="plus" type="button" data-award="${i}">${icon(i)}<span class="aw"><b>+${pts}</b><span>${esc(t.name)}</span></span></button>` +
    (S.penalty ? `<button class="minus" type="button" data-pen="${i}" aria-label="Punktabzug">−${pts}</button>` : '') + '</div>').join('') +
    '<button id="noScore" class="btn ghost" type="button">Ohne Wertung</button>';
}
/* Abstauben: turn (Team am Zug antwortet) › pick (Meldungen antippen) › draw (Auslosung) › steal (gelostes Team antwortet) › end (niemand wusste es) */
const halfPts = () => Math.round(cur.q.points / 2);
const stealers = () => teams().map((_, i) => i).filter(i => !cur.out.includes(i));
function renderSteal() {
  const c = cur, btn = (a, l, sub, cls) => `<button type="button" class="btn st ${cls}" data-st="${a}">${l}${sub ? `<small>${sub}</small>` : ''}</button>`;
  let h = '';
  if (c.ph !== 'turn') turnChip(c.ph === 'steal' ? c.st : null, ' staubt ab');
  if (c.ph === 'turn' || c.ph === 'steal') {
    const i = c.ph === 'turn' ? c.turn : c.st, p = c.ph === 'turn' ? c.q.points : halfPts();
    const more = !c.seen && (c.ph === 'turn' || stealers().length > 1);
    h = `<div class="st-head" style="${tStyle(i)}">${icon(i)}<span><b>${esc(S.teams[i].name)}</b>${c.ph === 'turn' ? 'antwortet' : 'darf abstauben'}</span></div>` +
      btn('ok', 'Richtig', '+' + p, 'good') +
      btn('no', 'Falsch', [c.ph === 'turn' && S.penalty ? '−' + p : '', more ? 'andere dürfen abstauben' : ''].filter(Boolean).join(' · '), 'bad') +
      btn('skip', 'Ohne Wertung', '', 'ghost');
  } else if (c.ph === 'end') h = '<div class="st-ask"><b>Niemand wusste es</b>Lösung zeigen, dann weiter</div>' + btn('close', 'Weiter', '', 'gold');
  else {
    const n = c.sel.length, low = S.stealPick === 'low';
    h = `<div class="st-ask"><b>Wer will abstauben?</b>Meldungen antippen · +${halfPts()}</div>` + stealers().map(i =>
      `<button type="button" class="b-team pick${c.sel.includes(i) ? ' sel' : ''}${c.ph === 'draw' ? (c.hop === i ? ' hop' : ' dim') : ''}" style="${tStyle(i)}" data-sel="${i}">${icon(i)}<span><b>${esc(S.teams[i].name)}</b></span><i class="ck">✓</i></button>`).join('') +
      (n ? btn('draw', n === 1 ? 'Los geht’s' : low ? 'Entscheiden' : 'Auslosen', '', 'gold') : btn('none', 'Niemand', '', 'ghost'));
  }
  $('#awards').innerHTML = h;
  $('#awards').classList.toggle('busy', c.ph === 'draw');
}
function toSteal() {
  const l = stealers();
  if (l.length && !cur.seen) setAnswer(false); // Lösung wieder verdecken, bevor die anderen an der Reihe sind
  if (!l.length || cur.seen) { if (cur.seen) return noScore(); cur.ph = 'end'; stopTimer(); }
  else if (l.length === 1) { cur.ph = 'steal'; cur.st = l[0]; startTimer(); }
  else { cur.ph = 'pick'; cur.sel = cur.sel.filter(i => l.includes(i)); stopTimer(); }
  renderSteal();
}
function drawStealer() { // Los unter allen Meldungen; Option „low“: wenigste Punkte zuerst, bei Gleichstand Los
  const c = cur; let l = c.sel.slice();
  if (!c.seen) setAnswer(false);
  if (S.stealPick === 'low') { const m = Math.min(...l.map(i => G.scores[i])); l = l.filter(i => G.scores[i] === m); }
  const win = l[Math.random() * l.length | 0], done = () => { c.ph = 'steal'; c.st = win; renderSteal(); restart($('.st-head'), 'pop'); startTimer(); };
  if (l.length === 1) return done();
  c.ph = 'draw'; let n = 0; const steps = l.length * 5 + l.indexOf(win);
  const hop = () => {
    if (cur !== c) return;
    c.hop = l[n % l.length]; renderSteal();
    if (n++ < steps) setTimeout(hop, 70 + n * n * 1.1); else setTimeout(() => cur === c && done(), 650);
  };
  hop();
}
function stealAct(a) {
  const c = cur;
  if (c.ph === 'draw') return;
  if (a === 'ok') award(c.ph === 'turn' ? c.turn : c.st, c.ph === 'turn' ? c.q.points : halfPts());
  else if (a === 'no') { if (c.ph === 'turn') c.wrong = true; c.out.push(c.ph === 'turn' ? c.turn : c.st); toSteal(); }
  else if (a === 'draw') drawStealer();
  else if (a === 'none') { if (c.seen) noScore(); else { c.ph = 'end'; renderSteal(); } }
  else noScore();
}
// Bild zur Frage; nach dem Aufdecken ggf. das Lösungsbild ganz groß (Layout .big) – für Spielfeld- und Bonusfragen
function putImg(card, btn, q, on) {
  const big = !!(on && q && q.answerImage), src = big ? q.answerImage : S.img && q ? q.image : null, im = btn.querySelector('img');
  card.classList.toggle('big', big); btn.classList.toggle('off', !src);
  if (src) im.src = src; else im.removeAttribute('src');
  return big;
}
const setImg = () => putImg($('#qCard'), $('#qImg'), cur.q, $('#qAns').classList.contains('show'));
function fitBig(box, el, qText) { // Lösung neben dem Bild so groß wie möglich, Frage quer darüber
  const room = box.clientHeight - box.querySelector('small').offsetHeight - 38; let f = 84;
  el.style.fontSize = f + 'px';
  while ((el.offsetHeight > room || el.scrollWidth > el.clientWidth + 1) && f > 20) el.style.fontSize = (f -= 2) + 'px';
  fitText(qText, 56, 24);
}
function setAnswer(on) {
  $('#qAns').classList.toggle('show', on); $('#showAns').textContent = on ? 'Lösung verbergen' : 'Lösung zeigen';
  if (on && !S.stealSeen && !cur.seen) { cur.seen = true; if (S.steal && (cur.ph === 'turn' || cur.ph === 'steal')) renderSteal(); } // Einstellung „Gesperrt“: nach dem Aufdecken kann niemand mehr abstauben
  setImg(); fitQ();
}
const showAnswer = () => setAnswer(!$('#qAns').classList.contains('show'));
function fitQ() {
  const a = $('#qAnsText');
  if ($('#qCard').classList.contains('big')) return fitBig($('#qAns'), a, $('#qText'));
  let f = 56; a.style.fontSize = f + 'px'; while (a.scrollWidth > a.clientWidth + 1 && f > 24) a.style.fontSize = (f -= 2) + 'px';
  fitText($('#qText'), $('#qImg').classList.contains('off') ? 80 : 64, 30);
}
// Feld abschließen: Abzug für die falsche Antwort verbuchen, nächstes Team ist am Zug
function endField(played) {
  if (cur.wrong && S.penalty) { G.scores[cur.turn] -= cur.q.points; toast(`−${cur.q.points} Punkte für ${S.teams[cur.turn].name}`); }
  G.played[cur.key] = played; lastKey = cur.key; G.turn = (cur.turn + 1) % S.teamCount;
}
const snap = () => { H.push(clone({ scores: G.scores, played: G.played, turn: G.turn })); if (H.length > 200) H.shift(); };

function award(i, pts = cur.q.points) {
  snap(); endField({ t: i }); renderTeams();
  const from = G.scores[i]; G.scores[i] += pts; save();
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
  snap(); endField({ t: null }); save();
  closeQ(); renderBoard(); renderTeams(); checkEnd(300);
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
function countUp(i, from, to, quiet) {
  const el = $$('.team')[i], num = el.querySelector('.ts'), t0 = performance.now();
  restart(el, 'bump');
  const step = now => {
    const k = Math.min(1, (now - t0) / 700);
    num.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step); else { el.classList.toggle('neg', to < 0); markLead(); if (!quiet) checkEnd(500); }
  };
  requestAnimationFrame(step);
}
function checkEnd(delay) {
  const all = boardData().flatMap(c => c.qs).filter(Boolean);
  if (all.length && all.every(q => G.played[q.key])) setTimeout(() => endGame(false), delay);
}
/* ---------- Spielende: vorläufiges Ergebnis (Bonusrunde/Stechen wählbar) und Endergebnis ---------- */
const ranking = () => teams().map((t, i) => Object.assign({ i, s: G.scores[i] }, t)).sort((a, b) => b.s - a.s);
const leaders = () => { const l = ranking(); return l.filter(t => t.s === l[0].s).map(t => t.i).sort((a, b) => a - b); };
// Ergebnis des Stechens gilt nur, solange sich der Punktestand seitdem nicht verändert hat
const tbValid = () => G.tb && JSON.stringify(G.tb.scores) === JSON.stringify(G.scores.slice(0, S.teamCount)) ? G.tb : null;
const bonusPool = type => (Q.bonusQuestions || []).map((b, i) => i).filter(i => !G.bonusUsed.includes(i) && (type === 'mix' || Q.bonusQuestions[i].type === type));
function endGame(final) {
  closeQ(); hideBonus();
  const list = ranking(), top = leaders(), tb = tbValid(), tie = top.length > 1;
  const win = tie && tb && tb.winner != null ? tb.winner : null;
  const box = $('#endOv .end-box'), foot = $('#endFoot'), names = ((tb && tb.shared) || top).map(i => S.teams[i].name).join(' & ');
  box.classList.toggle('prelim', !final);
  $('#endRank').innerHTML = list.map((t, n) => `<div style="--c:${t.color}" class="${t.i === win ? 'tbw' : ''}">${n + 1}. ${esc(t.name)}<b>${t.s}</b>${t.i === win ? '<small>★ Stechen gewonnen</small>' : ''}</div>`).join('');
  let note = '';
  if (final) {
    $('.end-title').textContent = tie && win == null ? 'ENDE!' : 'SIEG!';
    $('#endSub').textContent = !tie ? `${list[0].name} gewinnt!` : win != null ? `${S.teams[win].name} gewinnt im Stechen!`
      : (tb ? 'Gemeinsamer erster Platz: ' : 'Gleichstand: ') + names;
    foot.innerHTML = '<button class="btn ghost" type="button" data-close>Weiterspielen</button><button class="btn gold" type="button" data-end="new">Neues Spiel</button>';
    confetti((win != null ? [S.teams[win].color] : top.map(i => S.teams[i].color)).concat('#F2C14E', '#5E88D9', '#F46A8A', '#46C2B5'), 220);
  } else {
    $('.end-title').textContent = 'Vorläufiges Ergebnis';
    $('#endSub').textContent = !tie ? `${list[0].name} führt` : win != null ? `${S.teams[win].name} hat das Stechen gewonnen` : 'Gleichstand: ' + names;
    const pool = bonusPool(S.bonusType), nb = (Q.bonusQuestions || []).length;
    let h = '<button class="btn ghost" type="button" data-close>Zum Spielfeld</button><button class="btn navy" type="button" data-end="final">Spiel beenden</button>';
    if (S.bonusOn) {
      if (!nb) { note = 'Dieses Quiz enthält noch keine Bonusfragen.'; h += '<button class="btn navy" type="button" data-end="edit">Bonusfragen ergänzen</button>'; }
      else if (!pool.length) note = bonusPool('mix').length ? `Keine weiteren ${S.bonusType === 'estimate' ? 'Schätzfragen' : 'Wissensfragen'} mehr – den Fragetyp in den Einstellungen ändern.` : 'Alle Bonusfragen dieses Quiz wurden in dieser Partie bereits gestellt.';
      else h += `<button class="btn gold" type="button" data-end="bonus">★ Bonusrunde starten${pool.length < S.bonusN ? ` (${pool.length} ${pool.length === 1 ? 'Frage' : 'Fragen'})` : ''}</button>`;
    }
    if (S.tieOn && tie && !tb) h += '<button class="btn gold" type="button" data-end="tb">Stechen starten</button>';
    foot.innerHTML = h;
  }
  $('#endNote').textContent = note;
  show('#endOv');
}
function undo() {
  if (!H.length) return toast('Nichts zum Rückgängigmachen');
  const s = H.pop(); G.scores = s.scores; G.played = s.played; G.turn = s.turn; save();
  renderBoard(); renderTeams(); hide('#endOv');
  toast('Letzte Wertung zurückgenommen');
}
function newGame() {
  G = NEWGAME(); H = []; save();
  $$('.overlay').forEach(o => o.classList.remove('show')); closeQ(); hideBonus();
  renderBoard(); renderTeams(); renderChip();
}

/* ---------- Bonusrunde & Stechen ---------- */
// Alle Teams antworten gleichzeitig (Zettel/Whiteboard). Ablauf je Frage:
// ask (Beratung) › collect (nur Schätzfragen: Zahlen erfassen) › present (Antworten zeigen) › judge (Lösung offen, Teams wählen) › done / tbres
let BR = null, bT = null, bLeft = 0;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const tStyle = i => `--c:${S.teams[i].color};--t:${textOn(S.teams[i].color)};--rgb:${hexRgb(S.teams[i].color).join(',')}`;
const tNames = l => l.map(i => S.teams[i].name).join(' & ');
const dev = i => Math.round(Math.abs(BR.est[i] - BR.q.answer) * 1e6) / 1e6;
function closest() { // Teams mit der geringsten Abweichung – nicht abgegebene Schätzungen zählen nicht
  const have = BR.parts.filter(i => BR.est[i] != null);
  if (!have.length) return [];
  const m = Math.min(...have.map(dev));
  return have.filter(i => dev(i) === m);
}
function openBonus(mode) {
  if (mode === 'bonus') {
    const pool = bonusPool(S.bonusType);
    if (!pool.length) return toast('Keine Bonusfragen mehr verfügbar');
    if (S.bonusOrder === 'random') shuffle(pool);
    BR = { mode, queue: pool.slice(0, S.bonusN), n: 0, parts: teams().map((_, i) => i) };
  } else BR = { mode, n: 0, parts: leaders() };
  hide('#endOv'); $('#bonusOv').classList.add('show'); document.body.classList.add('in-bonus');
  nextBonus();
}
function hideBonus() { stopBTimer(); $('#bonusOv').classList.remove('show'); document.body.classList.remove('in-bonus'); BR = null; }
function nextBonus() {
  let i;
  if (BR.mode === 'bonus') i = BR.queue[BR.n];
  else { const p = bonusPool('estimate'); if (p.length) i = S.bonusOrder === 'random' ? p[Math.random() * p.length | 0] : p[0]; } // Stechen: unbenutzte Schätzfragen
  BR.n++;
  if (i === undefined) { Object.assign(BR, { q: null, phase: 'custom', sel: [], est: {} }); return renderBonus(); }
  G.bonusUsed.push(i); save(); // jede Bonusfrage nur einmal je Partie – auch zwischen Bonusrunde und Stechen
  askBonus(Q.bonusQuestions[i]);
}
function askBonus(q) {
  Object.assign(BR, { q, phase: 'ask', sel: [], est: {}, manual: false, awarded: [], win: null, busy: false });
  renderBonus(); bLeft = S.bonusTime; runBTimer();
}
function renderBonus() {
  const R = BR, tb = R.mode === 'tb', q = R.q, est = !!q && q.type === 'estimate', ph = R.phase;
  $('#bCard').className = `ph-${ph}${tb ? ' tb' : ''}`;
  $('#bQuit').textContent = tb ? 'Stechen beenden' : 'Bonusrunde beenden';
  $('#bKick').textContent = tb ? `Stechen · Frage ${R.n}` : `Bonusrunde · Frage ${R.n} von ${R.queue.length}`;
  $('#bType').textContent = !q ? 'Eigene Entscheidungsfrage' : est ? 'Schätzfrage' : 'Wissensfrage';
  $('#bPts').textContent = '+' + S.bonusPts;
  $('#bTimer').classList.toggle('off', ph !== 'ask' || !S.bonusTime);
  setRich($('#bText'), q ? q.question : '');
  setRich($('#bAnsText'), !q ? '' : est ? fmtNum(q.answer) + (q.unit ? ' ' + q.unit : '') : q.answer);
  $('#bAns').classList.toggle('show', /judge|done|tbres/.test(ph));
  $('#bHead').textContent = ph === 'done' ? (R.awarded.length ? `+${S.bonusPts} für ${tNames(R.awarded)}` : 'Diesmal keine Bonuspunkte')
    : ph === 'tbres' ? (R.win != null ? `${S.teams[R.win].name} gewinnt das Stechen!` : `Weiterhin gleichauf: ${tNames(R.parts)}`) : '';
  const unit = est && q.unit ? ' ' + esc(q.unit) : '', estTxt = i => R.est[i] != null ? fmtNum(R.est[i]) + unit : 'keine Schätzung';
  const chip = (i, extra = '', cls = '') => `<div class="b-team${cls}" style="${tStyle(i)}">${icon(i)}<span><b>${esc(S.teams[i].name)}</b>${extra}</span></div>`;
  let t = '';
  if (ph === 'ask') t = tb ? R.parts.map(i => chip(i)).join('') : '';
  else if (ph === 'collect') t = R.parts.map(i => `<label class="b-team b-in" style="${tStyle(i)}">${icon(i)}<span><b>${esc(S.teams[i].name)}</b>` +
    `<input type="text" inputmode="decimal" autocomplete="off" data-est="${i}" placeholder="Schätzung"></span></label>`).join('');
  else if (ph === 'present') t = R.parts.map(i => chip(i, est && !R.manual ? `<small>${estTxt(i)}</small>` : '')).join('');
  else if (ph === 'judge') t = R.parts.map(i => {
    const auto = est && !R.manual, off = auto && R.est[i] == null;
    return `<button type="button" class="b-team pick${R.sel.includes(i) ? ' sel' : ''}${off ? ' none' : ''}" style="${tStyle(i)}" data-pick="${i}"${off ? ' disabled' : ''}>${icon(i)}` +
      `<span><b>${esc(S.teams[i].name)}</b>${auto ? `<small>${estTxt(i)}${R.est[i] != null ? ` · Abweichung ${fmtNum(dev(i))}` : ''}</small>` : ''}</span><i class="ck">✓</i></button>`;
  }).join('');
  else if (ph === 'done') t = R.parts.map(i => chip(i, R.awarded.includes(i) ? `<small>+${S.bonusPts}</small>` : '', R.awarded.includes(i) ? ' got' : ' dim')).join('');
  else if (ph === 'tbres') t = R.parts.map(i => chip(i, est && R.est[i] != null ? `<small>${estTxt(i)}</small>` : '', R.win === i ? ' got' : '')).join('');
  else if (ph === 'custom') t = `<div class="b-custom"><p>Keine unbenutzte Schätzfrage mehr in diesem Quiz – eigene Entscheidungsfrage eingeben:</p>
      <textarea id="cQ" rows="2" placeholder="Frage, z. B. In welchem Jahr …?"></textarea><div><input id="cA" type="text" inputmode="decimal" placeholder="Lösung (Zahl)"><input id="cU" type="text" placeholder="Einheit (optional)"></div></div>`;
  $('#bTeams').innerHTML = t;
  const btn = (act, label, cls = 'gold', dis) => `<button type="button" class="btn ${cls}" data-b="${act}"${dis ? ' disabled' : ''}>${label}</button>`;
  const multiErr = !tb && !S.bonusMulti && R.sel.length > 1;
  $('#bRow').innerHTML = {
    ask: btn('endask', 'Beratung beenden'),
    collect: btn('manual', tb ? 'Selbst entscheiden' : 'Ohne Zahlen auswerten', 'ghost') + btn('lock', 'Schätzungen bestätigen'),
    present: btn('reveal', 'Lösung aufdecken', 'reveal'),
    judge: tb ? btn('tbdecide', 'Ergebnis übernehmen') : btn('award', multiErr ? 'Nur ein Team wählen' : R.sel.length ? `+${S.bonusPts} Punkte vergeben` : 'Punkte vergeben (kein Team)', 'gold', multiErr),
    done: btn('undo', 'Rückgängig', 'ghost') + (R.queue && R.n < R.queue.length ? btn('next', 'Nächste Bonusfrage') : btn('finish', 'Zur Auswertung')),
    tbres: R.win != null ? btn('tbfinal', 'Zum Endergebnis') : btn('share', 'Gemeinsamer erster Platz', 'ghost') + btn('next', 'Nächste Entscheidungsfrage'),
    custom: btn('share', 'Gemeinsamer erster Platz', 'ghost') + btn('custom', 'Frage stellen')
  }[ph];
  const big = putImg($('#bCard'), $('#bImg'), q, /judge|done|tbres/.test(ph));
  if (big) fitBig($('#bAns'), $('#bAnsText'), $('#bText'));
  else { $('#bAnsText').style.fontSize = ''; if (q) fitText($('#bText'), ph !== 'ask' ? 62 : $('#bImg').classList.contains('off') ? 84 : 64, 28); }
  if (ph === 'collect') setTimeout(() => { const f = $('#bTeams input'); if (f) f.focus(); }, 50);
  if (ph === 'done' || (ph === 'tbres' && R.win != null)) restart($('#bHead'), 'pop');
}
function bonusAct(a, el) {
  const R = BR; if (!R) return;
  const est = R.q && R.q.type === 'estimate';
  if (a === 'endask') { stopBTimer(); R.phase = est ? 'collect' : 'present'; }
  else if (a === 'lock') {
    const est2 = {};
    for (const inp of $$('#bTeams [data-est]')) {
      const raw = inp.value.trim(), n = parseNum(raw), i = +inp.dataset.est;
      if (raw && n == null) { inp.focus(); return toast(`Bitte nur eine Zahl eingeben (${S.teams[i].name})`); }
      if (n != null) est2[i] = n;
    }
    R.est = est2; R.manual = !Object.keys(est2).length; R.phase = 'present';
  }
  else if (a === 'manual') { R.est = {}; R.manual = true; R.phase = 'present'; }
  else if (a === 'reveal') { R.phase = 'judge'; R.sel = est && !R.manual ? closest() : []; }
  else if (a === 'pick') {
    const i = +el.dataset.pick;
    if (R.sel.includes(i)) R.sel = R.sel.filter(x => x !== i);
    else R.sel = R.mode === 'bonus' && !S.bonusMulti ? [i] : R.sel.concat(i);
  }
  else if (a === 'award') { // genau einmal je Frage – Rückgängig führt zurück zur Auswahl
    if (R.busy || (!S.bonusMulti && R.sel.length > 1)) return;
    R.busy = true; snap();
    const from = G.scores.slice();
    R.awarded = R.sel.slice().sort((x, y) => x - y);
    R.awarded.forEach(i => { G.scores[i] += S.bonusPts; });
    save(); R.phase = 'done'; renderBonus();
    R.awarded.forEach(i => countUp(i, from[i], G.scores[i], true));
    if (R.awarded.length) confetti(R.awarded.map(i => S.teams[i].color).concat('#F2C14E'), 70);
    return;
  }
  else if (a === 'undo') { undo(); R.phase = 'judge'; R.busy = false; R.awarded = []; }
  else if (a === 'next') return nextBonus();
  else if (a === 'finish') { hideBonus(); return endGame(false); }
  else if (a === 'tbdecide') {
    if (R.sel.length === 1) { R.win = R.sel[0]; G.tb = { scores: G.scores.slice(0, S.teamCount), winner: R.win }; save(); }
    else if (R.sel.length > 1) R.parts = R.sel.slice().sort((x, y) => x - y); // nur die weiterhin Gleichplatzierten
    R.phase = 'tbres';
  }
  else if (a === 'tbfinal') { hideBonus(); return endGame(true); }
  else if (a === 'share') { G.tb = { scores: G.scores.slice(0, S.teamCount), winner: null, shared: R.parts.slice() }; save(); hideBonus(); return endGame(true); } // shared: nur die im Stechen verbliebenen Teams
  else if (a === 'custom') {
    const q = $('#cQ').value.trim(), n = parseNum($('#cA').value);
    if (!q || n == null) return toast('Bitte eine Frage und die Lösung als Zahl eingeben');
    return askBonus({ type: 'estimate', question: q, answer: n, unit: $('#cU').value.trim() });
  }
  else if (a === 'quit') {
    if (R.mode === 'tb') return confirmBox('Stechen beenden?', 'Die führenden Teams teilen sich den ersten Platz.', 'Stechen beenden', () => bonusAct('share'));
    return confirmBox('Bonusrunde beenden?', 'Bereits vergebene Bonuspunkte bleiben erhalten.', 'Bonusrunde beenden', () => { hideBonus(); endGame(false); });
  }
  renderBonus();
}
function drawBTimer() {
  const el = $('#bTimer');
  el.querySelector('.t-bar').style.width = (bLeft / S.bonusTime * 100) + '%';
  el.querySelector('.t-num').textContent = bLeft <= 0 ? 'ZEIT!' : Math.ceil(bLeft) + ' s' + (bT ? '' : ' · Pause');
  el.classList.toggle('out', bLeft <= 0);
}
function runBTimer() {
  if (bT || bLeft <= 0 || !S.bonusTime) return;
  let last = performance.now();
  bT = setInterval(() => { const n = performance.now(); bLeft -= (n - last) / 1000; last = n; if (bLeft <= 0) { bLeft = 0; stopBTimer(); } drawBTimer(); }, 200);
  drawBTimer();
}
function stopBTimer() { clearInterval(bT); bT = null; if (BR && BR.phase === 'ask' && S.bonusTime) drawBTimer(); }
$('#bTimer').addEventListener('click', () => { if (bT) stopBTimer(); else if (bLeft <= 0) { bLeft = S.bonusTime; runBTimer(); } else runBTimer(); });
$('#bonusOv').addEventListener('click', e => {
  const b = e.target.closest('[data-b],[data-pick]'); if (!b || b.disabled) return;
  if (b.dataset.pick) bonusAct('pick', b); else bonusAct(b.dataset.b, b);
});
$('#bonusOv').addEventListener('keydown', e => { // Enter springt zum nächsten Schätzfeld
  if (e.key !== 'Enter' || !e.target.dataset.est) return;
  e.preventDefault(); const l = $$('#bTeams [data-est]'), k = l.indexOf(e.target);
  if (k < l.length - 1) l[k + 1].focus(); else e.target.blur();
});
$('#endFoot').addEventListener('click', e => {
  const b = e.target.closest('[data-end]'); if (!b) return;
  const a = b.dataset.end;
  if (a === 'final') endGame(true);
  else if (a === 'new') newGame();
  else if (a === 'bonus') openBonus('bonus');
  else if (a === 'tb') openBonus('tb');
  else if (a === 'edit') { hide('#endOv'); openQM('edit'); const el = $('#bonusEd'); if (el) $('#qmBody').scrollTop = el.offsetTop - 20; }
});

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
      <div class="set-row"><h3>Abstauben bei falscher Antwort</h3>${seg('steal', [[false, 'Aus'], [true, 'An · halbe Punkte']])}</div>
      <div class="set-row${D.steal ? '' : ' dimmed'}"><h3>Wer darf abstauben?</h3>${seg('stealPick', [['random', 'Los unter allen Meldungen'], ['low', 'Wenigste Punkte zuerst']])}</div>
      <div class="set-row full${D.steal ? '' : ' dimmed'}"><h3>Abstauben nach „Lösung zeigen“</h3>${seg('stealSeen', [[true, 'Weiter möglich'], [false, 'Gesperrt']])}
        <p class="set-note">„Weiter möglich“ passt, wenn der Bildschirm beim Nachsehen eingefroren ist. Nach „Falsch“ wird die Lösung automatisch wieder verdeckt.</p></div>
      <p class="set-row full set-note">Das Team am Zug wechselt nach jedem Feld. Ein Tipp auf eine Mannschaft am unteren Rand ändert, wer dran ist.</p>
      <div class="set-row"><h3>Bilder in Fragen</h3>${seg('img', [[false, 'Aus'], [true, 'An']])}</div>
      <div class="set-row"><h3>Formeln in Fragen</h3>${seg('math', [[false, 'Aus'], [true, 'An']])}</div>
      <p class="set-row full set-note">Eingeschaltet lassen sich unter „Fragen › Aktuelles Quiz“ Bilder zur Frage hinzufügen und Formeln zwischen $-Zeichen schreiben. Bilder zur Lösung gehen dort immer.</p>
      <div class="set-row full"><h3>Antwortmodus</h3>${seg('mode', MODES)}</div>
      ${specific}
      <div class="set-row full set-bonus"><h3>★ Bonusrunde &amp; Stechen</h3>
        <div class="set-grid">
          <div class="set-row"><h3>Bonusrunde am Spielende</h3>${seg('bonusOn', [[true, 'Anbieten'], [false, 'Aus']])}</div>
          <div class="set-row"><h3>Stechen bei Gleichstand</h3>${seg('tieOn', [[true, 'Anbieten'], [false, 'Aus']])}</div>
          <div class="set-row"><h3>Bonusfragen je Runde</h3>${seg('bonusN', [1, 2, 3, 4, 5].map(n => [n, n]))}</div>
          <div class="set-row"><h3>Punkte je Bonusfrage</h3>${seg('bonusPts', [100, 200, 300, 400, 500].map(n => [n, n]))}</div>
          <div class="set-row"><h3>Beratungszeit</h3>${seg('bonusTime', [[0, 'Aus'], [15, '15 s'], [30, '30 s'], [45, '45 s'], [60, '60 s'], [90, '90 s']])}</div>
          <div class="set-row"><h3>Fragetyp</h3>${seg('bonusType', [['mix', 'Gemischt'], ['knowledge', 'Wissen'], ['estimate', 'Schätzung']])}</div>
          <div class="set-row"><h3>Fragenauswahl</h3>${seg('bonusOrder', [['random', 'Zufällig'], ['list', 'Reihenfolge der Liste']])}</div>
          <div class="set-row"><h3>Mehrere erfolgreiche Teams</h3>${seg('bonusMulti', [[true, 'Erlaubt'], [false, 'Nur ein Team']])}</div>
        </div><p class="set-note">In der Bonusrunde gibt es keine Minuspunkte. Das Stechen verändert den Punktestand nicht.</p></div>
      <p class="set-row full set-note">Das Spielfeld zeigt die ersten ${D.cats} Kategorien mit je ${D.qpc} Fragen des aktuellen Quiz (enthält ${Q.categories.length} Kategorien).</p>
    </div>`;
}
function openSettings() { D = clone(S); renderSettings(); show('#setOv'); }
function applySettings() {
  D.teams.forEach((t, i) => { t.name = t.name.trim() || 'Team ' + (i + 1); });
  D.pool = VALUES.map(v => v.k).filter(k => D.pool.includes(k));
  S = D; G.turn %= S.teamCount;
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
const countB = q => (q.bonusQuestions || []).length;
const bInfo = q => countB(q) ? ` · ${countB(q)} Bonusfragen` : '';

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
      ${S.math ? MATH_HELP : ''}
      ${E.categories.map((c, ci) => `<div class="cat-ed"><div class="ch">
          <input type="text" data-e="c.${ci}.name" value="${esc(c.name)}" placeholder="Kategoriename">
          <button type="button" class="add" data-act="addq" data-c="${ci}"${c.questions.length >= 5 ? ' disabled' : ''}>+ Frage</button>
          <button type="button" class="x" data-act="delc" data-c="${ci}" aria-label="Kategorie löschen">✕</button></div>
        <div class="lbls${S.img ? ' im' : ''}"><span>Punkte</span><span>Frage</span>${S.img ? '<span></span>' : ''}<span>Musterlösung</span><span>Bild</span><span></span></div>
        ${c.questions.map((q, qi) => `<div class="q-ed${S.img ? ' im' : ''}">
          <input type="number" min="1" step="100" data-e="c.${ci}.q.${qi}.points" value="${esc(q.points)}">
          <textarea rows="1" data-e="c.${ci}.q.${qi}.question">${esc(q.question)}</textarea>${S.img ? imgBtn(q, `data-c="${ci}" data-q="${qi}"`, 'image', 'Frage') : ''}
          <input type="text" data-e="c.${ci}.q.${qi}.answer" value="${esc(q.answer)}">${imgBtn(q, `data-c="${ci}" data-q="${qi}"`, 'answerImage', 'Lösung')}
          <button type="button" class="x" data-act="delq" data-c="${ci}" data-q="${qi}" aria-label="Frage löschen">✕</button></div>${S.math ? `<div class="q-prev" id="pv-${ci}-${qi}">${preview(q)}</div>` : ''}`).join('')}
        </div>`).join('')}
      ${E.categories.length < 6 ? '<button type="button" class="add" data-act="addc">+ Kategorie</button>' : ''}
      ${bonusEditor()}`;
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
        <small>Fest eingebaut · Klasse ${esc(q.grade)} · ${q.categories.map(c => esc(c.name)).join(', ')} · ${countQ(q)} Fragen${bInfo(q)}</small></div>
        <button type="button" class="btn ghost" data-act="look" data-i="${i}">Ansehen</button>
        <button type="button" class="btn gold" data-act="play" data-i="${i}">Spielen</button></div>`).join('')}</div>`;
    foot.innerHTML = '';
  } else if (t === 'saved') {
    const items = lib();
    body.innerHTML = `<div class="set-list">
      ${items.length ? items.map((it, i) => `<div class="set-item"><div><b>${esc(it.quiz.title)}</b>
        <small>${esc([it.quiz.subject, it.quiz.grade !== '' ? 'Klasse ' + it.quiz.grade : ''].filter(Boolean).join(' · '))} · ${it.quiz.categories.length} Kategorien · ${countQ(it.quiz)} Fragen${bInfo(it.quiz)} · gespeichert ${new Date(it.saved).toLocaleDateString('de-DE')}</small></div>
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
      <div class="two"><label><span>Bonusfragen erstellen</span><div class="seg">${[[true, 'Ja'], [false, 'Nein']].map(([v, l]) => `<button type="button" data-pk="bonus" data-v="${v}" class="${PR.bonus === v ? 'sel' : ''}">${l}</button>`).join('')}</div></label>
        <label${PR.bonus ? '' : ' class="off"'}><span>Anzahl Bonusfragen</span><div class="seg">${[5, 8, 10, 12].map(n => `<button type="button" data-pk="bn" data-v="${n}" class="${PR.bn === n ? 'sel' : ''}">${n}</button>`).join('')}</div></label></div>
      <label${PR.bonus ? '' : ' class="off"'}><span>Fragetyp der Bonusfragen</span><div class="seg">${[['mix', 'Gemischt'], ['knowledge', 'Wissen / Fun Facts'], ['estimate', 'Schätzfragen']].map(([v, l]) => `<button type="button" data-pk="bt" data-v='"${v}"' class="${PR.bt === v ? 'sel' : ''}">${l}</button>`).join('')}</div></label>
      <label><span>Zusätzliche inhaltliche Vorgaben</span><textarea rows="3" data-p="extra" placeholder="z. B. Schwerpunkt auf Luthers Leben, keine Jahreszahlen außer 1517">${esc(PR.extra)}</textarea></label>
      </div><div><h3>Prompt für eine externe KI-Anwendung</h3><textarea id="promptOut" readonly>${esc(buildPrompt())}</textarea></div></div>`;
    foot.innerHTML = '<button type="button" class="btn ghost" data-tab-go="import">Antwort der KI importieren</button><button type="button" class="btn gold" data-act="copy">Prompt kopieren</button>';
  }
}
const MATH_HELP = `<p class="math-help"><b>Formeln zwischen $-Zeichen:</b> ${['$3/4$', '$(x+1)/(x-2)$', '$x^2$', '$x^{n+1}$', '$sqrt(16)$', '$H_2O$', '$a*b >= pi$'].map(x => `<span><code>${esc(x)}</code> ${richHtml(x)}</span>`).join('')}</p>`;
const preview = q => hasMath(q.question) || hasMath(String(q.answer)) ? `<small>Vorschau</small>${richHtml(q.question)} <b>→ ${richHtml(q.answer)}</b>` : '';
const imgBtn = (q, at, k, what) => `<div class="im-b">` + (q[k] ? `<button type="button" class="th" data-act="img" ${at} data-v="${k}" aria-label="Bild zur ${what} ersetzen"><img src="${q[k]}" alt=""></button><button type="button" class="rm" data-act="imgdel" ${at} data-v="${k}" aria-label="Bild entfernen">✕</button>`
  : `<button type="button" class="add" data-act="img" ${at} data-v="${k}" aria-label="Bild zur ${what} hinzufügen">+ Bild</button>`) + '</div>';
let imgTo = null;
function loadImg(file) { // verkleinern (max. 960 px) und ins Quiz einbetten – nichts wird hochgeladen
  const to = imgTo, url = URL.createObjectURL(file), im = new Image(), quiz = E;
  im.onload = () => {
    const k = Math.min(1, 960 / Math.max(im.naturalWidth || 960, im.naturalHeight || 960)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round((im.naturalWidth || 960) * k)); c.height = Math.max(1, Math.round((im.naturalHeight || 960) * k));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
    let d = c.toDataURL('image/webp', .75); if (!d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', .82);
    URL.revokeObjectURL(url);
    if (E !== quiz || tab !== 'edit') return;
    to.q[to.k] = d; const top = $('#qmBody').scrollTop; setTab('edit'); $('#qmBody').scrollTop = top;
  };
  im.onerror = () => { URL.revokeObjectURL(url); msg('err', 'Dieses Bild kann der Browser nicht lesen. Bitte JPG, PNG oder WebP verwenden.'); };
  im.src = url;
}
function bonusEditor() { // Bereich „Bonusfragen“ im Reiter „Aktuelles Quiz“
  const B = E.bonusQuestions || (E.bonusQuestions = []);
  const row = (b, bi) => `<div class="b-ed${b.type === 'estimate' ? ' est' : ''}${S.img ? ' im' : ''}">
      <div class="seg">${[['knowledge', 'Wissen'], ['estimate', 'Schätzung']].map(([v, l]) => `<button type="button" class="${b.type === v ? 'sel' : ''}" data-act="btype" data-b="${bi}" data-v="${v}">${l}</button>`).join('')}</div>
      <textarea rows="1" data-e="b.${bi}.question" placeholder="Frage">${esc(b.question)}</textarea>${S.img ? imgBtn(b, `data-b="${bi}"`, 'image', 'Frage') : ''}
      <input type="text" data-e="b.${bi}.answer" value="${esc(b.answer)}" placeholder="${b.type === 'estimate' ? 'Zahl, z. B. 653' : 'Musterlösung'}"${b.type === 'estimate' ? ' inputmode="decimal"' : ''}>
      <input type="text" data-e="b.${bi}.unit" value="${esc(b.unit || '')}" placeholder="Einheit"${b.type === 'estimate' ? '' : ' disabled'}>${imgBtn(b, `data-b="${bi}"`, 'answerImage', 'Lösung')}
      <div class="b-mv"><button type="button" data-act="bmove" data-b="${bi}" data-v="-1"${bi ? '' : ' disabled'} aria-label="Nach oben">▲</button><button type="button" data-act="bmove" data-b="${bi}" data-v="1"${bi < B.length - 1 ? '' : ' disabled'} aria-label="Nach unten">▼</button></div>
      <button type="button" class="x" data-act="delb" data-b="${bi}" aria-label="Bonusfrage löschen">✕</button></div>`;
  return `<div id="bonusEd" class="cat-ed bonus-ed"><div class="ch"><h4>★ Bonusfragen <small>${B.length ? `${B.filter(b => b.type !== 'estimate').length} Wissen · ${B.filter(b => b.type === 'estimate').length} Schätzung` : ''}</small></h4>
      <button type="button" class="add" data-act="addb" data-v="knowledge">+ Wissensfrage</button><button type="button" class="add" data-act="addb" data-v="estimate">+ Schätzfrage</button></div>
    ${B.length ? `<div class="lbls b${S.img ? ' im' : ''}"><span>Typ</span><span>Frage</span>${S.img ? '<span></span>' : ''}<span>Lösung</span><span>Einheit</span><span>Bild</span><span></span><span></span></div>${B.map(row).join('')}`
      : '<p class="empty-note">Dieses Quiz hat noch keine Bonusfragen. Für die Bonusrunde und das Stechen hier passende Wissens- und Schätzfragen ergänzen – oder über den KI-Prompt erzeugen lassen.</p>'}</div>`;
}
function buildPrompt() {
  const p = PR, pts = Array.from({ length: p.qpc }, (_, i) => (i + 1) * 100);
  const subject = p.subject.trim() || '[Fach]', grade = p.grade.trim() || '[Klassenstufe]', topic = p.topic.trim() || '[Thema]';
  const ex = { title: topic, subject, grade: /^\d+$/.test(grade) ? +grade : grade,
    categories: [{ name: 'Kategoriename', questions: pts.map(x => ({ points: x, question: 'Fragetext', answer: 'Musterlösung' })) }] };
  const nk = !p.bonus ? 0 : p.bt === 'knowledge' ? p.bn : p.bt === 'estimate' ? 0 : Math.ceil(p.bn / 2), ne = p.bonus ? p.bn - nk : 0;
  if (p.bonus) ex.bonusQuestions = [].concat(nk ? [{ type: 'knowledge', question: 'Wissensfrage oder Fun Fact', answer: 'Kurze Musterlösung' }] : [],
    ne ? [{ type: 'estimate', question: 'Schätzfrage mit eindeutiger Zahl als Lösung', answer: 653, unit: 'Einheit, z. B. Jahre' }] : []);
  const bonus = !p.bonus ? '' : `
Bonusfragen: Erstelle zusätzlich genau ${p.bn} Bonusfragen für eine Bonusrunde, in der alle Teams gleichzeitig antworten – ${[nk ? `${nk} Wissensfragen bzw. Fun Facts (type "knowledge")` : '', ne ? `${ne} Schätzfragen (type "estimate")` : ''].filter(Boolean).join(' und ')}.
Anforderungen an alle Bonusfragen:
- Sie passen zum Unterrichtsfach ${subject} und greifen das konkrete Thema „${topic}“ auf. Sie dürfen über das direkt abgefragte Unterrichtswissen hinausgehen, wenn ein klar erkennbarer fachlicher Zusammenhang zum Thema besteht.
- Sie sind für Klassenstufe ${grade} geeignet (Sprache, Vorwissen, Inhalte).
- Sie sind fachlich korrekt und eindeutig beantwortbar.
- Sie wiederholen keine der regulären Quizfragen und formulieren sie auch nicht nur um.
- Sie sind möglichst interessant, überraschend und motivierend formuliert.
${nk ? '- Wissensfragen/Fun Facts: „answer“ ist eine kurze, eindeutige Musterlösung als Text.\n' : ''}${ne ? '- Schätzfragen: Die Lösung ist eine eindeutige, belegbare Zahl. „answer“ ist ein reiner JSON-Zahlenwert ohne Anführungszeichen, ohne Einheit und ohne Tausenderpunkte (z. B. 653, nicht "653 Jahre"); Dezimalstellen mit Punkt (z. B. 8.2). Die Einheit steht im Feld „unit“.\n' : ''}- Legenden, Anekdoten und umstrittene Überlieferungen werden ausdrücklich als solche gekennzeichnet (z. B. „Einer Legende zufolge …“) und nie als gesicherte Tatsachen dargestellt; nach Legenden wird nur gefragt, wenn die Lösung als Inhalt der Legende eindeutig ist.
`;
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
${S.math ? `- Formeln, Brüche, Hoch-/Tiefstellungen und chemische Formeln stehen zwischen Dollarzeichen in dieser einfachen Schreibweise ohne Backslash: $3/4$, $(x+1)/(x-2)$, $x^2$, $x^{n+1}$, $sqrt(16)$, $H_2O$, $a*b$, $x >= 2$, $pi$. Kein LaTeX verwenden.\n` : ''}${p.extra.trim() ? `- Zusätzliche Vorgaben: ${p.extra.trim()}\n` : ''}${bonus}
Ausgabe: Antworte ausschließlich mit gültigem JSON – ohne Einleitung, ohne Erklärungen, ohne Markdown-Codeblock. Verwende exakt dieses Format mit genau diesen Feldnamen und gib alle ${p.cats} Kategorien${p.bonus ? ` und alle ${p.bn} Bonusfragen` : ''} vollständig aus:

${JSON.stringify(ex, null, 2)}`;
}
function setPath(path, v) {
  const p = path.split('.');
  if (p.length === 1) { E[p[0]] = p[0] === 'grade' && /^\d+$/.test(v.trim()) ? +v.trim() : v; return; }
  if (p[0] === 'b') { E.bonusQuestions[+p[1]][p[2]] = v; return; }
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
  // Bonusfragen als eigener Block: Kennung „Bonusfrage“ in Spalte A, Typ Wissen/Schätzung in Spalte B
  if ((q.bonusQuestions || []).length) {
    rows.push([], ['Bonus', 'Typ (Wissen/Schätzung)', 'Frage', 'Lösung', 'Einheit (nur Schätzung)']);
    q.bonusQuestions.forEach(b => rows.push(['Bonusfrage', b.type === 'estimate' ? 'Schätzung' : 'Wissen', b.question,
      b.type === 'estimate' && b.answer !== '' ? String(b.answer).replace('.', ',') : b.answer, b.unit || '']));
  }
  saveFile(name || (q.title || 'quiz').replace(/[^\wäöüÄÖÜß-]+/g, '_').slice(0, 60) + '.csv', '\ufeff' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
}
const TPL = { title: 'Mein Quiz', subject: '', grade: '', categories: [1, 2, 3, 4, 5, 6].map(n => ({ name: 'Kategorie ' + n, questions: [1, 2, 3, 4, 5].map(k => ({ points: k * 100, question: '', answer: '' })) })),
  bonusQuestions: ['knowledge', 'knowledge', 'knowledge', 'estimate', 'estimate', 'estimate'].map(type => ({ type, question: '', answer: '', unit: '' })) };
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
  const o = { title: '', subject: '', grade: '', categories: [], bonusQuestions: [] }, meta = { titel: 'title', fach: 'subject', klasse: 'grade' };
  let body = false;
  rows.forEach(r => {
    const c = r.map(x => x.trim()), k = c[0].toLowerCase();
    while (c.length < 5) c.push('');
    if (!body) { if (meta[k]) o[meta[k]] = c[1] || ''; else if (k === 'kategorie') body = true; return; }
    if (k === 'bonus') return; // Kopfzeile des Bonusblocks
    if (k === 'bonusfrage') {
      if (c[2]) o.bonusQuestions.push({ type: bonusType(c[1]) === 'estimate' ? 'estimate' : 'knowledge', question: c[2], answer: c[3], unit: c[4] });
      return;
    }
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
    return msg('ok', `Import erfolgreich: ${E.categories.length} Kategorien, ${countQ(E)} Fragen${countB(E) ? `, ${countB(E)} Bonusfragen` : ''}. Bitte prüfen und mit „Prüfen &amp; spielen“ übernehmen.`);
  }
  let o;
  // LaTeX-Befehle mit nur einem Backslash (häufiger KI-Fehler) retten, bevor JSON sie als \f, \t … missversteht
  txt = txt.replace(/\\+(?=([A-Za-z]+))/g, (m, w) => m.length === 1 && w.length > 1 && (/^([dt]?frac|sqrt|ce|text|mathrm|left|right)$/.test(w) || SYM[w]) ? '\\\\' : m);
  try { o = JSON.parse(txt.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')); }
  catch (err) { return msg('err', errList(['Der Text ist kein gültiges JSON. Häufige Ursachen: fehlende Kommas, Anführungszeichen oder Klammern. (' + err.message + ')'])); }
  const r = validate(o);
  if (!r.ok) return msg('err', errList(r.errors));
  E = r.quiz; setTab('edit');
  msg('ok', `Import erfolgreich: ${E.categories.length} Kategorien, ${countQ(E)} Fragen${countB(E) ? `, ${countB(E)} Bonusfragen` : ''}. Bitte prüfen, ggf. bearbeiten und mit „Prüfen &amp; spielen“ übernehmen.`);
}
function copyText(txt) {
  const fallback = () => { const t = $('#promptOut'); t.select(); try { document.execCommand('copy'); toast('Prompt kopiert'); } catch (e) { toast('Bitte manuell kopieren'); } };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => toast('Prompt kopiert'), fallback);
  else fallback();
}
function useQuiz(quiz, allCats) {
  const go = () => {
    const has = quizHas(quiz), miss = [has.img && !S.img ? 'Bilder' : '', has.math && !S.math ? 'Formeln' : ''].filter(Boolean).join(' und ');
    Q = quiz;
    if (allCats) S.cats = Math.min(6, Math.max(3, quiz.categories.length));
    newGame(); applyTheme(); hide('#qmOv');
    if (quizSaved) toast(miss ? `Dieses Quiz enthält ${miss} – in den Einstellungen einschalten` : 'Quiz übernommen – neues Spiel gestartet');
  };
  if (Object.keys(G.played).length || G.scores.some(x => x)) confirmBox('Quiz übernehmen?', 'Das laufende Spiel wird dabei zurückgesetzt.', 'Übernehmen', go);
  else go();
}
const imgQ = b => b.dataset.b ? E.bonusQuestions[+b.dataset.b] : E.categories[+b.dataset.c].questions[+b.dataset.q];
function qmAction(b) {
  const a = b.dataset.act, ci = +b.dataset.c, i = +b.dataset.i;
  if (a === 'addq') { const qs = E.categories[ci].questions; qs.push({ points: (qs.length + 1) * 100, question: '', answer: '' }); setTab('edit'); }
  else if (a === 'delq') { E.categories[ci].questions.splice(+b.dataset.q, 1); setTab('edit'); }
  else if (a === 'addc') { E.categories.push({ name: '', questions: [1, 2, 3, 4, 5].map(n => ({ points: n * 100, question: '', answer: '' })) }); setTab('edit'); $('#qmBody').scrollTop = 1e6; }
  else if (a === 'delc') { E.categories.splice(ci, 1); setTab('edit'); }
  else if (a === 'img') { imgTo = { q: imgQ(b), k: b.dataset.v }; $('#imgIn').click(); }
  else if (a === 'imgdel') { const top = $('#qmBody').scrollTop; delete imgQ(b)[b.dataset.v]; setTab('edit'); $('#qmBody').scrollTop = top; }
  else if (/^(addb|delb|btype|bmove)$/.test(a)) { // Bonusfragen bearbeiten, Scrollposition bleibt erhalten
    const L = E.bonusQuestions, bi = +b.dataset.b, top = $('#qmBody').scrollTop;
    if (a === 'addb') L.push({ type: b.dataset.v, question: '', answer: '', unit: '' });
    else if (a === 'delb') L.splice(bi, 1);
    else if (a === 'btype') { L[bi].type = b.dataset.v; if (b.dataset.v === 'knowledge') delete L[bi].unit; }
    else { const j = bi + +b.dataset.v; [L[bi], L[j]] = [L[j], L[bi]]; }
    setTab('edit'); $('#qmBody').scrollTop = a === 'addb' ? 1e6 : top;
  }
  else if (a === 'export' || a === 'save' || a === 'use') {
    const r = validate(E);
    if (!r.ok) return msg('err', errList(r.errors));
    if (a === 'export') { download(r.quiz); msg('ok', 'Export gestartet.'); }
    else if (a === 'save') {
      const l = lib(), n = l.findIndex(it => it.quiz.title === r.quiz.title);
      const it = { saved: Date.now(), quiz: r.quiz };
      if (n >= 0) l[n] = it; else l.push(it);
      if (!store.set(KEY.lib, l)) return msg('err', 'Der Speicher dieses Browsers ist voll. Bitte das Quiz als JSON exportieren oder alte Sammlungen löschen.');
      msg('ok', n >= 0 ? `Sammlung „${esc(r.quiz.title)}“ aktualisiert.` : `Sammlung „${esc(r.quiz.title)}“ lokal gespeichert.`);
    } else {
      const orig = BUILTIN.concat([SAMPLE]).find(x => x.title === r.quiz.title); // geänderte fertige Quizze umbenennen, sonst stellt der nächste Start das Original wieder her
      if (orig && JSON.stringify(validate(orig).quiz) !== JSON.stringify(r.quiz)) r.quiz.title += ' (bearbeitet)';
      useQuiz(r.quiz);
    }
  }
  else if (a === 'play') useQuiz(clone(BUILTIN.concat([SAMPLE])[i]), true);
  else if (a === 'look') { E = clone(BUILTIN.concat([SAMPLE])[i]); setTab('edit'); msg('ok', 'Fertiges Quiz geladen. Mit „Prüfen &amp; spielen“ übernehmen.'); }
  else if (a === 'file') $('#fileIn').click();
  else if (a === 'tpl') exportCsv(TPL, 'Jeopardy-Vorlage.csv');
  else if (a === 'csv') { const r = validate(E); if (!r.ok) return msg('err', errList(r.errors)); exportCsv(r.quiz); msg('ok', 'Excel-Tabelle (CSV) wird heruntergeladen.' + ((quizHas(r.quiz).img || quizHas(r.quiz).ansImg) ? ' Bilder sind darin nicht enthalten – dafür „Als JSON exportieren“ verwenden.' : '')); }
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
  else if (b.dataset.pk) { PR[b.dataset.pk] = JSON.parse(b.dataset.v); setTab('prompt'); }
  else if (b.dataset.act) qmAction(b);
});
$('#qmOv').addEventListener('input', e => {
  const d = e.target.dataset;
  if (d.e) {
    setPath(d.e, e.target.value);
    const m = S.math && /^c\.(\d+)\.q\.(\d+)/.exec(d.e); if (m) $(`#pv-${m[1]}-${m[2]}`).innerHTML = preview(E.categories[m[1]].questions[m[2]]);
  }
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
$('#imgIn').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f && imgTo) loadImg(f); });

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
  else if (b.dataset.st) stealAct(b.dataset.st);
  else if (b.dataset.sel && cur.ph === 'pick') { const i = +b.dataset.sel; cur.sel = cur.sel.includes(i) ? cur.sel.filter(x => x !== i) : cur.sel.concat(i); renderSteal(); }
});
$('#teams').addEventListener('click', e => { // Team am Zug von Hand ändern
  const t = e.target.closest('[data-team]'); if (!t || BR || cur || allPlayed() || +t.dataset.team === G.turn) return;
  G.turn = +t.dataset.team; save(); $$('.team').forEach((el, i) => el.classList.toggle('turn', i === G.turn));
});
$$('.q-img').forEach(b => b.addEventListener('click', () => { $('#bigImg').src = b.querySelector('img').src; show('#imgOv'); }));
$('#imgOv').addEventListener('click', () => hide('#imgOv'));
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
$('#endBtn').addEventListener('click', () => endGame(false)); // vorläufiges Ergebnis: Spiel beenden, Bonusrunde oder Stechen
$('#newBtn').addEventListener('click', () => confirmBox('Neues Spiel starten?', 'Punktestände und gespielte Felder werden zurückgesetzt. Das Quiz bleibt erhalten.', 'Neues Spiel', newGame));
$('#cfYes').addEventListener('click', () => { const f = cfFn; cfFn = null; hide('#confirmOv'); if (f) f(); });
$$('.overlay').forEach(o => o.addEventListener('click', e => {
  if (e.target.closest('[data-close]') || (e.target === o && o.id === 'cardOv')) { o.classList.remove('show'); if (o.id === 'cardOv') cardToken++; }
}));
document.addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea')) return;
  const open = $$('.overlay.show').pop();
  if (open) { if (e.key === 'Escape') open.classList.remove('show'); return; }
  if ($('#bonusOv').classList.contains('show')) return; // Bonusrunde: keine Tastenkürzel (kein versehentliches Aufdecken/Zurück)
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
G.turn %= S.teamCount; store.set(KEY.game, G); // ausgelostes Startteam merken
fit(); applyTheme();
