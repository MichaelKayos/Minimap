---
stage: verify
---

# 12: Kopien vergleichen und lokal aktivieren

**What to build:** Eine eigene Variante behält die Herkunft des Originals. Ein Vergleich zeigt beide Ergebnisse je Testfall und die veränderten Knoten. Aktivierung gilt je Umgebung.

**Type:** task

**Plan:** [Entscheidungen D3, D4, D10](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 04, 11

**Status:** ready-for-agent

## Umsetzungsschnitt

Nur die Auswahl der Variante pro Umgebung lokal speichern. Im Vergleich 95 und 64 gegen 30 und 32 prüfen. Beim Umschalten einen bereits gestarteten Aufruf unverändert lassen. Ohne kompatible Variante sicheren Start mit Original anbieten.

## Abnahmekriterien

- [x] Eine Kopie mit Mindestabstand 32 ergibt bei 95 und 64 Mehrdeutigkeit. Das Original und eine zweite Umgebung bleiben unverändert.
  - Prüfung: critical · Der Vergleich zeigt genau den geänderten Ergebnisweg · studio
  - Beleg: test · product-model.test.ts prüft bei 95 und 64 den Wechsel zur Mehrdeutigkeit mit Abstand 32. Die zweite Umgebung bleibt beim Standard. · be7dac10f
- [x] Nach Neustart wirkt genau eine Fassung. Rückkehr zum Standard bewahrt die Kopie und frühere Entscheidungen. Inkompatible Updates zeigen einen Dreiervergleich.
  - Prüfung: critical · Der Standard kehrt zurück und die Kopie bleibt separat abrufbar · studio
  - Beleg: test · Die Tests erstellen den Profiladapter neu und lesen die gespeicherte Fassung erneut. Nach dem Zurücksetzen ist die Kopie weiter vorhanden. Eine fremde Hauptversion wird abgelehnt. · be7dac10f
- [x] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Vier Aufrufe vor Änderung, nach Aktivierung, nach Neustart und nach Rückkehr zum Standard · studio
  - Beleg: manuell · In der Live-App eine Kopie gesichert, nach erneutem Öffnen geladen, lokal aktiviert und zum Standard zurückgekehrt. Nur der Mindestabstand der Standardregel ist produktiv aktivierbar. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · 0b90690d5 und 857a4cac9 · Die Kopie liegt im versionierten Projektmodell. Nur die aktive Auswahl gehört ins lokale Profil. Im Testprojekt wechselte 95/64 bei Abstand 32 von zugeordnet zu mehrdeutig. Das Zurücksetzen erneuert keine fremde Schreibgrundlage.

21.12.2026 · Übergabe an den Autopilot. Original und Kopie mit festem Punktepaar.
