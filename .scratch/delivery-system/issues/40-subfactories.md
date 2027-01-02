# 40: Eine Subfactory verbinden

**What to build:** Eine Factory in einem anderen Konto meldet sich bei der Main-Factory an, nimmt Arbeit vom Stapel und ist ab dann dafür verantwortlich.

**Type:** task

**Blocked by:** 29, 37, 44

**Status:** needs-triage

Plan: [Vom Konto bis zur laufenden Factory](../specs/work-backlog-factory-reise.md)

**Anforderungen:** A3, A4, A8, A12, A14

Minimap startet die Cloud-Session nicht. Es zeigt den fertigen Startprompt und wartet auf die Anmeldung, wie in [Ticket 15](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/issues/15-workflow-factory-einrichten.md) für Rollen vorgesehen. Eine auf einem anderen Rechner betriebene Subfactory kann denselben Weg nutzen. Eine eigenständige lokale Factory braucht keine Anmeldung bei einer Main-Factory.

Eine Ebene reicht: Subfactories haben hier keine eigenen Subfactories, die Minimap kennen müsste.

## Abnahmekriterien

- [ ] Greifen zwei Subfactories zugleich nach derselben Arbeit, bekommt sie genau eine. Die andere nimmt die nächste.
  - Prüfung: critical · Test gegen echtes Git mit zwei Klonen
- [ ] Bei [geschlossenem Tablet](../specs/work-backlog-factory-anspruch.md) arbeiten die Subfactories die freigegebene Liste selbstständig ab. Sie lassen den Schritt mit einer offenen Entscheidung warten. Ohne erreichbaren Kanal beginnen sie keine neue geteilte Arbeit.
  - Prüfung: critical · Zwei freigegebene Aufträge und einen gesperrten anbieten, Leitung trennen, Frage stellen, Kanal trennen, wieder verbinden · manual
- [ ] Jedes Ticket in Arbeit nennt genau eine verantwortliche Factory.
  - Prüfung: critical · Test
- [ ] Nichts verlangt von einer Subfactory, Worker, Modelle oder innere Schritte offenzulegen.
  - Prüfung: standard · Durchsicht des Formats
- [ ] Eine fehlende Meldung bleibt mit Zeitpunkt sichtbar. Bei Fristablauf wird nachgefragt. Erst eine bestätigte Übergabe mit beendetem Schreibrecht erlaubt die Neuvergabe. Eine verspätete Lieferung bleibt im Verlauf.
  - Prüfung: critical · Test mit verstummter Factory
- [ ] Eine Anmeldung oder Nachricht von außen gilt nie als Freigabe und startet auf dem Tablet nichts.
  - Prüfung: critical · Test
- [ ] Eine Subfactory kennt mehrere Repositorys mit Rolle und Recht. Ein Recht in einem gilt nie in einem anderen.
  - Prüfung: critical · Test
- [ ] Wird ein verknüpftes Repository aus der Liste entfernt, zeigt die Verbindung das als Wort. Kanal und laufende Arbeit bleiben unverändert.
  - Prüfung: critical · Test

## Comments

- 2027-01-01 · Aus dem Auftrag des Nutzers angelegt.
- 2027-01-01 · Vom späteren Entwurf zum Kern des Ziels geworden, zweiter Auftrag.
- 2027-01-01 · Neuer Wunsch des Nutzers, gemeldet vom Orchestrator: „Ich brauche in den Settings einen Abschnitt für das Repository Management. Hier kann ich Haupt Repo und Nebenrepos und ihren Zweck hinterlegen und konfigurieren. Dadurch können wir auch ein repo an eine factory verknüpfen“. Die Verbindung zeigt auf Einträge dieser Liste. Die Verknüpfung gibt kein Recht zum Schreiben. Fällt ein Eintrag weg, sagt die Verbindung das; laufende Arbeit und Kanal bleiben. Der Startprompt nennt die Adressen ausgeschrieben, denn eine Factory ohne Minimap kennt die Liste nicht.
- 2027-01-01 · Entschieden vom Nutzer, gemeldet vom Orchestrator: „eine factory muss aber mehrere repos kennen, ansonsten können wir unser aktuelles minimap szenario nicht nachbauen und ausführen.“ Mein Vorschlag, genau eines je Factory, ist damit verworfen.
