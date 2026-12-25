---
stage: verify
---
# 04: Releases sehen: Bahnen, „Abgeschlossen“, Seite und „Neues Release …“

**What to build:** Die Ansicht „Releases“ im Feature Backlog nach dem abgenommenen Clickdummy, lesend: offene Releases als Bahnen mit Umfang und Fortschritt, veröffentlichte und abgesagte unter „Abgeschlossen“, die Seite eines Releases, und „Neues Release …“ nach dem Diff.

Plan: [Releases](../spec.md) · Entscheidungen D4, D6, D8, D11, D12, D13, D14, D24; Festlegungen 1, 2, 5, 6, 7. Clickdummy: [README](../prototype/releases-ansicht/README.md); die Entwürfe `Entwurf.vue`, `PlanungsFlaeche.vue` (Bahnen), `ReleaseBahn.vue`, `UmfangKarte.vue`, `ZustandWort.vue`, `ReleaseSeite.vue` (Kopf und Reiter „Umfang“) und „Neues Release …“ aus `Dialoge.vue` ziehen nach `src/` um, die Texte aus `texte.ts` in den Katalog. Rezepte `docs/howto/ansicht-im-hauptbereich.md`, `docs/howto/dialog.md`.

**Anforderungen:** A1, A4, A10

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

Dieses Ticket legt Store, Katalog und die Seite eines Releases an; 05 und 07 bis 12 bauen darauf und teilen diese Dateien.

Einstieg: `src/renderer/src/components/workflow/WorkflowView.vue` und `FeatureList.vue` (Kopf `FeatureBacklogHeader.vue`, heute ohne Umschalter; Gruppe `.segmented` wie in `components/costs/CostSegmented.vue`), Ansichten über `src/renderer/src/frame/` (`view-reducer.ts`, `pages.ts`) und `stores/workflow-navigation.ts`; Diff wie `components/mcp-server/McpProjectDiff.vue` mit `ui/DiffBody.vue`; Katalog `src/shared/i18n/de|en/workflow/` (eigene Datei für Releases); E2E `tests/e2e/jobs/07-backlog-steuern/`.

## Abnahmekriterien

- [x] Im Feature Backlog wechselt man wie im Clickdummy zur Ansicht „Releases“ und zurück, ohne neuen Ribbon-Bereich (D6).
  - Prüfung: standard · Komponententest öffnet die Ansicht aus dem Feature Backlog und kehrt zurück · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleasesView.test.ts › Umschalter Features | Releases › führt hin und zurück, setzt den Fokus auf die Überschrift und lässt den Bereich gleich · 64486a380
- [x] Der Umschalter „Offen n · Abgeschlossen n“ zeigt offene Releases als Bahnen und veröffentlichte und abgesagte als Liste (D24). Ohne Release steht dort nur „Neues Release …“.
  - Prüfung: standard · Komponententests mit offenen, veröffentlichten, abgesagten und ohne Releases · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleasesView.test.ts › Offen und Abgeschlossen › nennt beide Zahlen; der Wechsel behält den Fokus auf dem Knopf · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleasesView.test.ts › Offen und Abgeschlossen › zeigt ohne Release nur „Neues Release …“ · 64486a380
- [x] Jede Bahn zeigt Version, Name, Status als Wort, Zieldatum und den Fortschritt als Wort („12 von 30 Tickets erledigt“) mit Balken, in der Reihenfolge nach SemVer; darunter je Eintrag des Umfangs eine Karte (Epic, Feature oder Ticket) mit Titel und eigenem Fortschritt oder Stand als Wort; ein Eintrag ohne Ziel heißt „nicht gefunden“ (D4, D14).
  - Prüfung: standard · Komponententest mit Epic, Feature, Ticket und fehlendem Ziel im Umfang · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleasesView.test.ts › Bahnen › zeigt Version, Name, Status, Zieldatum und Fortschritt als Wort mit Balken, in der Folge nach SemVer · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleasesView.test.ts › Bahnen › zeigt je Eintrag eine Karte mit Fortschritt oder Zustand, ein fehlendes Ziel als „nicht gefunden“ · 64486a380
- [x] „Abgeschlossen“ listet je Release Version, Name, Status als Wort, Datum und den Fortschritt, bei einem veröffentlichten aus `shipped` (Festlegung 7).
  - Prüfung: standard · Komponententest mit einem veröffentlichten und einem abgesagten Release · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleasesView.test.ts › Abgeschlossen › listet Version, Name, Status, Datum und Fortschritt; veröffentlicht zählt „shipped“ · 64486a380
- [x] Die Seite eines Releases öffnet sich aus Bahn und Liste und zeigt Felder, Status als Wort, Fortschritt mit dem Nenner nach D12 („2 verworfen“) und die aufgelösten Tickets des Umfangs mit Stand als Wort. Sie ändert in diesem Ticket nichts; ein veröffentlichtes Release bietet auch später kein Bearbeiten (D9).
  - Prüfung: standard · Komponententests für offenes und veröffentlichtes Release, mit `wontfix` im Umfang · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleasesView.test.ts › Seite eines Releases › öffnet sich aus der Bahn und zeigt Felder, Fortschritt und die Tickets des Umfangs mit Zustand · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleasesView.test.ts › Seite eines Releases › zählt veröffentlicht die ausgelieferten Tickets, ohne Balken; zurück geht es in die Liste · f8a61044f
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleasePage.edit.test.ts › Ein offenes Release ändern › ein veröffentlichtes Release hat keine Felder · 64486a380
- [x] Ein ungültiges Release steht mit seinem Grund da und lässt sich nur öffnen; ein teilweise ungültiges nennt seine Felder (D11).
  - Prüfung: standard · Komponententests je Zustand der Datei · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleasesView.test.ts › Zustand der Dateien › ungültig: %s mit %j nennt „%s“ und lässt sich nur öffnen · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleasesView.test.ts › Zustand der Dateien › teilweise ungültig: steht als Bahn da und nennt seine Felder · 64486a380
- [x] „Neues Release …“ fragt Version, Name und Zieldatum, lehnt eine ungültige oder vorhandene Version mit Grund ab und legt die Datei erst nach dem Diff an; meldet der Hauptprozess `exists`, bleibt die Eingabe stehen (D8).
  - Prüfung: standard · Komponententests für gültige, ungültige, doppelte Version und `exists` · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/NewReleaseDialog.test.ts › Neues Release … › zeigt erst den Diff und legt nach „Release anlegen“ genau das Gezeigte an · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/NewReleaseDialog.test.ts › Neues Release … › lehnt %s ab, ohne nachzufragen · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/NewReleaseDialog.test.ts › Neues Release … › nennt `exists` nach dem Diff und behält die Eingabe für „Zurück“ · 64486a380
- [x] Eine Änderung der Release-Dateien oder Tickets von außen erscheint ohne neues Öffnen der Ansicht.
  - Prüfung: standard · Komponententest mit Fake, der einen neuen Stand meldet · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleasesView.test.ts › Bahnen › zeigt eine Änderung an Dateien und Tickets von außen ohne neues Öffnen · 64486a380
- [x] Texte nur aus dem Katalog `src/shared/i18n/de/` und `src/shared/i18n/en/`, keine Erklärtexte; Status immer auch als Wort.
  - Prüfung: standard · Katalogtests bestehen, beide Sprachen ohne Lücke · manual
  - Beleg: test · tests/unit/shared/i18n/i18n.test.ts › Katalog › Englisch hat dieselben Einträge wie Deutsch · 64486a380
  - Beleg: test · tests/lint/feste-texte.test.ts › Fester Text an der Oberfläche › kommt nur aus dem Katalog · 64486a380
  - Beleg: manuell · Katalogdateien `releases.ts` (de, en) gelesen: keine Erklärtexte · 64486a380
- [x] Eine E2E-Journey im Job „Backlog steuern“ nach `docs/e2e-teststrategie.md` und `docs/howto/e2e-journey.md` legt ein Release an und sieht seine Bahn.
  - Prüfung: standard · Journey läuft mit `--affected` grün · manual
  - Beleg: befehl · `node tests/e2e/run.mjs --files=jobs/07-backlog-steuern/release-anlegen`: 1 von 1 bestanden · 64486a380
- [x] Aussehen und schmale Breiten sind in der echten App gegen den Clickdummy geprüft (`docs/howto/live-pruefung.md`).
  - Prüfung: review · Screenshots von Bahnen, „Abgeschlossen“ und Seite bei 1280 und 1030 px unter `## Comments` · manual
  - Beleg: screenshot · ![Bahnen bei 1030 px](assets/04-releases-ansicht-im-feature-backlog-4.png) · 129982e1b
  - Beleg: screenshot · ![Abgeschlossen bei 1030 px](assets/04-releases-ansicht-im-feature-backlog-5.png) · f8a61044f
  - Beleg: screenshot · ![Seite 0.3.0 bei 1030 px](assets/04-releases-ansicht-im-feature-backlog-6.png) · 129982e1b
- [x] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual
  - Beleg: befehl · `npm run check:fast -- 893375eb1`: 250 Tests bestanden · 129982e1b
  - Beleg: befehl · `npm run quality:change`: Exit 0, „Kein sicherer neuer Befund“ · 129982e1b
  - Beleg: befehl · `gh run view 51798102963`: „Entwurf grün“ · 64486a380

## Comments

- 2026-12-20, angelegt aus dem Grilling (Spec D1 bis D11).

- 2026-12-20 · Übergabe an den Autopilot.

- 2026-12-24 · Neu geschnitten nach Runde 1 des Clickdummys: Die Liste ist eine Planungsfläche (D14, D24). Dieses Ticket zeigt nur; Einplanen ist 07, Bearbeiten 08. Wartet nicht mehr auf 01.

- 2026-12-24 · gebaut in Welle 3 (Commits 5930f99c8 bis 100f28137), Prüfung am Ende. `quality:change` und `check:push` grün auf 100f28137; `check:fast -- 382d4cfaa`: 22481 bestanden, 1 Zeitüberschreitung unter Last in `tests/unit/main/work-contexts/mcp-process.test.ts` (allein 3 von 3 grün). Danach `origin/main` hereingeholt (bde90b7be): die Frage, ob es ein Release noch gibt, steht jetzt in `composables/use-page-exists.ts`. Abweichungen vom Clickdummy: Karten zeigen den Fortschritt nach D12 statt eigener Zähler; leerer Zustand nur mit Knopf; Seite listet alle Tickets je Eintrag; ungültige Dateien stehen über beiden Listen; Schließen des Dialogs verwirft die Eingabe ohne Nachfrage. Offen: Live-Prüfung mit Screenshots, CI.

- 2026-12-25 · Alle Kriterien auf 64486a380 belegt (CI-Lauf [51798102963](https://github.com/MichaelKayos/Minimap/actions/runs/51798102963) des Entwurfs-PR 284, „Entwurf grün“); in die Prüfspalte. Dieselben Ansichten bei 1280 px: ![Bahnen bei 1280 px](assets/04-releases-ansicht-im-feature-backlog-1.png) ![Abgeschlossen bei 1280 px](assets/04-releases-ansicht-im-feature-backlog-2.png) ![Seite 0.3.0 bei 1280 px](assets/04-releases-ansicht-im-feature-backlog-3.png). Der Test zu ungültigen Dateien prüft vier der sechs Gründe. Die Seite ändert inzwischen etwas (Ticket 08), ein veröffentlichtes Release bleibt ohne Felder.
