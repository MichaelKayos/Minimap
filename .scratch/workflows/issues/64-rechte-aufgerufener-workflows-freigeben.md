---
stage: verify
---

# 64: Rechte aufgerufener Workflows beim Start zeigen und freigeben

**What to build:** Der Startdialog eines Workflows zeigt auch die Rechte der Workflows, die er aufruft, und gibt sie nach Zustimmung mit frei. Heute lehnt der Lauf den Aufruf erst mittendrin ab, wenn der Teilworkflow nie selbst gestartet wurde.

**Type:** task

**Status:** ready-for-human

Herkunft: [Wertstrom](../../../docs/wertstrom/luecken.md) · Lücke 1 · Einstieg `src/main/workflows/monitor/children.ts` (`policy.granted`), `RunStartDialog.vue`

Als Nutzer möchte ich vor dem Start alle Rechte sehen, die ein Lauf braucht, damit er nicht nach einer Stunde an einer fehlenden Freigabe endet.

## Abnahmekriterien

- [x] Der Dialog gruppiert die Rechte nach aufgerufenem Workflow und Version, auch über mehrere Ebenen.
  - Prüfung: standard · Komponententest mit zwei Ebenen · manual
  - Beleg: test · tests/unit/main/workflows/monitor/calls.test.ts (zwei Ebenen), tests/unit/renderer/src/components/workflows/monitor/CalledPermissions.test.ts · 0091c39c2
- [x] Nach der Freigabe läuft ein Aufruf ohne vorherigen Einzelstart des Teilworkflows.
  - Prüfung: critical · Test des Monitors, Freigabe durch einen Menschen · manual
  - Beleg: test · tests/unit/main/workflows/monitor/calls.test.ts, wertstrom.test.ts · 5a6771970
  - Beleg: manuell · Lauf in der App am 23.12.2026 durch den Agenten, vom Nutzer beauftragt, nicht durch einen Menschen: Wertstrom mit 29 Rechten gestartet, die Discovery lief als Aufruf ohne Einzelstart
- [x] Nicht freigegebene Rechte eines Aufrufs verhindern den Start mit Nennung des Teilworkflows.
  - Prüfung: standard · Test des Monitors · manual
  - Beleg: test · tests/unit/main/workflows/monitor/wertstrom.test.ts, calls.test.ts (Ablehnung nennt den Teilworkflow) · 0091c39c2
- [x] Eine neue Version des Teilworkflows braucht eine neue Freigabe.
  - Prüfung: critical · Test der Freigabe · manual
  - Beleg: test · tests/unit/main/workflows/monitor/calls.test.ts (neue Fassung) · 0091c39c2

## Comments

22.12.2026 · Heutiges Verhalten belegt in `tests/unit/main/workflows/monitor/wertstrom.test.ts` („startet keinen Teillauf, dessen Rechte noch niemand freigegeben hat“).

- 2026-12-23: gebaut in [PR 335](https://github.com/MichaelKayos/Minimap/pull/335), CI grün auf 0091c39c2. Offen: Die Freigabe durch einen Menschen (Kriterium 2); `calls.test.ts` und `wertstrom.test.ts` belegen den Lauf ohne Einzelstart. Der Startdialog des Wertstroms ist in der App angesehen, er hat 36 Haken (workflows/81).

- 2026-12-23: Offener Punkt nachgeholt, mit Ollama (gemma3) in der App, geprüft vom Agenten im Auftrag des Nutzers, nicht von einem Menschen. CI grün auf 5a6771970. Nicht gezeigt: Claude Code und der Chat von Codex.
