---
stage: verify
---

# 13: Visualisierungen und Animationen ableiten

**What to build:** Eine Darstellung bindet Knoten, Verbindungen und Interaktionen an stabile Kennungen. Zeitliche Übergänge lesen die Spur der gewählten Fassung.

**Type:** task

**Plan:** [Entscheidungen D1, D11](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 08, 09

**Status:** ready-for-agent

## Umsetzungsschnitt

Aus derselben Schritt-ID und derselben Spur eine Listenzeile und den aktiven Knoten ableiten. Vor- und Rücksprung ändern nur die Darstellung. Mit deaktivierten Animationen müssen alle Zustandswörter erhalten bleiben.

## Abnahmekriterien

- [x] Graph, Liste und Wiedergabe zeigen beim gleichen Schritt dasselbe Objekt und Ergebnis. Die Geschwindigkeit beeinflusst nur die Darstellung.
  - Prüfung: standard · Der Wechsel zur Liste fokussiert dieselbe ID · studio
  - Beleg: test · RulePlayback.test.ts und RuleEditor.test.ts prüfen die Kennungen und die Navigation zwischen Schritten. Der Graph verwendet die Kennung der Auswahl. · be7dac10f
- [x] Reduzierte Bewegung erhält Statuswort und Position. Ansichtswechsel und Zeitsprung führen keine Befehle erneut aus.
  - Prüfung: standard · Wiedergabe ergibt null neue Aktionen · studio
  - Beleg: test · RulePlayback.test.ts springt bei reduzierter Bewegung vor und zurück. Die gelesene Simulation bleibt gleich. · be7dac10f
- [x] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Studio-Test mit angehaltener Spur, reduziertem Bewegungsumfang und Rücksprung zum Ereignis · studio
  - Beleg: test · Die Wiedergabe liest eine feste Spur. Geprüft sind die Listenauswahl und ein Sprung ohne erneute Ausführung. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · 225ea8475 · Graph und Liste verwenden dieselbe Spur. Beim Zeitsprung läuft kein Befehl erneut.

21.12.2026 · Übergabe an den Autopilot. Gleiche Schritt-ID für Liste und Wiedergabe.
