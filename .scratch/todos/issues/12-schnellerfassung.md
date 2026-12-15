# 12: Schnellerfassung aus Suche und Projektkontext

**What to build:** Registriere die globale Todo-Aktion und die Kontextmenüs und vervollständige den Erfassungsdialog.

**Type:** task

**Blocked by:** 11

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q05, Q06, Q07, Q09, Q24.

Einstieg über docs/howto/menuebefehl-mit-kuerzel.md, #dialog=new, #ticket=sessions/42&dialog=new. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] App-Suche, Cmd bzw. Strg+Umschalt+J und Menüs an Epic, Feature und Ticket rufen denselben Dialog wie das Plus auf. Keine Doppelregistrierung oder Browser-Ersatzkürzel.
- [ ] Explizites Ziel hat Vorrang vor Ticket, Feature-Board und aktivem Featurefilter. Änderung oder Lösen erhält den Titel und die Planung.
- [ ] Fokus, Dauer, Zeitpunkt, Zielspalte und optionaler Wechsel in Details funktionieren. Enter erzeugt genau ein Todo, Escape keines. Tests prüfen Kontext und Konflikt mit bereits geöffnetem Dialog.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
