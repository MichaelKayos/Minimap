# Urteile zu den Tickets des App-Rahmens, M1

Geprüft und gegengeprüft am 25. Dezember 2026: jeder Haken am Wortlaut seines Kriteriums. Stand `5e8b84d69`, CI-Lauf 51783498278 auf `f7e1724df` („Entwurf grün“, E2E 254 von 254).

| Ticket | Urteil | Was fehlt |
| --- | --- | --- |
| 03, 04, 16, 19, 73, 75 | **belegt** | nichts |
| 07 | **teilweise** | Kriterien 3 und 4 (TICKET-1, TICKET-2) |
| 17 | **teilweise** | Kriterien 3 und 4 (TICKET-3, TICKET-4), Kriterium 1 braucht eine Entscheidung |
| 18 | **teilweise** | Kriterium 1 (TICKET-3) |
| 20 | **teilweise** | Kriterien 1 und 3 brauchen eine Entscheidung |

Im Code steckt dahinter kein falsches Verhalten. Es geht um verfehlte oder nicht belegte Kriterien, und die sind nach dem Auftrag P1. **Damit nehme ich „keine offenen P1“ für `f7e1724df` zurück.** Die Reviews der Pakete hatten TICKET-3 übersehen; die feste Zahl `LINES` geht auf meinen eigenen Befund V1 zurück.

## TICKET-1. P1 · Ticket 07, Kriterium 3: Das Ziehen aus der Seitenleiste ist nicht belegt

**Stelle:** `src/renderer/src/composables/use-session-tree-drag.ts:63`; Ticket 07

**Befund:** Das Kriterium nennt vier Wege, seine Prüfzeile verlangt sie in der echten App. Explorer, Raster-Popup (`session-daneben-oeffnen:34`) und Kopfzeile (`felder-anordnen:34`) sind durch E2E belegt; der Kommentar im Ticket nennt das zu niedrig. Für die Seitenleiste prüft kein Test, dass eine gezogene Session an einem Feld ankommt. `SessionTree.link.test.ts` prüft nur das Verknüpfen. Ein Fehler ist nach dem Diff unwahrscheinlich.

**Vorschlag:** Die vier Wege mit `npm run live` ziehen, wie die Prüfzeile es verlangt, oder einen Test vom Session-Baum bis zum Loslassen am Feld schreiben und die Prüfzeile vom Nutzer ändern lassen.

## TICKET-2. P1 · Ticket 07, Kriterium 4: Der grüne CI-Lauf enthält den letzten Code des Tickets nicht

**Befund:** `c1002a6df` („Composer liest Zugdaten hereingereicht“, Merge `b620a65c8`) gehört zu Ticket 07 und ist kein Vorfahr von `f7e1724df`. Zum Stand mit diesem Commit gibt es noch keinen Lauf.

**Vorschlag:** Den Beleg mit dem Lauf der nächsten Runde (`cda558bca` oder neuer) neu setzen.

## TICKET-3. P1 · Tickets 17 (Kriterium 3) und 18 (Kriterium 1): Umzüge verschiedener Bereiche ändern doch dieselbe Datei

**Stelle:** `LINES` in `tests/lint/rahmen-liste.test.ts` und in `tests/lint/importeure-der-rahmen-stores.test.ts`

**Befund:** Beide Kriterien sagen, Umzüge verschiedener Bereiche ändern nie dieselbe Datei. `LINES` ist eine Summe über alle Listen, jede gestrichene Zeile ändert sie. Schon eingetreten: Der Merge `b620a65c8` musste 500 auf 499 setzen. Nachgestellt: Streichen zwei Branches verschieden viele Zeilen, gibt es einen Konflikt; streichen sie gleich viele, geht der Merge still durch, und die Zahl stimmt danach nicht. Dazu stehen sechs der 13 Fachdateien auch in Listen anderer Bereiche.

**Vorschlag:** Die Zahl je Liste führen, in der Liste selbst (etwa erste Zeile). Das behebt auch TICKET-4 für den Tausch zwischen zwei Listen. Für die sechs Fachdateien in fremden Listen: Kriterium ändern lassen oder die Zeilen nach der Datei zuordnen.

## TICKET-4. P1 · Ticket 17, Kriterium 4: Ein neuer Eintrag fällt nicht auf, wenn zugleich einer gestrichen wird

**Befund:** Nachgestellt: `MainPages.vue` importiert eine Komponente der Sessions statt `CostsPage.vue`, eine Zeile in `costs.txt` gestrichen, eine in `sessions.txt` neu. Alle 69 Tests bleiben grün, und `quality:change` vergleicht nur Importe mit Zeilen. Verlangt ist rot, „wenn ein Eintrag dazukommt“. Der Kommentar im Ticket nennt die Grenze offen, eine Entscheidung ist das nicht.

**Vorschlag:** Mit der Zahl je Liste aus TICKET-3. Ein Tausch innerhalb derselben Liste bliebe möglich; das gehört als Grenze vom Nutzer bestätigt oder gegen `main` verglichen.

## Fragen an den Nutzer

1. **Ticket 17, Kriterium 1:** Die Zone steht in `.fallowrc.frame.jsonc` statt in `.fallowrc.jsonc`, weil fallow einer Datei nur eine Zone gibt. Die Abdeckung stimmt. Empfehlung: annehmen und das Kriterium anpassen.
2. **Ticket 20, Kriterien 1 und 3:** Drei von fünf Dateien sind umgezogen. `studio-layout.ts` und `sidebar-activity-rows.ts` bleiben, weil der Rahmen sie importiert; Kriterium 2 sieht das vor, Kriterium 1 verlangt trotzdem alle fünf. Die Tickets 66 und 28 holen sie nach. Empfehlung: annehmen und die Kriterien auf drei Dateien fassen.
