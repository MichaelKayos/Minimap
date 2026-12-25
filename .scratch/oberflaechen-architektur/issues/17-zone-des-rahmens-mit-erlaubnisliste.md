---
stage: verify
---

# 17: Die Zone des Rahmens mit Erlaubnisliste

**What to build:** fallow prüft die Grenze des Rahmens nach der „Einteilung“; die heutigen Importe in Bereiche stehen auf einer Erlaubnisliste, die nur schrumpfen darf.

**Type:** task

**Blocked by:** 16

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 0 · Entscheidungen 1, 4, 9, 27

**Anforderungen:** A1

**Geteilte Dateien:** `.fallowrc.jsonc` (5 Lint-Tests lesen sie).

## Abnahmekriterien

- [x] Die Zone des Rahmens in `.fallowrc.frame.jsonc` deckt `components/frame`, `ui`, `start`, `setup`, `search`, `extensions`, `frame/*.ts`, `App.vue`, die 10 app-weiten Dialoge und `sessions/BackgroundStatus.vue`; heute deckt sie nur `components/frame/**/*.vue`.
  - Prüfung: standard · Zone gegen die Tabelle „Einteilung“ abgeglichen · manual
  - Beleg: commit · .fallowrc.frame.jsonc, eigener dritter Lauf von fallow statt .fallowrc.jsonc (Grund im Kommentar) · f7e1724df
- [x] Ein neuer Import aus der Zone in eine Komponente, ein reines Modul, einen Store oder ein Composable eines Bereichs lässt `npm run quality:change` scheitern.
  - Prüfung: standard · Probe-Import in einem Wegwerf-Commit ist rot · manual
  - Beleg: befehl · Probe mit vier Importen: quality:change und quality:static Exit 1 (Kommentar); 356 Importe, 356 auf den Listen im CI-Lauf 51783498278 „Entwurf grün“ · f7e1724df
- [x] Die Erlaubnisliste liegt je Zielbereich in einer eigenen Datei, ein Eintrag je Zeile: Umzüge verschiedener Bereiche laufen nebeneinander und ändern so nie dieselbe Datei, außer bei Fachdateien, die auch in Listen anderer Bereiche stehen (Entscheidung 81).
  - Prüfung: standard · Ein Bereich, eine Datei; der Test liest alle Dateien des Ordners · test
  - Beleg: test · rahmen-liste.test.ts, 112 Tests im CI-Lauf 51795536321 „Entwurf grün“ · 68afc9ecd
- [x] Die heutigen Importe (Nachzählung: 205 in 72 Dateien, dazu die 16 Fachdateien im Rahmen) stehen als Erlaubnisliste im Repo. Ein Test scheitert, wenn ein Eintrag dazukommt oder ein Eintrag bleibt, dessen Import es nicht mehr gibt.
  - Prüfung: standard · Unit-Test, rot bei neuem und bei verwaistem Eintrag · test
  - Beleg: test · rahmen-liste.test.ts im CI-Lauf 51795536321 „Entwurf grün“, rot bei neuem und bei verwaistem Eintrag. Grenze: Wer Zahl und Zeile zusammen erhöht, fällt nur im Diff auf · 68afc9ecd
- [x] Der Ausgangswert steht im Plan unter „Ziel“ mit dem Datum der Messung.
  - Prüfung: standard · Zeilen der Ziel-Tabelle nachgeführt · manual
  - Beleg: commit · Plan, Abschnitt „Ziel“ · f7e1724df

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, gebaut auf `943adc28c` (Ticket 16 mit Nachtrag).
  - **Zone:** `.fallowrc.frame.jsonc`, ein dritter Lauf von `fallow architecture --boundaries` in `scripts/quality/quality.mjs`, Teil von `quality:static`, `quality:change` und `quality`. Sie steht nicht in `.fallowrc.jsonc` selbst: Dort hat jede Datei genau eine Zone, die ihrer Schicht. Eine Zone für den ganzen Rahmen nähme `frame/*.ts` das Verbot von Stores und gäbe `ui/` den Zugriff auf die Renderer-Teile. `.fallowrc.jsonc` ist unverändert, `richtungen.test.ts`, `zone-der-erweiterungen.test.ts` und `ordner-des-hauptprozesses.test.ts` sind grün.
  - **Eine Quelle:** Die Konfiguration nennt nur die Ordner. `scripts/lib/app-frame.mjs` ergänzt die Dateien aus `classes.json` und den Ausgangslisten, schreibt das Ergebnis nach `.fallow/app-frame.json` (ignoriert Git) und vergleicht den Bericht mit den Listen. `tests/lint/rahmen-liste.ts` nimmt dieselben Zonen statt eigener Muster, rechnet aber mit dem eigenen Importgraph; beide Wege finden dieselben Importe. Die Baseline-Datei von fallow (`--baseline`) passte nicht: Sie wäre eine zweite Liste.
  - **Form der Listen:** wie in Ticket 16, eine Datei je Zielbereich, `<von> → <nach>` je Zeile; neu sind `project-map.txt` und `studio.txt`. Eine Zeile ohne Pfeil nennt eine der 16 Fachdateien im Ordner des Rahmens. Eine Fachdatei zählt auf beiden Seiten: ihre Importe in Bereiche und die Importe des Rahmens in sie. So wächst die Liste beim Umzug nicht: Zeile und Importe der Fachdatei fallen weg, Importe des Rahmens in sie bekommen den neuen Pfad. Importe zwischen zwei Fachdateien stehen nicht darin.
  - **Zählung:** 365 Importe in 122 Dateien, dazu 16 Fachdateien, zusammen 381 Zeilen.

    | Ziel | Ordner und Dialoge | Stores und Composables der Klasse Rahmen | Summe |
    | --- | --- | --- | --- |
    | Komponenten | 50 | 0 | 50 |
    | reine Module | 39 | 19 | 58 |
    | Stores | 52 | 98 | 150 |
    | Composables | 7 | 5 | 12 |
    | Fachmodule aus `src/shared` | 65 | 20 | 85 |
    | Fachdateien im Ordner des Rahmens | 8 | 2 | 10 |
    | Summe | 221 in 78 Dateien | 144 in 44 Dateien | 365 in 122 Dateien |

  - **Differenz zur Nachzählung (205 in 72 Dateien, `e292a0bd1`):** Komponenten 50, reine Module 39 und Fachmodule 65 sind gleich. Stores 52 statt 46: Von den 9 Importen ohne Klasse sind 6 Bereich, 3 Rahmen (`extension-trust`, zweimal `setup`). Composables 7 statt 5: dazu `use-terminal-slots` und `use-investigation`. Macht 213, mit den 8 Importen in die Fachdateien 221. Die 144 kommen aus Stores und Composables der Klasse Rahmen, die die Nachzählung nicht als Quelle zählte (Nachtrag zu Ticket 16). `main` hat an den 221 nichts geändert: Dieselbe Rechnung auf `e292a0bd1` ergibt 221 und 364 statt 365. Verschieden sind nur drei Zeilen: `use-environment-followers` → `provider-settings` ist neu, und zwei Importe aus `stores/view.ts` liegen seit seiner Teilung in `view-open.ts` und `view-panes.ts`.
  - **Rot bei neuem und verwaistem Eintrag:** `rahmen-liste.test.ts` zeigt beides an einer Probe und an den echten Listen; die Meldung nennt Datei und Zeile zum Streichen. Zusätzlich darf die Summe der Zeilen 381 nicht übersteigen. Grenze davon: Sind Zeilen gestrichen, ließe diese Zahl neue bis 381 zu; wer eine Zeile ergänzt, zeigt sie nur im Diff. Ob eine neue Datei im Ordner des Rahmens dem Inhalt nach Fach ist, erkennt keine Prüfung; ihre Importe in Bereiche schon.
  - **Probe** (Wegwerf-Commit, verworfen): in `components/frame/SidebarHeading.vue` je ein Import einer Komponente (`costs/CostsPage.vue`), eines reinen Moduls (`sessions/split-view`), eines Stores (`terminals`) und eines Composables (`use-open-file`).
    - Vorher: `npm run quality:static` Exit 0, `npm run quality:change` Exit 0, beide mit „Importe des App-Rahmens in Bereiche: 365, auf den Ausgangslisten: 365.“
    - Mit Probe: beide Exit 1 mit „Neuer Import des App-Rahmens in einen Bereich (4)“, allen vier Zeilen und „369, auf den Ausgangslisten: 365“.
  - **Zugeordnet nach dem Inhalt des Ziels:** `shared/git/` zu `git-bar.txt` wie in der Nachzählung, `studio/` und `contract/ideation` zu `studio.txt`. In `ohne-bereich.txt` stehen `EnvironmentDialogs.vue` (Sammelwirt), `shared/sandbox/`, `agent-provider`, `provider-settings`, `claude-check`, `cli-calls/` (offen seit Ticket 16) und `ribbon-menu-commands`.
  - **Offen 1:** `src/shared/ribbon-menu-commands.ts` (Kontextmenü des Ribbons) importiert nur `use-ribbon-menu`, das die Nachzählung nicht als Quelle zählte; darum hat es dort keine Einordnung. Vorschlag: neutral wie `pane-menu-commands.ts`.
  - **Offen 2:** Die reinen Module in `renderer/src/search`, `setup`, `start` und `extensions` gelten als Ziel neutral, werden aber nicht als Quelle geprüft; Plan und Ticket nennen von den reinen Modulen nur `frame/*.ts`. Sie halten etwa 30 Importe in Bereiche (Nachzählung, „Nachtrag“). Ein Import über sie bliebe unbemerkt. Vorschlag: als Quelle aufnehmen, ein Muster je Ordner und eine Zeile je Import.
  - Geprüft: `rahmen-liste.test.ts` (53 Tests) und die drei Tests der Zonen grün, `tsc` für `tsconfig.node.json` und `tsconfig.scripts.json` ohne Fehler, ESLint, oxlint und oxfmt auf die geänderten Dateien. In bestehenden Tests ist keine `expect(`-Zeile geändert.
- 2026-12-25, „Offen 2“ entschieden (Entscheidung 79): `renderer/src/search`, `setup`, `start` und `extensions` stehen in der Zone `frame`. 25 Importe kommen als erster Bestand auf die Ausgangslisten (`extensions` hat keinen), dazu vier aus Ticket 16. Stand: 357 Importe, 13 Fachdateien, 370 Zeilen; vor der Entscheidung waren es 339, 13 und 352.
  - Geprüft: `rahmen-liste.test.ts`, `richtungen.test.ts` und `zone-der-erweiterungen.test.ts` (137 Tests) grün, `npm run quality:static` Exit 0 mit „357, auf den Ausgangslisten: 357“.
- 2026-12-25, Befunde aus dem Review behoben (V1, B1, B2): `rahmen-liste.test.ts` verlangt statt der Obergrenze 381 die genaue Zahl der Zeilen (`LINES`, heute 369), ein neuer Import samt Zeile ist rot. Beide Regeltests der Listen laufen in `check:push` und im Entwurf der CI. Ein unlesbarer Bericht von fallow endet mit Meldung und Exit 2. Grenze: Wer eine Zeile gegen eine andere tauscht, fällt nur im Diff auf.
- 2026-12-25, `main` mit #333 und #378 gemergt: eine Zeile mehr nach Entscheidung 80 (`plugin-slots.ts` → `autopilot-template.ts`), `LINES` 370, 357 Importe. `SidebarWorkflowList.vue` fragt den Halt eines Laufs jetzt beim Store `workflow-runs` (`isHalted`), den es schon importierte.
- 2026-12-25, Kriterien belegt auf `f7e1724df` (Prüfstand, Pull Request #3 im Fork, CI-Lauf 51783498278 „Entwurf grün“) und in die Prüfspalte gestellt. Nicht geprüft: macOS, Windows, Abdeckung und CRAP in der CI; `Entwurf grün` gibt keinen Merge frei. Abweichung: Die Zone steht in `.fallowrc.frame.jsonc`, nicht in `.fallowrc.jsonc`.
- 2026-12-25, nach dem Review der Haken (`ticket-urteile-rahmen-m1.md`): Kriterien 3 und 4 wieder offen, zurück aus der Prüfspalte. `LINES` zählt über alle Listen, also ändern Umzüge verschiedener Bereiche doch dieselbe Datei (TICKET-3), und ein Tausch zwischen zwei Listen bleibt grün (TICKET-4). Offen für Luis: Kriterium 1 nennt `.fallowrc.jsonc`, gebaut ist `.fallowrc.frame.jsonc`.
- 2026-12-25, TICKET-3 und TICKET-4 behoben: Jede Liste nennt in ihrer ersten Zeile, wie viele Einträge folgen (`Zeilen: <n>`); die Summe `LINES` im Test entfällt. Geprüft wird das an einer Stelle für beide Ordner (`scripts/lib/app-frame.mjs`), also in `rahmen-liste.test.ts` und in `quality:static` und `quality:change`. Rot sind eine fehlende oder unlesbare Zahl, mehr oder weniger Zeilen als die Zahl und eine leere Liste.
  - **Proben von Hand, verworfen:** Der Tausch aus TICKET-4 (`MainPages.vue` importiert `SessionTile.vue` statt `CostsPage.vue`, Zeile in `costs.txt` gestrichen und gezählt, in `sessions.txt` neu) ist rot im Test und in `quality:static`. Zwei Wegwerf-Branches, die in verschiedenen Listen beider Ordner verschieden viele Zeilen streichen, mergen ohne Konflikt; danach sind beide Regeltests grün.
  - **Grenze:** Ein Tausch innerhalb derselben Liste fällt nur im Diff auf, ebenso, wer Zahl und Zeile zusammen erhöht oder eine neue Liste anlegt. „Nur kleiner“ gegen die Merge-Basis mit `origin/main` ist nicht gebaut: Auf `main` gibt es die Listen noch nicht, der Vergleich hätte bis zum Merge nichts zu prüfen, und `quality:static` und die Unit-Tests laufen in der CI eines bereiten Pull Requests auf einem flachen Klon ohne Merge-Basis.
  - **Offen aus TICKET-3:** Sechs der 13 Fachdateien stehen nach dem Review auch in Listen anderer Bereiche. Zieht eine davon um, ändert ihr Umzug auch diese Listen; das löst die Zahl je Liste nicht. Zu entscheiden: Kriterium 3 anpassen oder die Zeilen nach der Datei zuordnen.
- 2026-12-25, QUALITAET-1, REL-58 und REL-62 behoben:
  - **QUALITAET-1:** Das Urteil über den Lauf von fallow steht als `judgeFrameRun` in `scripts/lib/app-frame.mjs`, geprüft in `tests/unit/scripts/app-frame.test.ts` (sauber, neuer und gelöster Import, unlesbarer Bericht, gescheitertes fallow, je mit Exit-Status). `frameBoundary` ruft nur noch auf. Gemessen mit der Coverage der vier beteiligten Testdateien und `fallow health`: vorher CRAP 30 (Komplexität 5, 0 %), nachher kein Befund in `quality.mjs` und `app-frame.mjs`. Der volle Lauf mit `npm test` ist damit nicht ersetzt.
  - **REL-62:** `neutralIntoArea` prüft statt nur `common` jede neutrale Datei unter `src/renderer/src`; benannte Ausnahmen sind `main.ts` und `plugins/index.ts`. Der Bestand ist leer. Der Umweg aus dem Befund (`util/umweg.ts`) ist jetzt in `rahmen-liste.test.ts` rot. Grenze: Neutrale Dateien unter `src/shared` prüft es nicht als Quelle, und `quality:static` meldet den Umweg weiter nicht.
  - **REL-58:** Die Proben rechnen mit eigenen Importen statt mit denen des Repos. Das Beispiel (`App.vue` importiert `CostsPage.vue`) macht 2 statt 11 Tests rot, beide zuständig.
- 2026-12-25, Wortlaut nach Entscheidung 81 angepasst: Kriterium 1 nennt `.fallowrc.frame.jsonc`, Kriterium 3 die Fachdateien in mehreren Listen. Nachgezählt sind es sieben, nicht sechs: `EnvironmentTerminals.vue`, `ProviderQuota.vue`, `ProviderQuotaDetails.vue`, `RightSidebarComposer.vue`, `SidebarReviewList.vue`, `StartingSessionPane.vue`, `studio-sidebar-follow.ts`. Dass ein Tausch innerhalb derselben Liste nur im Diff auffällt, ist angenommen. Damit sind die offenen Fragen zu Kriterium 1, 3 und 4 beantwortet; die Haken folgen dem Urteil des Reviews.
- 2026-12-25, Rest von TICKET-4 und TICKET-6, 7 behoben: `scripts/lib/app-frame.mjs` hält je Ordner fest, welche Listen es geben darf. Eine Datei mit anderem Namen ist rot und deckt keinen Import, in `rahmen-liste.test.ts`, `quality:static` und `quality:change`; ein Name ohne Datei ist erlaubt, ein Umzug ändert die Namen also nicht. Eine zweite Zeile `Zeilen: <n>`, ein Kommentar oder Leerraum vor einem Eintrag ist ein eigener Fehler, ein doppelter Eintrag jetzt auch in `quality:static`. Ein fehlender Ordner zählt als leer.
  - **Probe von Hand, verworfen:** `MainPages.vue` importiert `CanvasColorSwatches.vue`, dazu `imports/canvas.txt` mit `Zeilen: 1` und dem Eintrag: `quality:static` Exit 1 und der Regeltest rot; mit dem Stand davor `quality:static` Exit 0 („357, auf den Ausgangslisten: 357“). Dauerhafte Proben stehen für beide Ordner in `rahmen-liste.test.ts`.
  - **Grenze:** Wer eine geleerte Liste unter ihrem erlaubten Namen neu anlegt, Zahl und Zeile zusammen erhöht oder innerhalb einer Liste tauscht, fällt nur im Diff auf, ebenso ein neuer Name in `app-frame.mjs`.
- 2026-12-25, Kriterien belegt auf `68afc9ecd` (Prüfstand, Pull Request #3 im Fork, CI-Lauf 51795536321 „Entwurf grün“), vom Review bestätigt, und in die Prüfspalte gestellt. Nicht geprüft: macOS, Windows, Abdeckung und CRAP in der CI; der Lauf fährt nur das Betroffene unter Linux. `Entwurf grün` gibt keinen Merge frei.
- 2026-12-25, der Merge mit #333 und der Stand mit der Zahl je Liste sind zusammengeführt: `imports/workflows.txt` nennt 11 Zeilen, eine mehr als davor, allein wegen Entscheidung 80.
- 2026-12-25, `main` mit #351 (`50b7e5796`) gemergt, die Ausgangslisten bleiben unverändert. Drei neue Importe des Rahmens in den Agentenzugriff sind gelöst, ohne neue Zeile und ohne neue Art von Beitrag, über Dateien, die der Rahmen schon importiert:
  - `OperationStack.vue` → `AccessSuggestion.vue`: `AccessRequests.vue` zeigt den Vorschlag selbst, an derselben Stelle über der Karte.
  - `OperationStack.vue` → `stores/agent-steering`: Der Vorschlag liegt in `stores/agent-access`, der Stapel fragt dort nur `waiting`.
  - `use-environment-followers` → `stores/agent-steering`: `AccessStatus.vue` in der Statusleiste lässt den Store folgen, sie steht so lange wie die Umgebung. Er beginnt damit im selben Zug etwas früher als bisher; dazwischen meldet kein anderer Zuhörer Zeigergesten am Fenster an.
- 2026-12-25, `main` mit #79 (`9f02c1e28`) gemergt, die Ausgangslisten bleiben unverändert: 357 Importe, 357 Zeilen. Der einzige gemeldete Import war `SidePanel.vue` → `composables/use-plugin-lists.ts`; die Datei gehört zum Rahmen und steht jetzt in `classes.json` (Ticket 16). Die neue Seite „Whiteboards“ kommt als Teil der Kern-Erweiterung `canvas`, wie Entscheidung 82 es verlangt; `simplePages`, `PageKind`, `Content` und `PluginPaneKind` sind unverändert.
- 2026-12-25, geänderte Erwartungen (REL-78): Gegenüber `main` sind in `tests/unit/scripts/check-push.test.ts` zwei erwartete Texte geändert (Zeilen 19 und 28). Sie nennen den Namen des Schritts „Regeltests (…)“ in `check:push`, der jetzt auch „App-Rahmen“ enthält, weil dort zwei Regeltests dazukamen; keine Prüfung fiel weg. Die Zeilen mit `expect(` selbst sind unverändert. A21 und Entscheidung 55 erlauben aber nur geänderte Importpfade und Mocks der Listen. Luis hat sie als einmalige Ausnahme angenommen (Entscheidung 92): Die App verhält sich wie vorher (A6), geändert ist nur der Name eines Prüfschritts.
- 2026-12-25, Entscheidung 126: Der Merge von `main` mit #284 bringt eine Zeile mehr, `composables/use-page-exists.ts` → `stores/releases.ts`. Wer mergt, trägt sie ein; Ticket 27 streicht sie.
- 2026-12-25, die einmalige Zeile aus Entscheidung 126 war nicht nötig: Beim Merge von #284 ist der Import gelöst, der Bereich meldet über `view.answerReleases`, ob es ein Release noch gibt. Gemessen nach #284 und #336: 357 Importe, 357 Zeilen.
- 2026-12-25, Entscheidung 129: Der gelöste Import gilt, die Ausnahme aus Entscheidung 126 wird nicht eingetragen.
