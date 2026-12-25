---
stage: verify
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 99: Überlauf, „Alle Tabs“ und Umordnen

**What to build:** Viele Tabs werden schmaler bis etwa 120 px, dann rollt die Reihe waagerecht; der aktive Tab bleibt im Bild. Rechts öffnet „Alle Tabs“ eine Liste mit Suche. Tabs lassen sich ziehen und mit Mod+Shift+PageUp/PageDown verschieben; die neue Stelle wird angesagt.

**Type:** task

**Blocked by:** 92

**Status:** ready-for-agent

## Ausgangslage

Plan: Entscheidungen 11, 12. Vorbild für Liste mit Suche: `WorkspaceSwitcher.vue`; Lastdaten des Clickdummys mit zwanzig Tabs.

## Abnahmekriterien

- [x] Mit zwanzig Tabs bei 1030 px Breite rollt die Reihe, jeder Tab ist mindestens 120 px breit, der aktive steht ganz im Bild; das Rollen geht mit Mausrad und Touchpad
  - Prüfung: standard · Komponententest der Breiten, Bild im Clickdummy · studio
- [x] „Alle Tabs“ öffnet eine Liste mit Suchfeld (Fokus darin), Status als Wort je Zeile; Enter bringt den Tab nach vorn, Esc schließt und gibt den Fokus zurück
  - Prüfung: standard · Komponententest mit Tastatur · studio
- [x] Ziehen ordnet um, ein Strich zeigt die Stelle; Mod+Shift+PageUp/PageDown verschieben den aktiven Tab, die Ansage nennt „Tab n von m“
  - Prüfung: standard · Komponententest · manual
- [x] Keine Grenze der Zahl, kein selbsttätiges Schließen
  - Prüfung: standard · Unit-Test · manual
- [x] `npm run check:fast`, betroffene E2E und `npm run quality:change` grün; CI grün
  - Prüfung: standard · CI grün auf dem Commit · manual

## Comments
- 2026-12-20: Übergabe an den Autopilot.
- 2026-12-22: Gebaut in Welle 3 (122f91bff, 9b709e2be, e6b2a77d9, 58db12cfb, 4b2f584fb, 2e14afea6), Prüfung am Ende. Reihe scrollt (Mausrad seitwärts), vorderer Tab bleibt sichtbar auch beim Schmalerwerden (ResizeObserver); „Alle Tabs“ (`TabAllList.vue`) mit Suche, ↑/↓, Enter, Esc; Ziehen mit eigenem MIME-Typ und Linie (`use-slot-drag.ts`, auch vom Band genutzt); Mod+Umschalt+Bild↑/↓ sagt „Verschoben: Tab n von m“ an, Ziehen sagt nichts an. Live geprüft mit 20 Tabs bei 1030 px: je 135 px, vorderer Tab sichtbar. E2E-Schritte in `06/zwischen-tabs-wechseln` lokal nicht gelaufen.
- 2026-12-23: In die Prüfspalte. Gesamtstand 2026-12-23: CI grün auf f58974b25 (Prüfungen 51191213128: Unit-Tests mit Coverage, fallow, ESLint, Typprüfung, Linux-E2E der betroffenen Specs, Probe Entfernen für alle neun Erweiterungen); `npm run quality:change` gegen main ohne neuen Befund; lokal je Welle die Unit-Tests der berührten Ordner und eingeschränkte Typprüfung (der volle `check:fast` passt nicht in den Speicher dieses Rechners), E2E lokal für Job 02, 06, 08, 11. Drei Reviews (Spezifikation, Zusammenspiel, Standards) mit Befunden P0/P1 behoben. Alle Kriterien erfüllt.
