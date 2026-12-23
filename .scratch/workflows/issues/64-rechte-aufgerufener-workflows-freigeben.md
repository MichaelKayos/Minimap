# 64: Rechte aufgerufener Workflows beim Start zeigen und freigeben

**What to build:** Der Startdialog eines Workflows zeigt auch die Rechte der Workflows, die er aufruft, und gibt sie nach Zustimmung mit frei. Heute lehnt der Lauf den Aufruf erst mittendrin ab, wenn der Teilworkflow nie selbst gestartet wurde.

**Type:** task

**Status:** needs-triage

Herkunft: [Wertstrom](../../../docs/wertstrom/luecken.md) · Lücke 1 · Einstieg `src/main/workflows/monitor/children.ts` (`policy.granted`), `RunStartDialog.vue`

Als Nutzer möchte ich vor dem Start alle Rechte sehen, die ein Lauf braucht, damit er nicht nach einer Stunde an einer fehlenden Freigabe endet.

## Abnahmekriterien

- [ ] Der Dialog gruppiert die Rechte nach aufgerufenem Workflow und Version, auch über mehrere Ebenen.
  - Prüfung: standard · Komponententest mit zwei Ebenen · manual
- [ ] Nach der Freigabe läuft ein Aufruf ohne vorherigen Einzelstart des Teilworkflows.
  - Prüfung: critical · Test des Monitors, Freigabe durch einen Menschen · manual
- [ ] Nicht freigegebene Rechte eines Aufrufs verhindern den Start mit Nennung des Teilworkflows.
  - Prüfung: standard · Test des Monitors · manual
- [ ] Eine neue Version des Teilworkflows braucht eine neue Freigabe.
  - Prüfung: critical · Test der Freigabe · manual

## Comments

22.12.2026 · Heutiges Verhalten belegt in `tests/unit/main/workflows/monitor/wertstrom.test.ts` („startet keinen Teillauf, dessen Rechte noch niemand freigegeben hat“).
