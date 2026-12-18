---
stage: verify
---

# 29: Forschungsnotizen im lokalen Pool sammeln

**What to build:** Im Studio eine Interviewaussage oder Beobachtung ohne vorbereitete Persona erfassen und später im selben Ordner wiederfinden.

**Type:** task

**Status:** ready-for-agent

Plan: [Research im Studio](../specs/research-im-studio.md) · [Entscheidungen](../spec.md) A5, A6, A8 · R1, R2, R6 · [Klickweg](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#pool)

Für das Speichern den AppData-Port und den Fensterkontext nutzen. Vergleich für getrennte Umgebungen in `src/main/studio/assignments.ts`. Kein Vorgriff auf Clustering oder KI.

**Früher:** `design-studio/29`

## Abnahmekriterien

- [x] „Research“ ist über Studio erreichbar. Ein leerer Pool bietet direkt „Notiz anlegen“. Zurück lässt den aktiven Prototyp und dessen Feedbackentwurf unverändert.
- [x] Art, Quelle oder Fallkürzel und Wortlaut lassen sich per Tastatur erfassen. Leere oder nur aus Leerzeichen bestehende Pflichtfelder verhindern das Speichern. Abbrechen erzeugt keinen Eintrag.
- [x] Die gespeicherte Notiz öffnet sich mit derselben Kennung, Quelle, Art und ungekürztem Wortlaut nach dem Neustart. Zwei wortgleiche Eingaben erhalten unterschiedliche Kennungen.
- [x] Die Liste lässt sich auf „Ohne Persona“ einschränken. Bis zur ersten Zuordnung gehören alle Notizen dazu.
- [x] Ein zweiter Projektordner sieht keine Daten des ersten. Ein verspäteter Lesevorgang aus dem ersten Ordner ändert die zweite Ansicht nicht.
- [x] Fehler beim Lesen oder Speichern werden als Wort angezeigt. Die Eingabe bleibt beim Schreibfehler erhalten. Beschädigte Daten werden nicht als leere Sammlung überschrieben.
- [x] Ein Test mit einem eindeutigen Marker belegt die lokale Ablage und das Ausbleiben von Projektdateien und Modellaufrufen beim Anlegen und Öffnen.

## Comments

15.12.2026 · Übergabe an den Autopilot nach Prüfung von Umfang, Abhängigkeiten und Abnahmekriterien. Referenz für den Entwurf ist der Clickdummy bei `a092c22d9`.

15.12.2026 · Umsetzung im Branch von PR #71. Der Research-Pool liegt im lokalen App-Profil, getrennt nach geöffnetem Ordner. Der Hauptprozess prüft den Fensterkontext und vor dem Schreiben nochmals den gelesenen Stand. Keine Zuordnung zu Personas vor Ticket 31. Der separate Ideation-Entwurf gehört zur Discovery.

Gezielt 89 Tests bestanden, darunter IPC, Vertrag, Ablage und Rückkehr zur aktiven Version. Live-Prüfung mit eigenem Testordner bei 1030 und 1280 Pixeln, danach beendet. Fall 72 prüft Tastatur, Marker im Profil, unveränderte Projektdateien, Feedbackentwurf, Neustart und Filter. Im ersten Testaufbau fehlte nach dem Neustart die ID im Selektor, weil der Dialoghelfer keinen Rückgabewert weiterreicht. Nach Korrektur bestanden 71 und 72 zusammen und danach die gesamte Electron-Stufe mit Ersatzanbieter (232 bestanden, einer übersprungen). Die direkte Prüfung eines ausbleibenden Modellaufrufs erfolgt im Routentest.

15.12.2026 · `npm run check` scheiterte in den Tests. Auszug aus dem Lauf mit 13 342 bestandenen und 40 übersprungenen Tests

```text
tests/lint/ergebnisformen.test.ts
AssertionError: Neuer Abweichler: dem Muster folgen. Umgebauter: aus OLD_FORMS streichen.
+ "ResearchResult"
tests/lint/reichweite-der-shells.test.ts:22:1 TestTimeoutError: Test timed out in 5000ms.
tests/lint/typbasiert.test.ts:53:17 TestTimeoutError: Test timed out in 120000ms.
tests/lint/v-html-abgesichert.test.ts:13:3 TestTimeoutError: Test timed out in 30000ms.
```

Die Ergebnisform ist korrigiert. Alle vier betroffenen Testsuiten bestanden in den gezielten Wiederholungen. Typprüfung, Build und Einstiegsbudget bestanden. `npm run quality:change` gegen den lokalen main meldete „complexity: 332 findings · duplication: 1 clone group · diff risk: 3 findings · 2673 changed files“. Gegen den Ticketstart mit `--base a61ba5727` lautete das Ergebnis „No issues in 34 changed files“. Bis zu einer erfolgreichen Gesamtprüfung bleibt das Ticket in Umsetzung.

15.12.2026 · Nachprüfung auf `c680dfdef` bestanden. `npm run check` mit 13 802 bestandenen und 40 übersprungenen Tests, Build, Einstiegslimit und Qualität grün. `npm run quality:change -- --base 6c1711875` mit gemessener Abdeckung ohne blockierenden Befund. Die bekannte Duplizierung der Git-Ansichten ist ein Hinweis. Der frühere Timeout in MainPages.test.ts:44 war auch auf der Basis reproduzierbar und blieb im letzten Gesamtcheck aus.

Alle zehn Studio-Fälle 71–79 mit Ersatzanbieter bestanden. Die lokale Electron-Gesamtstufe hatte 256 bestandene Fälle, einen übersprungenen und zwei Fehler außerhalb des Studios. 32b und 40 fanden „Projektübergabe“ nach vorherigen Suchtests nicht. Beide Fehler traten auch auf unverändertem `main` bei `6c1711875` auf. Im gezielten Durchlauf bestanden alle 14 Fälle einschließlich Suche und Inbox. Der Electron-Fall 72 bestätigte nach dem Neustart den unveränderten Projektordner und die Rückkehr zum Feedback. Die aktive Version bleibt erhalten.
