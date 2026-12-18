---
stage: verify
---

# 43: E2E Job 01 „Projekt aufnehmen“ als Journeys

**Früher:** `technik/207`

**What to build:** Die Fälle aus 01-erster-start, 20-projekt-einrichten, 21-ordner-oeffnen unter `tests/e2e/fake/` werden zu Journeys in `tests/e2e/jobs/01-projekt-aufnehmen/`, nach unten verschoben oder gestrichen.

**Type:** task

**Blocked by:** 42

**Status:** ready-for-agent

Strategie: `docs/e2e-teststrategie.md`. Rezept: `docs/howto/e2e-journey.md`. Plan: `.scratch/testing/specs/e2e-journeys.md`. Job-Story und Spalte „heute“: Job-Katalog der Strategie, Job 01. Eigene Dateien: 01-erster-start, 20-projekt-einrichten, 21-ordner-oeffnen.

## Abnahmekriterien

- [x] `tests/e2e/jobs/01-projekt-aufnehmen/job.md` enthält die Job-Story, die Use Cases mit Auslöser und Ergebnis und je Use Case die Titel seiner Journeys.
- [x] Unter `## Comments` steht die Bestandstabelle: jeder Fall der eigenen Dateien → 1 (Journey), 2 (nach unten) oder 3 (streichen) → Ziel. Fälle, die zu einem anderen Job gehören, liegen als Journey in dessen Ordner, wenn es ihn schon gibt; sonst bleiben sie unter `tests/e2e/fake/` stehen, und der Kommentar im Ticket dieses Jobs nennt sie als seine Fälle.
- [x] Jeder Use Case hat eine Journey für den Hauptweg, höchstens drei Abzweige über eine andere Grenze, jede Journey höchstens zwölf Schritte mit je einem `expect`.
- [x] Für jeden Fall der Kategorie 2 gibt es den Unit- oder Komponententest unter dem Pfad aus der Tabelle.
- [x] Für jede Journey ist „Rot sehen“ (Schritt 7 des Rezepts) gemacht; der scheiternde Schritt steht in der Tabelle.
- [x] Die eigenen Fälle unter `tests/e2e/fake/` sind gelöscht, auch solche, die andere Tickets unter `## Comments` an dieses übergeben haben. `minimumPassed.fake` in `tests/e2e/run.mjs` ist eine Untergrenze mit Puffer: die Zahl der im Lauf bestandenen Fälle und Journeys, abgerundet auf 90 %, damit plattformabhängig übersprungene Fälle und ungleiche Shards nicht scheitern.
- [x] Ändert das Ticket `tests/e2e/support/shared.mjs`, `tests/e2e/support/driver.mjs`, `tests/e2e/fixtures/fixtures.mjs` oder `tests/e2e/run.mjs`, steht das unter `## Comments`; solche Tickets werden nacheinander gemergt.
- [x] `MINIMAP_E2E_GREP='Projekt aufnehmen' npm run test:e2e -- --stage=fake` und `npm run check` laufen grün.

## Comments

### Bestandstabelle (14. Dezember 2026)

Kategorien: **1** Schritt einer Journey; **2** gehört nach unten, Test neu; **3** gestrichen, eine Journey oder ein bestehender Test prüft dasselbe (Datei:Zeile selbst nachgesehen). Use Cases und Journeys: `tests/e2e/jobs/01-projekt-aufnehmen/job.md`. Fälle zusammengesetzter `test(…)` stehen als Teilzeilen. Kategorie 2 kam nicht vor: Alles, was keine Grenze überquert, prüfen schon Unit- und Komponententests.

**`01-erster-start.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 01-a „das Fenster misst wie in der CI 1024 × 684 (31)“ | 01:10 | anderer Job | Eigenschaft ohne Auslöser, 54; bleibt in `fake/01-erster-start.e2e.mjs` (Übergabe dort unter `## Comments`) |
| 01-b „zeigt gleich die Startseite, unten rechts eine Warnung; die Fehlerbehebung …“ | 01:20 | | |
| · Startseite ohne Warten, Warnung „Claude Code nicht verfügbar“ | 01:25 | 1 | UC 3 „Die Fehlerbehebung kopiert den Befehl zum Installieren, danach verschwindet die Warnung“, Schritte 1 und 2 |
| · kein Fehler auf der Startseite neben der Warnung | 01:29 | 1 | UC 3, Schritt 3 |
| · Klick öffnet „Claude Code ist nicht bereit“ | 01:31 | 1 | UC 3, Schritt 4 |
| · „in PowerShell“/„im Terminal“, Befehl je System | 01:33 | 3 | Befehl im Dialog: UC 3, Schritt 4; Wortlaut je System `tests/unit/renderer/src/components/dialogs/ClaudeTroubleshootDialog.test.ts:18` |
| · Link „Hilfe zur Installation“ | 01:40 | 3 | `ClaudeTroubleshootDialog.test.ts:33` |
| · „Kopieren“ → „Kopiert“, Befehl in der Zwischenablage | 01:44 | 1 | UC 3, Schritte 5 und 6; Text und Zeit: `ClaudeTroubleshootDialog.test.ts:58` |
| · „Erneut prüfen“: Dialog und Warnung fort | 01:57 | 1 | UC 3, Schritte 7 und 8; Ablauf im Fenster: `tests/unit/renderer/src/App.test.ts:88` |

**`20-projekt-einrichten.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 20-a „startet nach dem Einrichten die Einrichtungs-Session (setup-onboarding/02)“ | 20:31 | | |
| · neuer Ordner öffnet den Dialog „Projekt einrichten“ | 20:36 | 1 | UC 2 „Die Einrichtung legt die Dateien an und startet die Einrichtungs-Session am Ticket „Einrichtung prüfen““, Schritt 1 |
| · Haken „Danach eine Einrichtungs-Session starten“ gesetzt | 20:37 | 1 | UC 2, Schritt 2 |
| · „Einrichten“ wählbar | 20:38 | 3 | UC 2, Schritt 3 (Klick); Beschriftung und Sperre `tests/unit/renderer/src/components/setup/SetupDialog.test.ts:164`, `:311` |
| · Dialog zu, Startterminal | 20:41 | 1 | UC 2, Schritte 3 und 4; Start am Ticket im Fenster: `SetupDialog.test.ts:205` |
| · `.minimap/setup.json` | 20:43 | 1 | UC 2, Schritt 7 |
| · „Vertraust du diesem Ordner?“, `j` | 20:44 | 1 | UC 2, Schritte 4 und 5 |
| · Session am Ticket, Spalte bleibt | 20:52 | 1 | UC 2, Schritt 7 |
| · Ticket `#01` im Kopf der Session | 20:60 | 1 | UC 2, Schritt 6 |

**`21-ordner-oeffnen.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 21-a „öffnet nach der Ordnerwahl die Umgebung und schließt die Startseite“ | 21:30 | 1 | UC 1 „Der gewählte Ordner öffnet sich im eigenen Fenster und ersetzt das bisherige“, Schritte 2 und 3 |
| 21-b „zeigt „Dieser Ordner lässt sich nicht öffnen.“ im Fenster und ohne System-Dialog …“ | 21:39 | 1 | UC 1, Abzweig „Ein fehlender Ordner meldet sich im Fenster, ohne Dialog des Systems, und nichts öffnet sich“; Hauptprozess: `tests/unit/main/environment/open-environment.test.ts:133` |
| 21-c „wechselt den Ordner ohne Rückfrage und schließt das alte Fenster“ | 21:60 | 1 | UC 1 Hauptweg, Schritte 4 und 5; Rückfrage nur bei Shells: `open-environment.test.ts:215`, `:255` |
| 21-d „sagt in einem leeren Ordner den nächsten Schritt, auch im Explorer“ | 21:71 | | |
| · „Noch keine Sessions“ im Raster | 21:82 | 1 | UC 1 Hauptweg, Schritt 4 (Suedlicht ist leer) |
| · Text mit `/bg`, keine Zähler | 21:83 | 3 | `tests/unit/renderer/src/components/frame/EnvironmentView.ssr.test.ts:124`; `EnvironmentView.test.ts:233` |
| · „Ordner ist leer“ im Explorer | 21:89 | 3 | `tests/unit/renderer/src/components/explorer/FileExplorer.test.ts:111` |
| · `assetShot('ordner-leer')` | 21:91 | 3 | entfällt: Bild nur für ein altes Ticket (`MINIMAP_E2E_ASSETS`), kein README-Bild |
| · Karte „aus der Liste entfernen“ | 21:93 | 3 | `tests/unit/renderer/src/components/start/StartPage.test.ts:171`; `open-environment.test.ts:380` |

**Was in `tests/e2e/fake/` stehen bleibt:** `01-erster-start.e2e.mjs` mit nur 01-a (54). `20-` und `21-` sind gelöscht.

**Entscheidungen:**

- „Claude Code nachinstallieren“ ist ein Use Case von Job 01: Ohne Claude Code lässt sich ein Projekt zwar öffnen, aber keine Session starten; der Weg gehört zum Aufnehmen eines Projekts, und die Datei 01 steht im Katalog bei Job 01.
- Die Journey startet die App selbst ohne `claude` neu (`restartApp`): Journeys unter `jobs/` laufen nach `fake/`, und eine gelungene Prüfung gilt bis zum Ende der App. Damit hängt sie nicht mehr daran, der erste Fall des Laufs zu sein. Der Kommentar in `tests/e2e/fixtures/fixtures.mjs:122` ist damit veraltet; `fixtures.mjs` bleibt unverändert (gemeinsame Datei), Hinweis an 54/219.
- „Ordner wechseln“ (Datei → „Ordner öffnen …“) ist kein eigener Use Case, sondern Teil des Hauptwegs von UC 1: gleiches Ergebnis (Umgebung im eigenen Fenster, das bisherige schließt), andere Herkunft.
- `ausgangslage.mjs` nimmt die geöffneten Ordner `Suedlicht` und `Nordwind` danach aus „Zuletzt geöffnet“ und löscht sie; die alten Fälle ließen sie stehen.

Gemeinsame Dateien (`shared.mjs`, `driver.mjs`, `fixtures.mjs`, `run.mjs`): nicht geändert.

### Rot sehen (14. Dezember 2026)

Je Journey eine Wirkung im Produkt kurz zurückgenommen, alle vier in einem Bau (`npm run build:e2e`), `MINIMAP_E2E_GREP='Projekt aufnehmen'`: 0 bestanden, 4 gescheitert, jede an ihrem eigenen Schritt. Danach `src/` zurückgesetzt (`git status` unter `src/` leer) und neu gebaut.

| Journey | Zurückgenommen | Scheiternder Schritt |
| --- | --- | --- |
| UC 1 „Der gewählte Ordner öffnet sich im eigenen Fenster und ersetzt das bisherige“ (5 Schritte) | `registry.closePage(origin…)` in `main/environment/open-environment.ts` nur noch für die Startseite, nicht für eine Umgebung | 5 „Nur das Fenster Suedlicht ist offen, ohne Meldung des Systems“ (offen: Nordlicht, Suedlicht) |
| UC 1 Abzweig „Ein fehlender Ordner meldet sich im Fenster, ohne Dialog des Systems, und nichts öffnet sich“ (6) | `showError(origin, …cannotOpen…)` in `open-environment.ts` | 2 „„Ordner öffnen“, einen Ordner wählen, den es nicht mehr gibt“ |
| UC 2 „Die Einrichtung legt die Dateien an und startet die Einrichtungs-Session am Ticket „Einrichtung prüfen““ (7) | `startSetupSession(…)` in `components/setup/SetupDialog.vue` | 3 „„Einrichten und Session starten““ (der Dialog bleibt offen) |
| UC 3 „Die Fehlerbehebung kopiert den Befehl zum Installieren, danach verschwindet die Warnung“ (8) | `api.clipboard.writeText(…)` in `components/dialogs/ClaudeTroubleshootDialog.vue` | 5 „„Kopieren““ |

### E2E-Läufe (14. Dezember 2026, Windows, über die gemeinsame Sperre)

- `MINIMAP_E2E_GREP='Projekt aufnehmen'`, Stufe `fake`: 3 bestanden, 0 übersprungen, 1 gescheitert, 1,1 min. UC 3 scheitert an Schritt 6 „Der Befehl liegt in der Zwischenablage des Systems“ (gelesen: `""`). Ursache ist der Rechner, nicht die Journey: Der Bildschirm war gesperrt (`LogonUI` lief in der Sitzung 1), und die Zwischenablage von Windows war für alle Prozesse unerreichbar: `Get-Clipboard` scheiterte („Der angeforderte Clipboard-Vorgang war nicht erfolgreich“), eine Probe-Journey las nach `host.clipboard.write('probe')` schon vor dem Neustart `""`. Gegenprobe unter der Sperre: Die Journey des Piloten „Agenten Kontext geben › Dateien und Bild aus der Zwischenablage einfügen“, am 14. Dezember grün, scheiterte ebenso (`[System.Windows.Forms.Clipboard]::SetImage` warf `ExternalException`). Mit Schritt 6 auskommentiert lief UC 3 grün (1 bestanden, 21 s), die Schritte 7 und 8 und das Aufräumen also auch. **Schritt 6 ist darum ungeprüft, und das Kriterium „läuft grün“ ist mit diesen Läufen nicht erfüllt:** nach dem Merge mit entsperrtem Bildschirm oder in der CI nachprüfen. Ebenfalls ungeprüft: dass `Suedlicht` und `Nordwind` danach nicht mehr in „Zuletzt geöffnet“ stehen (das `afterAll` läuft fehlerfrei, eine Journey prüft es nicht).
- `MINIMAP_E2E_GREP='das Fenster misst wie in der CI'` (Rest in `fake/01-erster-start.e2e.mjs`): 1 bestanden, 11 s.
- Journeys neu: 4; alte Fälle entfernt: 6 (01-b, 20-a, 21-a bis 21-d); bleibt: 1 (01-a, an 54). `minimumPassed.fake` in `tests/e2e/run.mjs` unverändert (setzt der Orchestrator nach dem Merge).

- 2026-12-14, Orchestrator: gebaut in Welle 3, Prüfung am Ende. Commits 0da117d4b bis 2f513b20d. Gezielt 3 von 4 grün; UC 3 Schritt 6 (Zwischenablage) scheiterte bei gesperrtem Bildschirm, Nachweis im Gesamtlauf bei entsperrtem Bildschirm offen. Journeys +4, alte Fälle -6.

- 2026-12-14, Orchestrator, Gesamtprüfung: `npm run check` auf da3a35991 grün (885 Testdateien, 9766 Tests bestanden, 36 übersprungen; Build, Budget und fallow ohne Befund). `npm run quality:change -- --base 5c84227d1` ohne neuen Befund.
  - Voller Fake-Lauf (Windows, Bildschirm gesperrt): 123 bestanden, 1 übersprungen, 8 gescheitert, 16,9 min, Untergrenze 117 erfüllt. 7 Fehler sind die Journeys mit Zwischenablage (01 nachinstallieren, 02 beendete-nachlesen, 03 ausgabe-lesen und Strg+V, 04 datei-ansehen, 05 Zwischenablage, 11 ausgabe-der-shell): bei gesperrtem Bildschirm ist die Zwischenablage für alle Prozesse unerreichbar. 1 Fehler `04/dateien-loeschen:76` (Entf erreichte den Explorer nicht), im Lauf von Job 04 allein grün (12 bestanden, nur datei-ansehen an der Zwischenablage gescheitert): wackelig, beobachten.
  - Fehlt: ein voller Lauf bei entsperrtem Bildschirm, am besten `npm run test:e2e:parallel` (Journey 01 nachinstallieren), dazu „Rot sehen“ für die Zwischenablage-Journeys. Deshalb bleiben die Kriterien mit grünem `test:e2e`/GREP-Lauf offen.

- 2026-12-14, Orchestrator, Lauf bei entsperrtem Bildschirm auf 2ea36d91e: `npm run test:e2e:parallel` grün (fake in 4 Teilen: 130 bestanden, 1 übersprungen; real 4, sprache 1, englisch 1 grün; 267 s). Unter Last einmal gescheitert, einzeln grün: `jobs/03-…/session-oeffnen-und-tippen.e2e.mjs:48` „Getipptes kommt in der Session an …“ (wackelt, beobachten). Alle Journeys mit Zwischenablage grün; rot gesehen mit zurückgenommenem `api.clipboard.writeText` (TerminalPane.vue, ShellTerminal.vue) und `readPaste` (TerminalPane.vue): 03 Ausgabe kopieren (:82), 03 Strg+V (:154), 11 Ausgabe der Shell (:118) scheitern am erwarteten Schritt. `npm run check` grün (s. o.).
