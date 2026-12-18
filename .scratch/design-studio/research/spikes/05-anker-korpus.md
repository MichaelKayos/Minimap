# SP-03: Anker-Korpus und Schwellen (Ticket 05)

Stand: 12.12.2026, Branch `spike/design-studio-05`. Bezug: [Ticket 05](../../issues/05-spike-anker-korpus.md), [Ticket 19](../../issues/19-reanchoring.md), Konzept §7 „Reanchoring“, §10 Q-04, §12 ADR-B03 und SP-03.

## Ergebnis in Kürze

- Korpus: Basisseite „Kundenportal“ und **39 Fassungen** (plus eine unveränderte Kontrolle), 12 feste Anker, **468 Sollzellen** (444 „gefunden“, 3 „mehrdeutig“, 21 „fehlt“).
- Lauf in echtem Chromium (Microsoft Edge 158.0.4370.61, headless, Playwright).
- Mit den **Startgewichten und -schwellen aus §7** (auto ≥ 90, Abstand ≥ 20, Vorschlag ≥ 55) und **zwei Bewertungsregeln, die §7 nicht kennt**, ergibt sich: **0 falsche automatische Treffer** und **Q-04-Teilkorpus 202 / 202 = 100 %** automatisch.
  - Ohne Regeln entstehen 2 falsche automatische Treffer, in den Fassungen 36 und 37, bei jeder Schwelle (siehe Ablation).
  - Die Regel „Namenswiderspruch“ ist zwingend.
  - Die Regel „Schlüsselkonflikt“ ist nötig, damit Löschfälle nicht als falsche Vorschläge erscheinen.
- **Empfehlung für Ticket 19:** auto ≥ 90, Abstand ≥ 30, Vorschlag ≥ 45, dazu drei feste Regeln (siehe unten). Ergebnis: 0 falsche Treffer, Q-04 100 %, mehrdeutig 3 / 3, fehlt 21 / 21, 0 falsche Vorschläge.
- Anker **ohne Projektschlüssel** (`data-testid`) werden mit den Startgewichten **nie automatisch** zugeordnet; ihr Höchstwert liegt bei 65 Punkten. Auf der unveränderten Seite landen sie bei 57–62 Punkten als Vorschlag. Das ist die wichtigste Eingabe für Ticket 19 (siehe „Folgen für Ticket 19“).

| Kriterium | Ergebnis | Stand |
|---|---|---|
| Korpus mit Sollfällen unter `fixtures/design-studio/` | 39 Fassungen, `expected.json` mit Sollergebnis je Anker und Fassung, Korpusprüfung im Runner | erfüllt |
| Kalibrierte Schwellen und Liste der unterstützten Fälle | Schwellen, zulässige Bereiche, Leave-one-out, Fallliste unten | erfüllt |
| 0 falsche automatische Treffer (Q-04) | 0 von 202 automatischen Zuordnungen (Empfehlung), auch bei Startwerten und in jedem Leave-one-out-Lauf der sicheren Kalibrierung; Voraussetzung: Regel „Namenswiderspruch“ | erfüllt |
| ≥ 90 % automatische Zuordnung bei gleichbleibenden Projektankern (Q-04) | 202 / 202 = 100 %, rechnerisch vorgegeben (siehe „Was Q-04 hier misst“) | erfüllt |

## Korpus

Dateien unter `fixtures/design-studio/kundenportal/`:

- `base.html` und `portal.css`: Kundenliste mit Kopfzeile und Navigation, Button „+ Neu“, Suchfeld, Statusfilter, Tabelle mit fünf Zeilen und „Details“-Links, Seitennavigation, Formular „Kunde anlegen“. Nach der Gastseite des abgenommenen Clickdummys (Fassung A).
- `changes/NN-<slug>.html`: die Fassungen. Sie sind mit `spikes/design-studio-05/build-corpus.mjs` aus `base.html` erzeugt; jede Fassung ist eine Folge von Textersetzungen, die genau einmal greifen müssen.
- `expected.json`: Anker (Basis-Selektor und Bezeichnung), je Fassung Viewport, Hash-Route und Sollergebnis je Anker: `found` mit Selektor des Ziels, `ambiguous` mit den Kandidaten, `missing` (optional `unsupported`). Ohne Eintrag gilt `found` mit dem Basis-Selektor.

Anker: A01 Überschrift „Kunden“, A02 Button „+ Neu“ (`create-customer`), A03 Suchfeld (`search`), A04 Statusfilter (`status-filter`), A05 Zeile KA-102 (`row-KA-102`), A06 Link „Berichte“, A07 Formularfeld Name (`id`), A08 Formularauswahl Status (`id`, gleicher Name wie A04), A09 „Speichern“ (`save-customer`), A10 „Weiter“, A11 Zeile KA-104 (`row-KA-104`), A12 „Details“ in Zeile KA-103. Sechs Anker tragen einen Projektschlüssel, sechs nicht.

Abgedeckte Fälle aus SP-03 und §7: Umordnung (03, 04, 22, 24), doppelte Test-ID (12, 13, 14), Labeltausch (22), Route/Hash (27, 28), responsive Umsortierung (20 nur CSS, 21 anderes Markup), unzugängliche Teilbäume (30 geschlossener Shadow Root, 39 Canvas). Dazu die Prüffälle aus §7: gleicher Schlüssel mit anderem Label (01, 31), zwei gleichartige Filter (14), Knoten gelöscht und Nachbar bleibt (15, 16, 17), mobile Umordnung (20, 21). Zusätzlich: Hochstapler an gleicher Stelle (35), Schlüssel wandert auf Wrapper (36) oder auf anderes Element (37), gemeinsames Ziel nach Löschung (17), Text, Wrapper, Klassen, Attribute, ids, Test-IDs entfernt oder umbenannt, anderer Container, Dialog, Einfügungen, Elementart geändert, offener Shadow Root, ganze Seite auf Englisch.

**Ehrlichkeit der Sollfälle.** Korpus und `expected.json` wurden vor dem Bewertungsprototyp committet (`84e5d8b4`). Danach gab es eine einzige Änderung: in Fassung 31 traf der Selektor für A10 nichts, weil die Seitennavigation auf Englisch „Pages“ heißt (`6e1907ce`). Die Korpusprüfung hat das vor der ersten Bewertung gemeldet. Der Q-04-Teilkorpus wird berechnet, nicht von Hand gelistet: Der Anker hat in der Basis einen Schlüssel, derselbe Schlüssel kommt in der Fassung genau einmal vor, und zwar auf dem Sollziel.

## Algorithmus

Prototyp: `spikes/design-studio-05/anchor.js` (läuft im Gastdokument), `run.mjs` (Runner). Aufruf: `node spikes/design-studio-05/run.mjs` (etwa 1 Minute; `--reuse` wertet den letzten Browserlauf neu aus, `--no-hard-rules` und `--no-ancestor-keys` schalten Teile ab).

**Aufnahme** (je Anker): kanonische Route (Hash-Route ohne Query), Viewport, Tag, Rolle, zugänglicher Name (gekürzt auf 120 Zeichen), Projektschlüssel aus der konfigurierten Liste (`data-testid`), HTML-`id`, Klassen, bis zu drei semantische Vorfahren (Rolle, Name, eigener Schlüssel), Pfad aus drei Vorfahren-Tags, Box in Dokumentkoordinaten. Neu gegenüber §7: eine **Schlüsselliste der Seite** (höchstens 200 Werte von `data-testid`), um ein geändertes Schlüsselschema zu erkennen. Keine Eingabewerte.

**Eingrenzen:** Weicht die kanonische Route ab, ergibt jeder Anker „Ziel fehlt“ (Kontext). Query-Parameter zählen nicht.

**Kandidaten:** alle Elemente gleicher Elementart (Rollen sind gruppiert: Button und Link; Textfeld und Suchfeld; Combobox und Listbox; Zeile, Listeneintrag und Artikel) und alle Träger des Ankerschlüssels. Offene Shadow Roots werden durchlaufen, geschlossene nicht.

**Signale und Gewichte** (Startwerte §7, unverändert):

| Signal | Punkte | Regel |
|---|---|---|
| Projektschlüssel | 80 | gleicher Wert, eindeutig, passende Elementart. Doppelt oder artfremd: 40. Kandidat trägt einen anderen Schlüssel, während das Schema intakt ist (≥ 50 % der aufgenommenen Schlüssel noch vorhanden): −40. |
| Rolle und Name | 25 | Rollenfaktor (gleich 1, gleiche Art 0,8) mal Namensähnlichkeit (Bigramm-Dice) |
| Semantische Vorfahren | 20 | je aufgenommenem Vorfahr bester Treffer: gleiche Rolle 0,5 plus 0,5 mal Namensähnlichkeit; tragen beide einen Schlüssel, zählt nur Gleichheit |
| Kurzer Selektor | 15 | Tag 4, Klassen-Jaccard 4, Pfad 4, gleiche `id` 3 |
| Geometrie | 5 | Abstand der Mittelpunkte, 0 bei 300 px; bei anderem Viewport oder unsichtbarem Element 0 (neutral, kein Abzug) |

Summe auf 0–100 begrenzt. **Abkürzung:** eindeutiger Schlüssel mit passender Art ergibt mindestens 95. **Namenswiderspruch:** heißt der Schlüsselträger anders (Ähnlichkeit < 0,5) und trägt ein anderer Kandidat Rolle und Namen des Ankers (≥ 0,9), zählt der Schlüssel nur 40.

**Entscheidung:** bester Kandidat ≥ auto und Abstand zum Zweiten ≥ Abstand → `attached`. Sonst ≥ Vorschlag: `ambiguous`, wenn auch der Zweite ≥ Vorschlag liegt und der Abstand zu klein ist, andernfalls `suggested`. Darunter `missing`. **Deduplizierung:** landen zwei automatische Treffer auf demselben Element, werden beide mehrdeutig (im Korpus nie ausgelöst). **Feste Regeln** (empfohlen): doppelter Schlüssel, Schlüssel auf artfremdem Element und Namenswiderspruch werden nie automatisch, unabhängig von den Schwellen.

## Was Q-04 hier misst

Die 100 % im Q-04-Teilkorpus folgen aus der Rechnung, nicht aus dem Korpus:

- Ein eindeutiger Schlüssel auf passender Elementart ergibt mindestens 95 Punkte (Abkürzung).
- Ein Kandidat ohne Schlüssel erreicht höchstens 25 + 20 + 15 + 5 = 65 Punkte.
- Der Teilkorpus ist genau als „Schlüssel eindeutig und auf dem Ziel“ definiert.

Damit ist jeder Q-04-Fall automatisch, solange auto ≤ 95 und Abstand ≤ 30 gelten. **Abstand 30 ist der größte Wert, der nie einen Q-04-Treffer kostet** (95 − 65). Ein Namenswiderspruch würde dies brechen, er tritt im Teilkorpus aber nicht auf, weil kein anderer Kandidat den alten Namen trägt.

Die Fälle, die die Schwellen wirklich prüfen, sind die anderen: doppelte Schlüssel (12, 13, 14), Löschung mit Nachrücker oder Hochstapler (17, 35), Schlüssel auf Wrapper oder auf anderem Element (36, 37) sowie alle schlüssellosen Anker.

## Ablation der Bewertungsregeln

Jede Zeile schaltet eine Regel ab; ohne die festen Entscheidungsregeln, Empfehlung 90 / 30 / 45:

| Regel aus | Falsch auto | Soll „fehlt“ erkannt | Falsche Vorschläge | Sicher behandelt | Einordnung |
|---|---|---|---|---|---|
| keine (alle an) | 0 | 21 / 21 | 0 | 435 / 444 | – |
| alle (reines §7) | **2** (36, 37; bei jeder Schwelle) | 19 / 21 | 2 | 433 / 444 | – |
| Namenswiderspruch | **1** (37; bei jeder Schwelle) | 21 / 21 | 0 | 434 / 444 | **zwingend**; deckt auch 36 ab |
| Schlüsselkonflikt (−40) | 0 | 19 / 21 | 2 (17, 35: Nachrücker und Hochstapler als Vorschlag) | 435 / 444 | **nötig** gegen falsche Vorschläge |
| Schema-Prüfung zum Konflikt | 0 | 21 / 21 | 0 | 429 / 444 (10, 11 werden „fehlt“) | empfohlen |
| Schlüssel doppelt halbieren | 0 | 21 / 21 | 0 | 435 / 444 | optional; der Abstand fängt es ab |
| Schlüssel artfremd halbieren | 0 | 21 / 21 | 0 | 435 / 444 | optional; der Namenswiderspruch fängt 36 ab |

Die festen Entscheidungsregeln (doppelt, artfremd, Namenswiderspruch nie automatisch) ändern im Korpus kein Ergebnis. Sie machen die Sicherheit aber unabhängig vom Abstand: Doppelte Schlüssel erreichen 97 Punkte und sind nur durch einen Abstand von 0,7–6,3 Punkten geschützt.

## Kalibrierung

Die Seite liefert die Punktzahlen; die Schwellen werden in Node über ein Raster gesucht (auto 40–100, Abstand 0–40, Vorschlag 20–80). Ziel der „sicheren“ Kalibrierung: 0 falsche automatische Treffer, volle Q-04-Quote, Soll-„mehrdeutig“ erkannt, dann der größte Sicherheitsrand zu beiden Seiten. Der Rand ist der kleinste Punktabstand eines Falls, der nicht automatisch werden darf, zur Auto-Zone (in Punkten oder Abstand), und umgekehrt für die Q-04-Fälle. Zum Vergleich eine „gierige“ Kalibrierung, die möglichst viele automatische Funde sucht. Beide werden mit Leave-one-out geprüft: Schwellen ohne die geprüfte Fassung kalibrieren, dann auf diese anwenden.

Bewertungsregeln an, feste Entscheidungsregeln aus:

| Variante | auto / Abstand / Vorschlag | Falsch auto | Q-04 | auto ohne Schlüssel | mehrdeutig | fehlt | falsche Vorschläge | Rand falsch / Q-04 | Leave-one-out falsch auto |
|---|---|---|---|---|---|---|---|---|---|
| Startwerte §7 | 90 / 20 / 55 | 0 | 202 / 202 | 0 / 227 | 3 / 3 | 21 / 21 | 1 | 13,7 / 10,0 | – |
| **Empfehlung** | **90 / 30 / 45** | **0** | **202 / 202** | 0 / 227 | 3 / 3 | 21 / 21 | **0** | 13,8 / 10,0 | – |
| sicher kalibriert | 56 / 33 / 41 | 0 | 202 / 202 | 39 / 227 (17 %) | 3 / 3 | 21 / 21 | 0 | 15,5 / 14,8 | 0 (auto 56–61, Abstand 29–38) |
| gierig (nicht empfohlen) | 41 / 18 / 41 | 0 | 202 / 202 | 180 / 227 (79 %) | 3 / 3 | 21 / 21 | 0 | **0,5** / 29,8 | **1** |

- Zulässiger Bereich bei auto 90 und Vorschlag 45: Abstand **7–47** im Korpus; Obergrenze aus der Rechnung 30 (siehe oben). Bei Abstand 30: auto 40–100.
- **Vorschlag:** Zulässig ist 41–53. Unterhalb von 41 wird ein Soll-„fehlt“ zum Vorschlag (A04 in 15 und 30 mit 40,5). Oberhalb von 53 wird Fassung 36 zum falschen Vorschlag (Wrapper 64, echter Button 53, sonst mehrdeutig). 45 liegt 4,5 über der unteren und 8 unter der oberen Grenze. Der Preis: Richtige Ziele mit 44,2 (02-A01) und 42,3 (19-A07/A08) fallen auf „Ziel fehlt“. Leave-one-out hat nur auto und Abstand variiert. Der Abstand trägt die Sicherheit, nicht die Punktschwelle: Doppelte Schlüssel erreichen **97 Punkte** bei Abstand 0,7–6,3 (Fassungen 12, 13, 14). Der höchste falsche Spitzenwert mit großem Abstand ist 76,2 (Fassung 37, Schlüssel wiederverwendet, Abstand 17,5).
- Mit den festen Regeln fallen diese Fälle aus der Rechnung, und der Rand zu falschen Treffern steigt bei der Empfehlung auf 49,5. Der Abstand bleibt nötig, damit „mehrdeutig“ angezeigt wird.
- Die gierige Variante zeigt das Risiko: Sie ordnet 79 % der schlüssellosen Anker automatisch zu, hat aber nur 0,5 Punkte Rand, und im Leave-one-out entsteht ein falscher Treffer. Die sichere Variante gewinnt 17 % der schlüssellosen Anker bei 0 Fehlern im Leave-one-out. Das beruht auf einer einzigen Seite mit wenigen schwierigen schlüssellosen Fällen (22, 34). Darum empfehle ich die sichere Variante nicht als Standard (siehe Grenzen).
- Vorfahren mit Schlüssel (Zeile als Vorfahr eines „Details“-Links) ändern bei der Empfehlung kein Ergebnis. A12 bleibt mehrdeutig (58,7 gegen 51,3), weil Tabelle und `main` bei allen Zeilen gleich sind.

Präzision und Recall bei der Empfehlung (Zellen ohne Kontrolle):

| Soll \ Ergebnis | automatisch | Vorschlag | mehrdeutig | fehlt |
|---|---|---|---|---|
| gefunden (444) | 202 | 190 | 43 | 9 |
| mehrdeutig (3) | 0 | 0 | 3 | 0 |
| fehlt (21) | 0 | 0 | 0 | 21 |

- Präzision automatisch: 202 / 202 = 100 %.
- Recall automatisch: alle Soll-„gefunden“ 202 / 444 = 45,5 %, mit Schlüssel 202 / 217 = 93,1 %, Q-04-Teilkorpus 100 %, ohne Schlüssel 0 / 227.
- Sicher behandelt (automatisch richtig, Vorschlag richtig oder mehrdeutig mit Ziel in der Liste): 435 / 444 = 98,0 %. In allen 43 mehrdeutigen Zellen steht das Ziel unter den Kandidaten ≥ 45 (aus `raw-start.json` geprüft). In 9 Zellen fehlt ein Ziel, das es gibt (siehe nicht unterstützte Fälle). Jeder Vorschlag zeigt auf das richtige Element.

## Ergebnis je Fassung (Empfehlung)

Zeichen: ✓ automatisch richtig, ~ Vorschlag richtig, ? mehrdeutig (Soll gefunden), ?✓ mehrdeutig wie Soll, ~? Vorschlag bei Soll mehrdeutig, – fehlt (Soll gefunden), –✓ fehlt wie Soll, ! falscher Vorschlag, ✗ falscher automatischer Treffer, ᴰ durch Deduplizierung. Zahl: Punktzahl des besten Kandidaten.

| Fassung | A01 | A02 | A03 | A04 | A05 | A06 | A07 | A08 | A09 | A10 | A11 | A12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 00-unveraendert | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 01-text-button | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 02-text-ueberschrift | – 44 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 03-zeilen-umsortiert | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 04-filter-reihenfolge | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 05-wrapper-hinzu | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 06-wrapper-entfernt | ~ 48 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 61 | ~ 61 | ✓ 100 | ~ 59 | ✓ 100 | ? 58 |
| 07-klassen-umbenannt | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 58 | ~ 58 | ✓ 100 | ~ 56 | ✓ 100 | ? 55 |
| 08-attribute-geaendert | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 09-ids-geaendert | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 59 | ~ 59 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 10-testids-entfernt | ~ 57 | ~ 57 | ~ 57 | ~ 57 | ? 57 | ~ 60 | ~ 62 | ~ 62 | ~ 59 | ~ 60 | ? 57 | ? 59 |
| 11-testids-umbenannt | ~ 57 | ~ 57 | ~ 57 | ~ 57 | ? 57 | ~ 60 | ~ 62 | ~ 62 | ~ 59 | ~ 60 | ? 57 | ? 52 |
| 12-testid-doppelt | ~ 57 | ?✓ 97 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 61 | ~ 61 | ✓ 100 | ~ 59 | ✓ 100 | ? 59 |
| 13-zeile-dupliziert | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ?✓ 97 | ~ 60 | ~ 61 | ~ 61 | ✓ 100 | ~ 59 | ✓ 100 | ? 58 |
| 14-filter-doppelt | ~ 57 | ✓ 100 | ✓ 100 | ?✓ 97 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 15-filter-entfernt | ~ 57 | ✓ 100 | ✓ 100 | –✓ 41 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 16-button-entfernt | ~ 57 | –✓ 32 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 17-zeile-entfernt | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | –✓ 35 | ~ 60 | ~ 61 | ~ 61 | ✓ 100 | ~ 59 | ✓ 100 | ? 58 |
| 18-in-anderen-container | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 19-formular-in-dialog | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | – 42 | – 42 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 20-responsive-mobil | ~ 52 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 55 | ~ 57 | ~ 57 | ✓ 100 | ~ 55 | ✓ 100 | ? 54 |
| 21-responsive-karten | ~ 52 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 52 | ~ 57 | ~ 57 | ✓ 100 | ~ 55 | ✓ 100 | – 38 |
| 22-labeltausch-reihenfolge | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 57 | ✓ 100 | ? 59 |
| 23-text-und-testid-geaendert | ~ 57 | – 24 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 24-neue-erste-zeile | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 61 | ~ 61 | ✓ 100 | ~ 59 | ✓ 100 | ? 58 |
| 25-mehr-zeilen | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 57 | ~ 57 | ✓ 100 | ~ 55 | ✓ 100 | ? 59 |
| 26-button-zu-link | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 27-route-query | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 57 |
| 28-andere-route | –✓ 0 | –✓ 0 | –✓ 0 | –✓ 0 | –✓ 0 | –✓ 0 | –✓ 0 | –✓ 0 | –✓ 0 | –✓ 0 | –✓ 0 | –✓ 0 |
| 29-shadow-offen | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 30-shadow-geschlossen | ~ 57 | ✓ 100 | –✓ 16 | –✓ 41 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 31-englisch | – 32 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | – 36 | ~ 58 | ~ 58 | ✓ 100 | – 29 | ✓ 100 | – 34 |
| 32-status-geaendert | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 33-feld-hinzu | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 62 | ~ 60 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 34-zweites-formular | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ? 62 | ? 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 35-hochstapler-zeile | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | –✓ 35 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 36-testid-auf-wrapper | ~ 57 | ? 64 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ✓ 100 | ~ 60 | ✓ 100 | ? 59 |
| 37-testid-wiederverwendet | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 62 | ~ 62 | ? 76 | ~ 60 | ✓ 100 | ? 59 |
| 38-zeile-in-andere-tabelle | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | ✓ 100 | ~ 60 | ~ 61 | ~ 61 | ✓ 100 | ~ 59 | ✓ 100 | ? 59 |
| 39-tabelle-als-canvas | ~ 57 | ✓ 100 | ✓ 100 | ✓ 100 | –✓ 0 | ~ 60 | ~ 61 | ~ 61 | ✓ 100 | ~ 59 | –✓ 0 | –✓ 9 |

## Unterstützte Fälle

**Automatisch** (Anker mit eindeutigem Projektschlüssel): Textänderung und Labeländerung bei gleichem Schlüssel (01, 31 ganze Seite auf Englisch), Umordnung (03, 04, 22, 24), Wrapper hinzu und entfernt (05, 06), Klassen umbenannt (07), Attribute (08), ids (09), anderer Container (18, 19 Dialog, 38 zweite Tabelle), responsive Umsortierung per CSS und mit anderem Markup samt Elementart Zeile → Listeneintrag (20, 21), Einfügungen (24, 25, 33), Button → Link (26), Route mit Query (27), offener Shadow Root (29), geänderter Inhalt (32), zweites Formular (34).

**Sicher erkannt:**

- Doppelte Test-ID (12, 13, 14) wird „mehrdeutig“.
- Entfernt, auch mit Nachbar oder Nachrücker an gleicher Stelle (15, 16, 17), und Hochstapler gleichen Namens (35) werden „Ziel fehlt“.
- Andere Route (28) wird „Ziel fehlt“.
- Geschlossener Shadow Root und Canvas (30, 39) werden „Ziel fehlt“, im Produkt `unsupported`.
- Schlüssel auf Wrapper (36) oder auf anderem Element (37) wird „mehrdeutig“, mit dem richtigen Ziel in der Liste.

**Als Vorschlag** (Nutzer bestätigt): alle Anker ohne Projektschlüssel, solange Rolle, Name und Umgebung im Wesentlichen bleiben, sowie Anker mit Schlüssel, wenn alle Test-IDs entfernt oder umbenannt sind (10, 11; das Schema gilt dann als geändert, kein Abzug).

## Nicht unterstützte Fälle und Grenzen

- **Schlüssel und Label gleichzeitig geändert** (23): Der Schlüsselkonflikt drückt das echte Ziel auf 0 Punkte, Ergebnis „Ziel fehlt“. Das ist gewollt konservativ; bleibt als Neuzuordnung durch den Nutzer.
- **Schlüssellose Anker bei großen Änderungen:** Überschrift umbenannt (02: 44 Punkte, knapp unter Vorschlag), ganze Seite übersetzt (31: A01, A06, A10, A12), Formular aus `main` in einen Dialog verschoben (19: A07, A08 mit 42), mobile Karten (21: A12). Ergebnis „Ziel fehlt“ trotz vorhandenem Ziel.
- **Wiederholte Beschriftungen ohne Schlüssel** („Details“ in jeder Zeile, A12): immer „mehrdeutig“, auch auf der unveränderten Seite. Gleiches gilt für Zeilen, wenn alle Test-IDs fehlen (10, 11), und für gleichnamige Felder in einem zweiten Formular (34).
- **Verborgenes Ziel:** In 20 und 21 ist die Navigation bei 390 px ausgeblendet (`display: none`). A06 gilt dort als „gefunden“ (Vorschlag ohne Geometrie). Ob ein vorhandenes, aber unsichtbares Ziel im Produkt „Ziel gefunden“ heißen soll, ist offen für Ticket 19.
- **Nicht geprüft:** Epoch- und HMR-Verhalten (ein statischer Korpus kann es nicht zeigen), SPA-Routenwechsel, Iframes, Electron 45.7.0 selbst (gemessen in Edge 158; beide Chromium) und die Leistung bei großen Seiten (der Prototyp bewertet alle Elemente gleicher Art, im Korpus unter 150).
- **Rolle und Name sind angenähert** (DOM-Regeln statt Accessibility-Baum). Beispiel: Der Zeilenname wird ohne Leerzeichen zwischen den Zellen gebildet („mira bauerinteressentinka-102…“). Im Produkt sollte CDP (`Accessibility.getPartialAXTree`) den Namen liefern; ein Abgleich an den 12 Ankern steht aus.
- **Repo-Prüfungen:** ESLint, oxlint und oxfmt sind für `spikes/design-studio-05/` sauber. `npm run quality:change -- --base 206d3fe4` meldet die drei Spike-Dateien und `portal.css` als ungenutzte Dateien und `anchor.js`/`run.mjs` mit Komplexitätsbefunden. `npm run check` würde daran scheitern, solange `spikes/` nicht ausgenommen ist. Die Konfiguration ist bewusst nicht geändert: Wegwerfcode, vor dem Mergen entfernen oder ausnehmen.
- **Überanpassung:** Korpus, Sollfälle und Algorithmus stammen aus einer Hand und von einer Seite. Die Empfehlung bleibt darum bei den Startwerten von §7 und ändert nur Abstand und Vorschlag innerhalb breiter zulässiger Bereiche (Abstand 7–47, auto 40–100).

## Folgen für Ticket 19

Vorschlag für die Abnahmekriterien und den Entwurf (Ticket und Spec sind hier nicht geändert):

1. **Schwellen:** automatisch bei Punktzahl ≥ 90 **und** Abstand zum Zweiten ≥ 30; Vorschlag ab 45; bei Abstand < 30 und Zweitem ≥ 45 „mehrdeutig“; darunter „Ziel fehlt“. Gewichte wie §7 (80 / 25 / 20 / 15 / 5, Abkürzung 95).
2. **Regeln:**
   - **Zwingend** ist der Namenswiderspruch. Heißt der Schlüsselträger anders und trägt ein anderer Kandidat Rolle und Namen des Ankers, zählt der Schlüssel nur halb, und der Kandidat wird nie automatisch.
   - **Nötig** ist der Schlüsselkonflikt. Trägt ein Kandidat einen anderen Schlüssel, gibt es 40 Punkte Abzug, solange das Schema intakt ist (≥ 50 % der aufgenommenen Schlüssel vorhanden). Diese Schema-Prüfung ist empfohlen.
   - **Empfohlen als Sicherheitsnetz**, damit nicht allein der Abstand schützt: Doppelter oder artfremder Schlüssel wird nie automatisch zugeordnet.
   - **Deduplizierung:** Zwei automatische Treffer auf dasselbe Element werden beide mehrdeutig.
3. **Anker-Modell:** Der `ElementAnchor` speichert zusätzlich die Schlüsselliste der Seite (höchstens 200 Werte des konfigurierten Attributs) und je Vorfahr dessen Schlüssel. Route: Hash-Route ohne Query.
4. **Suche:** offene Shadow Roots durchlaufen; geschlossene Shadow Roots und Canvas ergeben `unsupported`.
5. **Abnahmekriterium „Korpus aus 05 erfüllt Q-04“ konkret:** Der Runner (oder sein Nachfolger als Test gegen die Electron-View) zeigt auf `fixtures/design-studio/kundenportal/` mit 39 Fassungen und 468 Zellen:
   - 0 falsche automatische Treffer;
   - Q-04-Teilkorpus ≥ 90 % (Prototyp: 202 / 202);
   - Soll „mehrdeutig“ 3 / 3 und Soll „fehlt“ 21 / 21;
   - 0 falsche Vorschläge;
   - Sicherheitsrand der automatischen Zuordnung ≥ 10 Punkte. Der Rand des Vorschlags liegt nur bei 4,5 Punkten und gehört nicht zum Kriterium.
6. **Produktfolge:** Ohne `data-testid` ordnet das Studio nie automatisch zu, nicht einmal nach einem Reload ohne Änderung. Gruppen zeigen dann „Vorschlag“ statt „Ziel gefunden“, bis der Nutzer bestätigt. Will man das ändern, braucht es einen Korpus mit mehreren Seiten und mehr schlüssellosen Gegenbeispielen. Die sichere Kalibrierung (56 / 33 / 41) wäre dafür der Ausgangspunkt; sie ordnete hier 17 % der schlüssellosen Anker ohne Fehler zu. Alternativ macht SP-06 (Instrumentierung) Projektschlüssel billig.
