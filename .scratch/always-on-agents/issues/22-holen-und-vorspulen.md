---
stage: verify
---

# 22: Holen und Vorspulen

**What to build:** Solange der Autopilot an ist, holt Minimap im lokal eingestellten Intervall und vor jedem Abholen und spult den sauberen Hauptordner auf seinen Upstream vor; ohne gelungenes Holen holt der Wächter nichts.

**Type:** task

**Status:** ready-for-agent

Plan: [specs/rechneruebergreifend.md](../specs/rechneruebergreifend.md), Q88, Q89, Q94, Q97, Q107, Q113; ADR 0029.

## Abnahmekriterien

- [x] Git-Port mit benannten Operationen `fetch` (Remote des Upstreams) und `merge --ff-only` auf den Upstream; kein freier Befehl, Fehler als geschlossene Gründe.
  - Prüfung: standard · Port-Konformität mit Fake und echtem Git im Temp-Repo · manual
- [x] Lokale Einstellung Holintervall (ab Werk aus, eingeschaltet 5 Minuten); geholt wird nur bei eingeschaltetem Autopilot.
  - Prüfung: standard · Unit-Test des Zeitplans mit falscher Uhr · manual
- [x] Vorspulen nur bei sauberem Hauptordner; sonst Grund *ungespeicherte Änderungen* bzw. *auseinandergelaufen* im Zustand, Ordner unverändert, Autopilot arbeitet weiter.
  - Prüfung: review · Integrationstest mit echtem Git: sauber, geändert, auseinandergelaufen · manual
- [x] Vor jedem Abholen ein Holen; scheitert es, kein Start und Zustand *offline*; laufende Sessions unberührt.
  - Prüfung: standard · Unit-Test des Wächters mit scheiterndem Fake · manual
- [x] Ohne Upstream (kein Remote oder kein verknüpfter Branch): kein Holen, kein Remote-Anspruch, Abholen wie bisher (Q113); ein eingetragener, aber unerreichbarer Remote bleibt *offline*.
  - Prüfung: standard · Unit-Test des Wächters · manual
- [x] Wörter in beiden Katalogen; Verweis auf ADR 0029 in ADR 0017, 0022 und 0025; `PRODUCT.md` („no fetch in the background“) nennt die Ausnahme; Glossar *Autopilot* (Auswahl jetzt im Repo) und *Wächter* (auch ohne Fenster) nachgezogen.
  - Prüfung: standard · Kataloge vollständig · manual

## Comments

2026-12-19: Übergabe an den Autopilot.

2026-12-21: Gebaut in Welle 1 (33f9c1649), gemeinsame Prüfung in [PR 296](https://github.com/MichaelKayos/Minimap/pull/296).

Erste Integrationsläufe: [Schnellprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/50772290630/job/156677706049) meldete „Unused type exports: SyncResult“, [Typprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/50773286897/job/156681020074) „cleanup.test.ts(13,3): error TS2532: Object is possibly undefined“. Beides korrigiert. Windows-E2E abgebrochen nach Zeitüberschreitungen. Der Einzeltest mcp-endpunkt-endet-mit-der-app scheitert auch auf der unveränderten Basis d41ea2072 mit „Test timeout of 45000ms exceeded“.

2026-12-21: [CI-Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/50775935632/job/156691825525) meldete „In Arbeit (0)Keine.“ statt „Zwei“ im E2E-Test. Die Git-Antwort für main ohne Upstream fehlte im Ersatzteil und ist ergänzt.

2026-12-21: [CI grün für 5c0e1b0f6](https://github.com/MichaelKayos/Minimap/actions/runs/50779960722). Alle drei Linux-E2E-Teile, Unit-Tests, Build, ESLint, Coverage und fallow bestanden. Lokal bestanden quality:change gegen d41ea2072 und beide E2E-Fälle „Tickets ohne Klick starten lassen“. Die letzte inkrementelle Schnellprüfung ist grün. Im breiten Windows-Lauf scheiterte ein Symlink an EPERM (auch auf der Basis). Der Zeitablauf in start-ticket-revision.test.ts („Test timed out in 5000ms“) trat im Einzellauf nicht mehr auf, alle zehn Tests bestanden.
