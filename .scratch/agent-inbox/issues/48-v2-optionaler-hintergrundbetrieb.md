---
stage: verify
---

# 48: Optionaler Hintergrundbetrieb

**What to build:** V2.2 · Ohne Opt-in keine Ausführung nach Schließen des letzten Fensters.

**Type:** task

**Blocked by:** 42

**Status:** ready-for-agent

[Plan](../specs/agent-inbox-v2.md), Q169,198 · [V2-48](../specs/inbox-v2-lieferplan.md) · [Vertrag](../specs/inbox-v2-vertrag.md)

## Abnahmekriterien

- [x] Ohne Opt-in keine Ausführung nach Schließen des letzten Fensters.
- [x] Mit Opt-in Systemstatus, Notstopp und Wiederanlauf mit isoliertem Ersatzprovider nachweisen.

## Comments

- 12.12.2026 · 8e205b112, 5609e12e7, 5881ce893 · Gebaut in Welle 11, Prüfung am Ende. Hintergrundbetrieb nur nach Opt-in je bestätigter Inbox. 46 Domänen- und zwei Oberflächentests bestanden. Beim nächsten Programmstart erst wieder nach Öffnen der bestätigten Umgebung aktiv. Keine automatische Einrichtung eines Systemdiensts. Betriebssystem-Menü und Tastaturbedienung insbesondere unter Linux noch manuell zu prüfen.

- 12.12.2026 · 4674a4433 · Erste Gesamtprüfung. `npm run check` endete nach erfolgreichem Abhängigkeits-, Format- und Typcheck in ESLint. `InboxBackground.vue:19:5` meldete `Eine Komponente und ein Composable ändern nichts am Backend: Was Daten ändert, geht über einen Store (architecture/77)`. Noch kein Abdeckungs- oder Buildnachweis.

- 12.12.2026 · 331063d8c · Korrekturen aus der ersten unabhängigen Prüfung. Zustandsänderungen über den Store geleitet. Die gezielten Tests für Umschalten, Lesefehler und abgelehnte Einstellung bestanden.

- 13.12.2026 · Opt-in, fehlende Einwilligung, Notstopp und Wiederanlauf mit Ersatzprovider geprüft. Tray und Tastatur am Zielsystem zusätzlich manuell prüfen. `npm run check` (8.694 bestanden, 34 übersprungen), `quality:change` gegen `e31303e0` ohne neue Befunde und Fake-E2E (213/213) bestanden. [Prüfprotokoll](../specs/inbox-v2-uebergabe.md).
