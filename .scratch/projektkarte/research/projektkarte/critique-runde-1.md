# Critique des Clickdummys, Runde 1 (2026-12-20)

Method: dual-agent (A: Design-Review mit Rubrik und Playwright · B: `impeccable detect` und Screenshots), unabhängig voneinander. Stand: Commit 44a66ad24.

## Gesundheit

Heuristiken 20/32 (63 %, ausreichend); H5 und H9 n/a. Kognitive Last mäßig (2 von 8 Prüfungen scheitern: Arbeitsgedächtnis beim Scrollen, Hierarchie von „braucht dich“ in der Übersicht).

Detector: Quelltext ohne Befund. URL-Scans: `low-contrast` (2,1:1 bei `.node.faint`, Opazität 0,35) und `text-occlusion` (Karten unter der Übersicht unten links). Beide decken sich mit A (F12, F17).

## Vorher-Zahlen (1280×900, Playwright)

- `#nah`: 17 von 26 Knoten ganz sichtbar; höchste Ticketkarte 59 px, höchste Karte 84 px (Session), Worktree 80 px (Branchname bricht).
- `#nah&last`: 17 von 195 sichtbar, Seite 8461 px hoch.
- `#herkunft&lange-namen`: Ticket 143 px, Session 187 px; bei 700 px 185 und 231 px.
- `#uebersicht&last`: 13 von 24 Features sichtbar, „Idee 8“ unter der Übersicht.

## Befunde (Auszug, alle 25 mit Fix)

- P1: Sichtfenster der Übersicht liegt unter Last falsch (F1); sein Rahmen streicht Namen durch (F2); „braucht dich“ fällt in der Übersicht nicht auf (F3); beim Scrollen fehlt, zu welchem Feature eine Zeile gehört (F4); bei 700 px verdecken die Details den gewählten Knoten (F5).
- P2: N bewegt den Fokus nicht (F6); „Übersicht“ heißt Zoomstufe und Ecke zugleich (F7); „Close“ im Englischen liest sich als Schließen (F8); Zoom ohne Wirkung in der Liste (F9); Spalte „Ticket“ zeigt in der Übersicht Zahlen (F10); „+1 1 beendet“ kryptisch (F11); Leiser-Stellen macht Wartendes unlesbar (F12); `--text-small`/`--text-large` sind keine Tokens, Metatext 14 px (F13); keine Form je Art (F14); Feature ohne Status als Wort (F15); Liste läuft quer über, Abzweigung ohne Marke (F16); Übersicht verdeckt Karten (F17).
- P3: doppelte Linie unter den Köpfen (F18); `title`-Tooltips (F19); Groß- und Kleinschreibung der Statuswörter (F20); Auswahl verliert den Rahmen „braucht dich“ (F21); Kopf der Idee sieht aus wie ein Feature (F22); Beispieldaten widersprechen Entscheidung 13 (F23); Kommentare sagen „unten rechts“ (F24); leerer Ordner zeigt Schalter ohne Wirkung (F25).
- Detector zusätzlich: Knopf „Übersicht ausblenden“ 22 px (unter 24 px), Branchnamen brechen mitten im Wort.

## Fragen der Review

1. Soll *Nah* nur eine Bahn zeigen statt des ganzen Projekts (unter Last zehn Bildschirme)?
2. Soll die Übersicht zeigen, was die Karte nicht zeigt, etwa Marken für „braucht dich“ über die ganze Höhe?
3. Gehört „eine Form je Art“ in den ersten Schnitt?

## Nachher (Runde 2, gleiche Messung)

Behoben: F1–F6, F8–F19, F21–F25 und die Befunde des Detectors (Knopf 24 px, Branch bricht nur am Schrägstrich). Offen: F7 und F20 (Fragen an den Nutzer), F12 nur halb (siehe unten).

| Messung | Vorher | Nachher |
|---|---|---|
| `#nah&last` mitten im Bildlauf: Knoten ganz sichtbar | nicht gemessen; Kontext verloren | 75 von 195, Bahn, Feature und Ticket stehen oben |
| `#nah&last`: Sichtfenster der Übersicht | auf „Idee 6/7“, Inhalt zeigt Bereich 8 | auf „Idee 8“, gemessen an den Bahnen |
| Übersicht der Karte, Höhe je Bahn | 36/18/16/16/16 px, Schrift beschnitten | 22 px je Bahn, nichts beschnitten |
| `#uebersicht&last` am Ende: Features verdeckt | „Idee 8“ unter der Übersicht | 31 von 31 sichtbar (Platz unten frei) |
| `#uebersicht` (passt in die Sicht) | Übersicht mit Fenster 100 % | keine Übersicht |
| `#liste&last` quer | scrollWidth 1318 bei 1280 | 1280, nichts quer |
| Metatext | 14 px (Token fehlte) | 13 px (`--text-m`) |
| Höchste Karte `#nah` | Ticket 59, Session 84 px | Ticket 58, Session 81 px |
| Leiser gestellt (`#herkunft`) | 2,1:1 | 3,7:1; „braucht dich“ bei 0,9 Deckkraft |
| Details bei 700 px | über dem gewählten Knoten | unten, Knoten darüber sichtbar |

Detector nachher: Quelltext ohne Befund. URL-Scans: `text-occlusion` nur noch, wo die Karte am oberen Rand unter der schwebenden Übersicht liegt (gewollt, am Ende frei); `low-contrast` 3,7:1 bei leiser gestellten Knoten, gewollt nach Entscheidung 2.
