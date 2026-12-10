# 08: Knopf und Dialog „Autopilot“

**What to build:** Der Knopf „Autopilot“ im Kopf von „Alle Sessions“ zeigt den Zustand als Wort und öffnet den Dialog, in dem der Autopilot eingestellt und ein- und ausgeschaltet wird.

**Type:** task

**Blocked by:** 01, 04, 05, 07

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q19, Q20, Q31–Q37, Abschnitt „Dialog ‚Autopilot‘“ und das Ergebnis des Clickdummys (01).

## Abnahmekriterien

- [ ] Knopf vor „Beendet (n)“ in `OverviewTop.vue`, Zustand als Wort: „Autopilot aus“, „Autopilot · n von k läuft · m in <Auslöserspalte>“, „Autopilot angehalten“; dieselbe Formel im Untertitel des Dialogs (Q20, Q32).
- [ ] Dialog nach dem Clickdummy: Ein/Aus, Auslöserspalte, Features oder Epics, Gleichzeitigkeit, Vorlage je Einstieg, Modell, Effort, Berechtigungsmodus.
- [ ] Einstellungen gelten erst mit „Übernehmen“, „Verwerfen“ nimmt sie zurück; höchstens ein Hauptknopf (Q31).
- [ ] Reiter „Tickets“: Hängengeblieben zuerst, mit Ursache, Zeit, aufklappbarer Ausgabe und „Erneut starten“ („Startet …“); In Arbeit mit *braucht dich* zuerst; Als Nächstes; Blockiert zugeklappt; die letzten abgeschlossenen Läufe (Q33, Q36).
- [ ] Farbe nur als Status: Fehler und „angehalten“ rot, *braucht dich* amber, *läuft* blau, „an“ ohne Farbe (Q34).
- [ ] Alle Texte aus dem Katalog in Deutsch und Englisch, „Autopilot“ in beiden Sprachen (Q19); keine erklärenden Hinweissätze.
- [ ] Mit der Tastatur bedienbar.
- [ ] Unit-Tests (dom) für Zustandswort und Dialog; e2e für Einschalten und Ausschalten.

## Comments
