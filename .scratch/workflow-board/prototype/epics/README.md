# Feature Backlog mit Epics ausprobieren

[Clickdummy öffnen](clickdummy.html). Die Datei läuft direkt in einem Desktop-Browser und nutzt die Farben, Schriften, Karten, Dialoge und das Kontextmenü der App (`App.vue`, `FeatureRow.vue`, `WorkflowDialog.vue`, `ContextMenu.vue`). Grundlage sind die Entscheidungen in [`../../spec.md`](../../spec.md) unter „Epics (Ticket 48)“ und die Tickets [49](../../issues/49-epic-karten-in-der-feature-uebersicht.md) und [50](../../issues/50-epics-anlegen-und-features-zuordnen.md).

Die Bereiche und Ticketzahlen stammen aus diesem Repo (Stand 9. Dezember 2026). Erfunden sind die Epics, die Sessions („braucht dich“, „läuft“) und die blockierten Tickets. Nichts wird gespeichert.

Zum Durchklicken:

1. Übersicht: Abschnitt „Epics“ mit Epic-Karten (Stand des Epics, darunter eine Zeile, wer dich braucht oder läuft), dann „Weitere Features“. Beide klappen über ihre Überschrift ein (im Browser gemerkt). „Teamarbeit“ ist leer, `aussenwelt` steht nur in der `spec.md` von „Integrationen“ und fehlt in `workflow.json`.
2. Eine Epic-Karte öffnen, dann ein Feature: „← Epic“ führt zurück. (Im Clickdummy geht Alt+← eine Ebene hoch; in der App bleibt Alt+← „Zurück“, Entscheidung 18.) Im Epic: „Features zuordnen …“.
3. Suche „planen“ oder „terminal“: Die Übersicht wird flach, Features in Epics tragen „in …“.
4. ⋯ oder Rechtsklick an einer Feature-Karte: „Epic …“, im geöffneten Epic auch „Aus Epic entfernen“.
5. „Neues Epic“, „Neues Feature“ (im Epic vorbelegt), Stift neben dem Epic-Titel: „Epic bearbeiten“, darin „Epic löschen …“.

Die Leiste **Prototyp** oben rechts zeigt, was in `spec.md` und `workflow.json` geschrieben würde, schaltet „Ohne Epics (wie heute)“, „Planen ganz eingestellt“ und „Viele Features“ (erfundenes Repo nach Muster des Spiel-Repos: 7 Epics, 47 Features, eines mit 12) und setzt alles zurück.

Direkt in einen Zustand springen (auch für Bildschirmfotos): `clickdummy.html#game` (viele Features), `#collapsed=epics`, `#epic=planen`, `#search=terminal`, `#feature=terminal&epic=arbeitsflaeche`, `#dialog=new-epic`, `#epic=planen&dialog=delete-epic`, `#dialog=pick&of=kosten`, `#game&epic=plattform&dialog=assign`, `&panel` öffnet die Leiste.
