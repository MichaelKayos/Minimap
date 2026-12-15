# 32: Inbox-Chat in die Detailansicht einbetten

**What to build:** Ergänze die integrierte Chatspalte für Todos und Schritte einschließlich Entwurfs- und Empfängerbedienung.

**Type:** task

**Blocked by:** 31, agent-inbox/36

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q07, Q13, Q20, Q21, Q22, Q24.

Einstieg über #detail=1, #detail=3, src/renderer/src/components/agent-inbox/InboxComposer.vue. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Der Chat ist unmittelbar bedienbar, ohne Zusatzüberschrift oder Erklärung. Absender und Empfänger sind namentlich sichtbar. Einzelauswahl und mehrere Empfänger bleiben in dieser Unterhaltung erhalten.
- [ ] Nächste Schritte und Zeitplan füllen nur leere Entwürfe. Weder die Auswahl noch eine leere Eingabe sendet. Enter und der Sendeknopf lösen jeweils genau einen Versand aus. Die Empfängerzahl steht bei Mehrfachauswahl am Knopf.
- [ ] Status benennt den antwortenden Agenten. Antworten verlieren weder Fokus noch Leseposition. Bei manuellem Profil sind die erlaubten Zustellaktionen verfügbar. Bei fehlender Dauer öffnet die Aktion das richtige Planungsfeld.
- [ ] Antworten gehen nur auf ausdrückliche Aktion in den Beschreibungsentwurf. Isolierte Browsertests prüfen 800 und 1440 Pixel, lange Verläufe, Entwurfserhalt und fehlende Profile.
- [ ] „Nächste Schritte“ und „Zeitplan“ sind Entwurfshilfen. Nach Eingabe eigenen Textes können sie ihn weder ersetzen noch versenden. Leere Eingabe deaktiviert Senden. Umschalt+Enter erzeugt eine neue Zeile.
- [ ] Pro Nachricht bleiben Autor, Zeit und die damaligen Empfänger erkennbar. Zeige wartende Antworten und für manuelle Zustellung Starten bzw. Überspringen über die erlaubten Inbox-Aktionen Ausführen bzw. Abbrechen vor dem Start. Ein fehlender Zeitwert führt zum aufgeklappten Planungsfeld statt zum Einfügen einer Hinweismeldung.
- [ ] Bei Verlauf am Ende der Liste folgt die Ansicht neuen Antworten. Weiter oben bleibt die Leseposition erhalten und „Neue Nachrichten“ führt ans Ende. Eingabe und Inbox-Aktion behalten dabei ihren Tastaturfokus.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
