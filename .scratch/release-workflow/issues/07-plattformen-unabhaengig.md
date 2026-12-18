---
stage: verify
---
# 07: Plattformen unabhängig

**What to build:** Bei der Art „Beta-Release“ wartet jedes Paket nur auf die systemübergreifenden Prüfungen und die seines eigenen Systems. Der Entwurf entsteht mit allen gelungenen Paketen und nennt die fehlenden; ein Neustart der gescheiterten Jobs liefert sie in denselben Entwurf nach.

**Type:** task

**Status:** ready-for-agent

Bezug: [Spezifikation](../spec.md) Entscheidungen 26 bis 29 (ersetzen 14 für Betas); [06](06-beta-release.md); `.github/workflows/pakete.yml`, `checks.yml`, `electron-e2e.yml`, `electron-e2e-plattform.yml`, `scripts/lib/release-notes.mjs`.

## Abnahmekriterien

- [x] Die systemübergreifenden Prüfungen laufen einmal und sind Voraussetzung aller drei Paket-Jobs.
- [x] Der Windows-Paket-Job wartet zusätzlich nur auf „Plattform (windows)“ und den E2E-Strang Windows, macOS und Linux entsprechend; ein Test prüft die `needs` und `if` je Paket-Job.
- [x] `Test-Build` baut weiter ohne Prüfungen.
- [x] Sammeln und Entwurf laufen, sobald mindestens ein Paket gelungen ist; `SHA256SUMS.txt` und Herkunftsbescheinigung über die vorhandenen Pakete.
- [x] Der Text nennt fehlende Systeme; mit allen drei Paketen nennt er keine.
- [x] Erneuter Lauf des Entwurf-Jobs mit derselben Version ergänzt den bestehenden Entwurf (Pakete, Prüfsummen, Text); veröffentlichtes Release oder fremder Entwurf: Abbruch.
- [x] `docs/howto/beta-release.md` beschreibt Teil-Entwurf und Nachliefern.
- [x] Nach dem Merge: ein Beta-Lauf auf `main` belegt das Verhalten (Ergebnis unter `## Comments`).

## Comments

- 2026-12-16, angelegt aus Runde 3: Der erste Beta-Lauf (49782938888) scheiterte nur daran, dass der macOS-E2E-Testbuild keinen Runner bekam.
- 2026-12-16, umgesetzt in `b26240548`, `b5a70350f`, `e2b1845aa`. `checks.yml` hat die `workflow_call`-Eingabe `teil` (linux/windows/macos, Vorgabe alle); `pakete.yml` ruft sie dreimal und `electron-e2e-plattform.yml` je System direkt auf. Schnellprüfung läuft einmal (im Teil linux); E2E- und Plattform-Jobs starten parallel dazu, die Pakete warten trotzdem auf sie. `electron-e2e.yml` hat keinen `workflow_call` mehr. `npm run check` grün mit `MINIMAP_TEST_WORKERS=6` (1403 Dateien, 14176 Tests; der erste Lauf hatte unter Last 4 Zeitüberschreitungen in unberührten DOM-Tests, einzeln grün), `quality:change` ohne Befund.
- Abweichung von 06: Vor einer Beta laufen die macOS-E2E ohne README-Screenshots (`--stage=fake`) und der Browser-Rauchtest (`test:web`) nicht mehr, weil Entscheidung 26 ihn nicht nennt.
- Erst im echten Lauf belegbar: Auswertung von `inputs.teil` in Matrix, `if` und `concurrency` des aufgerufenen Workflows; dass ein Neustart die Artefakte des ersten Versuchs sieht; `gh release upload/edit` auf einen Entwurf per Tag; `gh api --slurp` im Runner.
- 2026-12-16, Entscheidung 29 (Nutzer): kein macOS-E2E-Strang vor einer Beta; das macOS-Paket wartet nur auf `pruefungen` und `plattform-macos`. Eine Beta braucht damit zwei statt acht macOS-Jobs. Test in `pakete-workflow.test.ts`.
- 2026-12-16, nach dem Merge belegt: Lauf #8 (49807500727) legte den Teil-Entwurf `v0.1.0-beta.8` mit Windows und Linux an, Text mit „Not included in this build: macOS (Apple silicon)“. Lauf #9 (49877721290) mit Entscheidung 29: unter macOS liefen nur „Plattform (macos)“ und der Paket-Job, alle drei Pakete im Entwurf `v0.1.0-beta.9`, kein Abschnitt „Not included“. Nachliefern per „Re-run failed jobs“ ist noch nicht im echten Lauf belegt.
