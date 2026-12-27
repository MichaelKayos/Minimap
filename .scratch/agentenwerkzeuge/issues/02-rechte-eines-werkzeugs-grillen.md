# 02: Wie kommt ein von einem Agenten gebautes Werkzeug in den Katalog?

**What to build:** Grilling: Auf welchem Weg kommt ein Werkzeug, das ein Agent als deklarative Daten gebaut hat, in den Katalog der Agenten-API, sodass andere Agenten es nutzen können?

**Type:** grilling

**Blocked by:** 01

**Status:** ready-for-human — später

[Spec](../spec.md) · [ADR 0034](../../../docs/adr/0034-agenten-api-nach-anwendungsfaellen.md) · [ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md) · [Minimap-Agenten](../../agents-actors-and-personas/specs/minimap-agenten.md) · [agenten-zugriff/24](../../agenten-zugriff/issues/24-operationen-aus-kern-erweiterungen.md)

## Was schon feststeht

Aus Entscheidungen zu verwandten Dingen übertragen, im Grilling nur noch zu bestätigen:

- **Anlegen:** Ein Agent legt nichts selbst an. Er macht einen Vorschlag mit Diff (M7, dort für Profil, Baum und neue Agenten).
- **Freigabe:** Ein Werkzeug aus Projektdateien ist untätig, bis der Nutzer es auf diesem Rechner für eine Revision aktiviert (M10, dort für Agenten).
- **Vertrauen:** Es gilt für einen Inhalts-Hash; ein geänderter Inhalt fragt erneut ([ADR 0021](../../../docs/adr/0021-eine-plugin-api-fuer-kern-und-nutzer.md), dort für Erweiterungen aus einem Repository).
- **Rechte:** Ein Werkzeug gibt nie mehr, als der Aufrufer nach seiner Stufe darf. Skills, die Minimap erzeugt, enthalten kein `allowed-tools` ([ADR 0035](../../../docs/adr/0035-eigene-skill-ordner-fuer-workflows.md)).

- **Bestätigt am 24. Dezember 2026** ([Zielarchitektur](../../architecture/specs/zielarchitektur.md) E29, Nutzer): „Anlegen“ und „Freigabe“ gelten für Werkzeuge, die ein Agent schreibt; ein solches Werkzeug läuft mit Rechten wie eine Nutzer-Erweiterung. „Vertrauen“ und „Rechte“ sind noch zu bestätigen.
- **Geändert am 24. Dezember 2026** ([Zielarchitektur](../../architecture/specs/zielarchitektur.md) E52, Nutzer): Ein Agent darf für ein Werkzeug auch Code schreiben, nicht nur deklarative Daten. Wo der Code läuft und was er darf, regeln dort E55 bis E61: Aktivierung je Inhalt, eigener Prozess je Aufruf, JavaScript oder TypeScript mit der Laufzeit der App, keine Pakete von außen, zuerst nur für den Agenten, der es schrieb.

Es fehlt der Weg selbst: Auch Erweiterungen von Nutzern können heute keine Operationen beitragen. agenten-zugriff/24 plant das nur für Kern-Erweiterungen.

## Abnahmekriterien

- [ ] Der Weg in den Katalog ist entschieden, mit Grund: als Beitrag einer Nutzer-Erweiterung, als eigene Datei mit deklarativen Daten oder gar nicht. Der Ort des Werkzeugs (Projekt oder Nutzerdaten) folgt daraus.
  - Prüfung: critical · Nutzer bestätigt · manual
- [ ] Die vier Punkte unter „Was schon feststeht“ sind für Werkzeuge bestätigt oder geändert, und der Status eines Werkzeugs steht als Wort fest.
  - Prüfung: critical · Nutzer bestätigt jeden Punkt · manual

## Comments

- 2026-12-19, Eingabe aus dem Spike [01](01-spike-deklaratives-werkzeug.md): Der Nutzer hat entschieden, `--safe-mode` für native Sessions mit Werkzeugen aufzugeben (Rechte über `--settings` mit `permissions.allow`). Das ist gesetzt und nicht mehr Gegenstand dieses Grillings; Umsetzung und Sicherheitsprüfung stehen in [04](04-werkzeuge-in-nativen-sessions-ohne-safe-mode.md). Für die Fragen hier heißt das: Ein Werkzeug erreicht eine native Session ohne den Schutz von `--safe-mode`, die Schnittmenge der Rechte im Gateway trägt also mehr Last.
- 2026-12-20, Triage: `ready-for-human`, später, vor [03](03-werkzeugregister.md) und [04](04-werkzeuge-in-nativen-sessions-ohne-safe-mode.md). Das Grilling braucht den Nutzer; der Spike 01 ist geschlossen.
- 2026-12-20 · Bezug: agenten-zugriff (#280): Das Recht des Aufrufers ist seine Stufe aus ADR 0034 (Aus, Ansicht, Sehen, Steuern; Freigaben je Agent oder Client und Umgebung, `src/shared/agent-api/access.ts`). Die Schnittmenge rechnet damit, statt ein zweites Rechtemodell für Aufrufer einzuführen.
- 2026-12-23, Entscheidung des Nutzers: Agenten sollen weiterhin eigene Werkzeuge als deklarative Daten bauen können, aber nur als eine offene Frage. Das Ticket hieß vorher „Rechte eines Werkzeugs grillen“ und ist auf den Weg in den Katalog gekürzt. Die alten Kriterien zu Anlegen, Freigabe, Ort und `allowed-tools` sind in „Was schon feststeht“ und Kriterium 1 aufgegangen; diese Übertragung ist abgeleitet, nicht entschieden. [03](03-werkzeugregister.md) und [04](04-werkzeuge-in-nativen-sessions-ohne-safe-mode.md) hängen nicht mehr an diesem Ticket, sie entfallen.
