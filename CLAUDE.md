# TafelArena – Tafelfußball

Browser-Quizspiel für den Unterricht am Smartboard (Kl. 5–10). Läuft statisch auf GitHub Pages.

## Regeln
- Nur `index.html`, `style.css`, `app.js` – reines HTML/CSS/JS, kein Build, keine Bibliotheken, kein Backend.
- Vollständig tonlos. Keine Schülerdaten erfassen (nur Einstellungen + Spielstand in localStorage).
- Nur Tafelfußball: keine weiteren Spiele, keine Fragenbibliothek, keine KI.
- Layout ist eine feste 1920×1080-Bühne (`#stage`), per `fit()` skaliert → nur px-Werte in dieser Bühne verwenden.
- Stil Tafelfußball: helle Markenwelt über `fussball/skin.css` (überlagert style.css; Spielfeld unverändert). Startseite & Jeopardy: gemeinsames System `brand.css` (Creme, Navy-Text, Honiggold, Akzente; Display- + UI-Schrift).
- Tokensparend arbeiten, Tests gebündelt.

## Stand (2026-11-30)
- Fertig: Ballbewegung (Knöpfe, Pfeiltasten, PageUp/Down), Tor-Animation, Zurück, Neues Spiel,
  Spielzeit, Spielziel, Einstellungen, Vollbild, statische Banden.
- Antwortmodi (`S.mode`): `cards` Kartenduell, `team` Mannschaftsduell (+ „Antwort freigeben“), `numbers` geheimes Zahlenduell (Bereich numMin–numMax).
  Zentraler Gold-Button (`#drawBtn` → `primary()`) liegt exakt mittig und passt sich dem Modus an.
- Grafiken: alles per CSS/SVG/Canvas erzeugt (Stadion-Publikum = Canvas). Keine Bild-Assets nötig.
- Optionale Assets für später: `assets/stadium.jpg` (Stadionhintergrund 1920×1080), `assets/logo.svg`.

## Struktur
- `/` (index.html) = Spielauswahl (Startseite). `fussball/` = Tafelfußball (Code nicht für andere Spiele anpassen).
- `start/` = nur Umleitung auf `/` für alte Links. `jeopardy/` = Jeopardy (helles, farbiges Design; Kategorienfarben `THEMES`, Teamsymbole `ICONS`).
- Jeopardy: Quiz-JSON {title, subject, grade, categories[{name, questions[{points, question, answer}]}]}, max. 6 Kategorien × 5 Fragen.
  localStorage-Schlüssel `tafelarena-jeopardy-*`; Beispielquiz `SAMPLE` in jeopardy/app.js.
  Fest eingebaute Allgemeinwissen-Quizze Kl. 5–9 (`BUILTIN`, je 6×5, 500 = schwer) im Reiter „Fertige Quizze“ (öffnet über „Fragen“);
  „Spielen“ übernimmt das Quiz direkt und stellt die Kategorienzahl auf alle Kategorien.
  Excel über CSV (Semikolon, UTF-8-BOM): Export, leere Vorlage (6×5), Import; Zeilen Titel/Fach/Klasse, dann Kategorie;Punkte;Frage;Lösung.
  Gespeichertes aktuelles Quiz mit dem Titel eines fertigen Quiz wird beim Start durch dessen aktuelle Fassung ersetzt.
- `boss/` = Bosskampf (kooperativ; Drache mit Posen + Ebenen-Rig; Kampfsystem: Runden, Angriffsenergie, Verteidigungsrunde, Klassenschutz, Bonuszauber, Schwierigkeit Entspannt/Abenteuer/Herausforderung). Fantasy-UI in `boss/fantasy.css`. Grafiken: `boss/assets/LIESMICH.txt`, Effekte: `boss/assets/fx/LIESMICH.txt`.
- `erklaer/` = Erklär-Duell (Hot-Seat-Variante von Tabu; Begriffe in `erklaer/words.js`, eigene Begriffe in den Einstellungen).
- `rad/` = nur Umleitung: Glücksrad (und Gruppeneinteilung) liegen jetzt in der Klassenwand (klassenwand.vercel.app/rad, /gruppen).
- `wortraten/` = Wortraten (Galgenmännchen ohne Galgen; Motive Puzzle-Bild (assets/motiv-NN.webp, im Puzzle-Modus große Bildfläche)/Haus/Luftballons; Wörter aus `erklaer/words.js` + eigene Listen des Erklär-Duells).
- Erklär-Duell: eigene Listen (S.lists) mit Excel-CSV-Import/-Export, Vorlage und KI-Prompt; bis 5 Tabu-Wörter.
- Jeopardy Bonusrunde & Stechen: optionales Feld `bonusQuestions` [{type:"knowledge"|"estimate", question, answer (bei estimate Zahl), unit?}] je Quiz (kein allgemeiner Pool).
  Spielende („Spielende“ oder alle Felder gespielt) → vorläufiges Ergebnis mit „Spiel beenden“ / „Bonusrunde starten“ / „Stechen starten“ (nur bei Gleichstand oben).
  Ablauf je Bonusfrage: Beratung › (Schätzungen erfassen) › Lösung aufdecken › Teams wählen › Punkte vergeben (Rückgängig möglich). Stechen ändert keine Punkte (G.tb).
  Jede Bonusfrage nur einmal je Partie (G.bonusUsed). CSV: Block „Bonusfrage;Wissen|Schätzung;Frage;Lösung;Einheit“. Einstellungen S.bonus*/tieOn. Fertige Quizze haben je 6 Bonusfragen.
- Jeopardy Spielzug: `G.turn` (immer sichtbar, wechselt in `endField()`; Tipp auf Teamkachel ändert ihn). Abstauben `S.steal`/`S.stealPick` (random|low), Phasen in `cur.ph`: turn › pick › draw › steal › end. `S.stealSeen` (Standard an): Abstauben auch nach „Lösung zeigen“ möglich, Lösung wird bei „Falsch“ wieder verdeckt.
- Jeopardy Bilder/Formeln: Fragebilder und Formeln zuschaltbar (`S.img`, `S.math`), Lösungsbilder immer verfügbar. Frage optional `image`/`answerImage` (nur data:-URL, verkleinert in `loadImg`); auch bei `bonusQuestions`. Lösungsbild erscheint beim Aufdecken groß (`.big`: Frage quer oben, Bild links, Lösung rechts; `putImg`/`fitBig`); Formeln zwischen `$…$`, eigener Parser `mathHtml()`.
- Offline: `sw.js` (Service Worker, Netz zuerst mit 4 s Zeitlimit, sonst Cache). Neue/umbenannte Dateien → Liste `FILES` in sw.js anpassen und `VERSION` erhöhen.
- Bosskampf-Grafiken sind WebP (`boss/assets/*.webp`), keine PNGs mehr.
