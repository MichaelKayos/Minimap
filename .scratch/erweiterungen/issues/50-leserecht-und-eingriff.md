---
stage: verify
---

# 50: Lesen und Eingreifen für Erweiterungen verbindlich abgrenzen

**What to build:** Vor dem Öffnen für fremde Pakete die Rechte für reine Anzeigen, Workflow-Eingriffe und ausführbare Erweiterungen entscheiden.

**Type:** grilling

**Plan:** [Umsetzungsplan · R](../../architecture/specs/plugin-app-core.md#r-rechte) · [Review · Rechte](../../architecture/research/plugin-app-core/README.md)

**Status:** needs-triage

## Umfang

ADR 0021 und ADR 0033 aus #288. ADR 0021 akzeptiert bewusst gemeinsame Prozesse. ADR 0033 koppelt Lesen und Eingreifen. Mit den Verantwortlichen entscheiden, ob eine reine Leseprojektion genügt oder eine neue getrennte Berechtigung erforderlich ist. Keine Änderung der Rechte durch dieses Ticket.

## Abnahmekriterien

- [x] Eine Entscheidungsmatrix benennt für Kern, vertrauenswürdige Nutzererweiterung und deklaratives Paket die erlaubten Operationen und den Ort der Prüfung.
  - Prüfung: critical · Das Beispiel einer reinen Prüfanzeige kann keinen Lauf verändern. Für bewusst freigegebene Eingriffe sind Zuständigkeit und Widerruf klar. · manual
  - Beleg: commit · ADR 0040 benennt die Lesesicht, die Empfänger und die Prüfstellen. Reine Anzeigen erhalten keine Funktion zur Registrierung eines Eingriffs. · be7dac10f
- [x] Die Folgen für bestehende Manifeste, Standardrechte und Migration stehen in einem angenommenen ADR oder einem bestätigten Nachtrag.
  - Prüfung: critical · Keine bestehende Installation erhält allein durch das Update mehr Rechte. Die Entscheidung nennt verbleibende Isolationsgrenzen. · manual
  - Beleg: commit · Der bestätigte Beschluss verlangt ausdrückliche Freigaben für ausführbare Eingriffe und schließt zusätzliche Rechte bestehender Installationen durch Updates aus. · be7dac10f
- [x] Der Anschlussauftrag 51 und studio-ecs/45 verweisen auf die bestätigte Entscheidung.
  - Prüfung: critical · Die Verantwortlichen benennen ausdrücklich, welche Paketarten bis zu einer neuen Entscheidung gesperrt bleiben. · manual
  - Beleg: commit · erweiterungen/51 und studio-ecs/45 verweisen auf ADR 0040. Die öffentliche Verteilung bleibt bis zur gesonderten Entscheidung gesperrt. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · Entscheidung durch den Nutzer bestätigt und in [ADR 0040](../../../docs/adr/0040-gefilterte-ereignissicht.md) festgehalten. Für reine Anzeigen und deklarative Pakete ausschließlich gefilterte Lesesichten. Nur ausdrücklich freigegebene ausführbare Erweiterungen dürfen eingreifen. Umsetzung über 51 nach der Hostintegration.

21.12.2026 · Entscheidung durch die Verantwortlichen. Keine stillschweigende Erweiterung von Rechten.
