---
stage: verify
---

# 50: E2E Job 09 „Agenten koordinieren“ als Journeys

**Früher:** `technik/214`

**What to build:** Die Fälle aus 40 bis 46 (agent-inbox-*) unter `tests/e2e/fake/` werden zu Journeys in `tests/e2e/jobs/09-agenten-koordinieren/`, nach unten verschoben oder gestrichen.

**Type:** task

**Blocked by:** 42

**Status:** ready-for-agent

Strategie: `docs/e2e-teststrategie.md`. Rezept: `docs/howto/e2e-journey.md`. Plan: `.scratch/testing/specs/e2e-journeys.md`. Job-Story und Spalte „heute“: Job-Katalog der Strategie, Job 09. Eigene Dateien: 40 bis 46 (agent-inbox-*).

## Abnahmekriterien

- [x] `tests/e2e/jobs/09-agenten-koordinieren/job.md` enthält die Job-Story, die Use Cases mit Auslöser und Ergebnis und je Use Case die Titel seiner Journeys.
- [x] Unter `## Comments` steht die Bestandstabelle: jeder Fall der eigenen Dateien → 1 (Journey), 2 (nach unten) oder 3 (streichen) → Ziel. Fälle, die zu einem anderen Job gehören, liegen als Journey in dessen Ordner, wenn es ihn schon gibt; sonst bleiben sie unter `tests/e2e/fake/` stehen, und der Kommentar im Ticket dieses Jobs nennt sie als seine Fälle.
- [x] Jeder Use Case hat eine Journey für den Hauptweg, höchstens drei Abzweige über eine andere Grenze, jede Journey höchstens zwölf Schritte mit je einem `expect`.
- [x] Für jeden Fall der Kategorie 2 gibt es den Unit- oder Komponententest unter dem Pfad aus der Tabelle.
- [x] Für jede Journey ist „Rot sehen“ (Schritt 7 des Rezepts) gemacht; der scheiternde Schritt steht in der Tabelle.
- [x] Die eigenen Fälle unter `tests/e2e/fake/` sind gelöscht, auch solche, die andere Tickets unter `## Comments` an dieses übergeben haben. `minimumPassed.fake` in `tests/e2e/run.mjs` ist eine Untergrenze mit Puffer: die Zahl der im Lauf bestandenen Fälle und Journeys, abgerundet auf 90 %, damit plattformabhängig übersprungene Fälle und ungleiche Shards nicht scheitern.
- [x] Ändert das Ticket `tests/e2e/support/shared.mjs`, `tests/e2e/support/driver.mjs`, `tests/e2e/fixtures/fixtures.mjs` oder `tests/e2e/run.mjs`, steht das unter `## Comments`; solche Tickets werden nacheinander gemergt.
- [x] `MINIMAP_E2E_GREP='Agenten koordinieren' npm run test:e2e -- --stage=fake` und `npm run check` laufen grün.

## Comments

### Bestandstabelle (14. Dezember 2026)

Kategorien: **1** Schritt einer Journey; **2** gehört nach unten, der Test ist neu geschrieben (rot gesehen, dann grün); **3** gestrichen, eine Journey oder ein bestehender Test prüft dasselbe (Datei:Zeile selbst nachgesehen). Use Cases und Journeys: `tests/e2e/jobs/09-agenten-koordinieren/job.md`. Kein Fall gehört zu einem anderen Job; keine Übergaben anderer Tickets an dieses.

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 40 „öffnet die Inbox und liest von außen geschriebene Chats ohne Neuladen“ | 40:13 | 1 | UC 1 „Ein Chat von außen steht ohne Neuladen in der Inbox und öffnet sich mit Details“ |
| 41-a „legt zwei Inbox-Agenten an und behält die Profil-ID beim Bearbeiten nach dem Neustart“ | 41-agenten:35 | | |
| · zwei Profile anlegen, ungültiges von außen | 41-agenten:40 | 1 | UC 9 „Die neuen Agenten liegen als Profile in .minimap/agents, und die Umbenennung behält die ID“, Schritte 3 bis 6 |
| · nach Neustart: bei Adressierung, nur lesen | 41-agenten:47 | 3 | Die Profile liest die App nur aus der Datei: UC 9, Schritt 9 prüft die Datei; Anzeige `InboxProfileDialogs.test.ts:77`; Lesen `profile-writer.test.ts:150` |
| · Bearbeiten behält die ID, manuell, ausgewählte Ziele, Freigabe | 41-agenten:53 | 1 | UC 9, Schritte 7 bis 9; ID beim Umbenennen auch `profile-writer.test.ts:221`, `InboxProfileDialogs.test.ts:91` |
| 41-b „legt einen Chat an, sendet, archiviert und löscht ihn nach Bestätigung“ | 41-schreiben:18 | | |
| · neuer Chat, Teilnehmer, Senden, Strg+Enter | 41-schreiben:30 | 1 | UC 2 „Frage und Nachfrage liegen als Nachrichten im neuen Chat-Ordner“ |
| · Referenzauswahl verschiebt den Auslöser nicht, bleibt im Fenster | 41-schreiben:33 | 3 | `tests/unit/renderer/src/components/agent-inbox/InboxReferencePicker.test.ts:5` |
| · Frage nach `.gitignore` beim ersten Chat | 41-schreiben:52 | 3 | `thread-writer.test.ts:207`; die Journeys tragen den Ordner vorher ein (job.md, Ausgangslage) |
| · Archivieren, Archiv-Filter, endgültig löschen | 41-schreiben:64 | 1 | UC 3 „Der archivierte Chat steht im Archiv und ist nach dem Löschen auch auf der Platte weg“ |
| 42-a „beantwortet eine Frage, gibt eine weiter und erledigt eine mit Grund“ | 42-fragen:69 | | |
| · Entscheiden, Weitergeben, Erledigen mit Grund | 42-fragen:75 | 1 | UC 4 „Entscheidung, Weitergabe und Erledigung liegen als Nachrichten im Chat“ |
| · Meinung einholen lässt die Frage offen | 42-fragen:80 | 3 | `question-actions.test.ts:159`; `InboxActions.test.ts:50` |
| 42-b „sendet einen Turn, wiederholt einen Fehler und stoppt die gewählte Zustellung“ | 42-zustellung:54 | | |
| · Rolle freigeben, INBOX_REPLY erledigt, Antwort | 42-zustellung:77 | 1 | UC 6 „Die Antwort des Agenten steht im Chat und als Nachricht im Chat-Ordner“ |
| · gescheiterte V2-Zustellung ohne „Erneut ausführen“ | 42-zustellung:82 | 3 | `InboxDelivery.test.ts:88` (`failed`, koordiniert: keine Aktion); `dispatch.test.ts:233` |
| · V1: „Erneut ausführen“, gleiche Session, Versuch 2 | 42-zustellung:90 | 2 neu | `tests/unit/main/agent-inbox/delivery-control.test.ts:32`; Knopf `InboxDelivery.test.ts:133` |
| · laufende Zustellung stoppen | 42-zustellung:91 | 1 | UC 6, Abzweig „Eine laufende Zustellung lässt sich stoppen, und es kommt keine Antwort“ |
| 43 „blendet eine Inbox-Session in Sessions aus und zeigt ihren Verlauf nur lesend“ | 43:75 | | |
| · nicht unter Sessions, Verlauf nur lesend | 43:123 | 1 | UC 6, Abzweig „Der Verlauf des Agenten steht nur lesend in der Zustellung, nicht unter den Sessions“ |
| · Liste und Übersichten unverändert | 43:108 | 3 | `tests/unit/main/sessions/read-model.test.ts:180`, `session-list.test.ts:64` |
| · Fortsetzen und Anhängen verweigert | 43:111 | 2 neu | `tests/unit/main/ipc/routes/inbox-sessions.test.ts:25`, `:43` |
| · Verlauf einer fremden Session: `missing` | 43:120 | 3 | `delivery.test.ts:85` (`ownsSession` nur für Inbox-Sessions des eigenen Ordners), `ownsTranscript` in `ipc/routes/inbox.ts` |
| 44-a „hält einen bekannten Autopilot-Lauf an und setzt ihn aus der Inbox mit der Antwort fort“ | 44-autopilot:31 | 1 | UC 8 „Die Antwort aus der Inbox setzt den angehaltenen Autopilot-Lauf mit genau diesem Text fort“ |
| 44-b „stellt eine direkte Datei-Übergabe und genau eine strukturierte Weitergabe an denselben Zielagenten zu“ | 44-uebergabe:127 | 1 | UC 7 „Die Übergabe erreicht den Zielagenten, und seine Antwort hängt an der Kette des Auftrags“ |
| 44-c „stellt eine ausdrücklich markierte Runde im adressierten Chat drei Agenten genau einmal zu“ | 44-uebergabe:188 | 3 | gleiche Grenzen wie UC 7; `delivery.test.ts:177` (Runde an drei, je einmal, Antworten starten nichts); `thread-writer.test.ts:45` |
| 45-a „nimmt nach einem Absturz nur bekannte wartende Zustellungen wieder auf“ | 45:49 | 3 | kein Auslöser durch den Nutzer (Absturz); `delivery-crash.test.ts:79` (echter Prozess-Kill an jeder Grenze), `delivery.test.ts:375` (laufend → unklar, kein Neustart), `delivery.test.ts:217` (angehaltener Chat über den Neustart) |
| 45-b „behandelt mit dem Branch geladene Nachrichten als Historie“ | 45:90 | 3 | `read-model.test.ts:184` (echtes Dateisystem: `index.lock`, Checkout, Branchwechsel → Historie); `coordinator.test.ts:314` (getrackte Nachricht aus dem Checkout wird nicht zugestellt) |
| 45-c „hält die Kausalkette auch in einem neuen Chat an der Grenze an“ | 45:172 | 3 | `delivery.test.ts:270`; Anzeige „angehalten“ `InboxDelivery.test.ts:157` |
| 45-d „verweigert fremde Pfade und trennt Zustellungen zwischen Umgebungsfenstern“ | 45:207 | | |
| · Chat-Ordner als Verknüpfung nach außen | 45:221 | 2 neu | `tests/unit/main/agent-inbox/read-model.test.ts:259` |
| · gefälschter Absender, Sprung und fremder Pfad in Referenzen | 45:223 | 3 | `markdown.test.ts:53` (Systemabsender), `:96` (unsichere Referenzen); `read-model.test.ts:228` |
| · zweites Fenster sieht nur seinen Ordner, kann fremde Zustellung nicht abbrechen | 45:247 | 2 neu | `tests/unit/main/agent-inbox/delivery-control.test.ts:65` |
| 45-e „erreicht Inbox, Frage, Dialog und Composer mit der Tastatur“ | 45:265 | 1 | UC 4, Abzweig „Frage, Dialog und Entwurf sind ohne Maus erreichbar, und der Fokus kehrt zurück“ |
| 46 „vertagt einen Suchtreffer und stellt genau diese Frage bei Fälligkeit einmal zurück“ | 46:13 | | |
| · Suche, Vertagen, Filter „Vertagt“, fällig unter „Braucht dich“ | 46:25 | 1 | UC 5 „Die vertagte Frage wartet unter „Vertagt“ und braucht mich wieder, sobald sie fällig ist“ |
| · keine Zustellung für die vertagte Frage | 46:47 | 3 | `delivery-policy.test.ts:6` (nur Agenten unter den Empfängern bekommen eine Zustellung); einmal fällig: `deferrals-search.test.ts:35`, `InboxView.test.ts:272` |

**Neustart (41-a):** Die Journey hat keinen Neustart mehr. Profile liest die App nur aus `.minimap/agents/`; Schritt 9 prüft die Datei, und das Lesen beim Öffnen prüfen alle Journeys des Jobs (das Fenster wird vor jeder neu geladen). Das spart einen Neustart im Budget der Stufe.

**Absturz (45-a):** Kategorie 3 statt Übergabe an 54: Der Absturz ist kein Auslöser durch den Nutzer, und `delivery-crash.test.ts` beendet einen echten Prozess an jeder Grenze des Journals.

### Rot gesehen (14. Dezember 2026)

Zwei Läufe mit zurückgenommenen Produktzeilen (`npm run build:e2e`, danach `git checkout -- src`, `git status` unter `src/` sauber, neu gebaut). Lauf A nahm elf Zeilen auf einmal zurück, Lauf B (nur „Einen Agenten antworten lassen“) zwei, weil die Zeile von UC 6 im Lauf A ein anderer Weg war (Chats von außen antworten über `write-answer.ts`, Chats aus der Inbox über `dispatch.ts`) und der Schritt 3 von „Verlauf“ zu früh grün war (siehe unten).

| Journey | Zurückgenommen | Scheiternder Schritt |
| --- | --- | --- |
| UC 1 Ein Chat von außen steht ohne Neuladen in der Inbox … | `InboxConversation.vue`: Klick auf „Details“ meldet nichts | 4 „Details“ |
| UC 2 Frage und Nachfrage liegen als Nachrichten … | `InboxComposer.vue`: `shortcutSend` kehrt sofort zurück | 5 Strg+Enter |
| UC 3 Der archivierte Chat steht im Archiv … | `thread-writer.ts`: Löschen meldet ok, ohne den Ordner zu entfernen | 7 Der Chat-Ordner ist weg |
| UC 4 Entscheidung, Weitergabe und Erledigung … | `question-actions.ts`: Erledigen schreibt „Erledigt“ statt des Grundes | 8 Nachrichten im Chat-Ordner |
| UC 4 Abzweig Frage, Dialog und Entwurf ohne Maus … | `InboxQuestionActionDialog.vue`: ohne `return-focus` | 6 Esc |
| UC 5 Die vertagte Frage wartet unter „Vertagt“ … | `deferrals.ts`: keine Frist mehr geplant | 6 Die Frist läuft ab |
| UC 6 Die Antwort des Agenten steht im Chat … (Lauf B) | `dispatch.ts`: veröffentlichte Antwort mit anderem Text | 5 Antwort im Chat |
| UC 6 Abzweig Eine laufende Zustellung lässt sich stoppen … | `delivery-controls.ts`: Stopp bricht den Turn nicht ab | 4 „Stoppen“ |
| UC 6 Abzweig Der Verlauf … nicht unter den Sessions (Lauf B) | `sessions.ts`: keine Inbox-Sessions bekannt | 3 Reiter „Work“ |
| UC 7 Die Übergabe erreicht den Zielagenten … | `write-answer.ts`: Antwort mit anderem Text | 4 Übergabe öffnen |
| UC 8 Die Antwort aus der Inbox setzt den Autopilot-Lauf fort … | `autopilot-questions.ts`: Fortsetzen meldet „nicht fortgesetzt“ | 4 „Antworten“ |
| UC 9 Die neuen Agenten liegen als Profile … | `profile-writer.ts`: Adresse immer aus dem Namen | 8 Speichern und freigeben |

**Verlauf, Schritt 3:** In Lauf A blieb die Journey grün, obwohl die Inbox-Session nicht mehr ausgeblendet war: `toHaveCount(0)` galt schon, bevor die Liste die Session gelesen hatte. Der Schritt legt jetzt daneben eine gewöhnliche Session an und wartet auf ihre Zeile; in Lauf B scheiterte er dann.

### E2E-Läufe (Stufe fake, `MINIMAP_E2E_GREP`, über die Sperre)

| Lauf | Auswahl | bestanden | übersprungen | gescheitert | Dauer |
| --- | --- | --- | --- | --- | --- |
| 1 bis 4 | Agenten koordinieren (Namen und Zustände der Inbox nachgezogen) | 5, 7, 8, 11 | 0 | 7, 5, 4, 1 | 3,8 / 3,5 / 3,4 / 1,8 min |
| Rot A | Agenten koordinieren, elf Zeilen zurück | 2 | 0 | 10 | 4,8 min |
| Rot B | Einen Agenten antworten lassen, zwei Zeilen zurück | 1 | 0 | 2 | 1,1 min |
| Grün | Agenten koordinieren | 12 | 0 | 0 | 1,6 min |

Journeys neu: 12. Alte Fälle entfernt: 15 (10 Dateien `tests/e2e/fake/40` bis `46-agent-inbox-*`). `tests/e2e/run.mjs` (Mindestzahl), `shared.mjs`, `driver.mjs`, `fixtures.mjs`, `support/inbox-fixture.mjs` und `support/inbox-role.mjs` unverändert; `tests/e2e/timings.json` nennt die alten Dateien noch (gemeinsame Datei, nicht angefasst).

- 2026-12-14, Orchestrator: gebaut in Welle 3, Prüfung am Ende. Commits 7c154ed71 und d88263605. Gezielt 12/12 grün, je Journey rot gesehen. Journeys +12, alte Fälle -15 (fake/40 bis 46 gelöscht). tests/e2e/timings.json nennt die gelöschten Dateien noch (55).

- 2026-12-14, Orchestrator, Gesamtprüfung: `npm run check` auf da3a35991 grün (885 Testdateien, 9766 Tests bestanden, 36 übersprungen; Build, Budget und fallow ohne Befund). `npm run quality:change -- --base 5c84227d1` ohne neuen Befund.
  - Voller Fake-Lauf (Windows, Bildschirm gesperrt): 123 bestanden, 1 übersprungen, 8 gescheitert, 16,9 min, Untergrenze 117 erfüllt. 7 Fehler sind die Journeys mit Zwischenablage (01 nachinstallieren, 02 beendete-nachlesen, 03 ausgabe-lesen und Strg+V, 04 datei-ansehen, 05 Zwischenablage, 11 ausgabe-der-shell): bei gesperrtem Bildschirm ist die Zwischenablage für alle Prozesse unerreichbar. 1 Fehler `04/dateien-loeschen:76` (Entf erreichte den Explorer nicht), im Lauf von Job 04 allein grün (12 bestanden, nur datei-ansehen an der Zwischenablage gescheitert): wackelig, beobachten.
  - Fehlt: ein voller Lauf bei entsperrtem Bildschirm, am besten `npm run test:e2e:parallel`; deshalb bleiben die Kriterien mit grünem `test:e2e`/GREP-Lauf offen.

- 2026-12-14, Orchestrator, Lauf bei entsperrtem Bildschirm auf 2ea36d91e: `npm run test:e2e:parallel` grün (fake in 4 Teilen: 130 bestanden, 1 übersprungen; real 4, sprache 1, englisch 1 grün; 267 s). Unter Last einmal gescheitert, einzeln grün: `jobs/03-…/session-oeffnen-und-tippen.e2e.mjs:48` „Getipptes kommt in der Session an …“ (wackelt, beobachten). Alle Journeys mit Zwischenablage grün; rot gesehen mit zurückgenommenem `api.clipboard.writeText` (TerminalPane.vue, ShellTerminal.vue) und `readPaste` (TerminalPane.vue): 03 Ausgabe kopieren (:82), 03 Strg+V (:154), 11 Ausgabe der Shell (:118) scheitern am erwarteten Schritt. `npm run check` grün (s. o.).
