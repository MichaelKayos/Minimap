# 41: Eine Idee gebündelt an die Factory übergeben

**What to build:** Aus einem neuen Chat führt das Gespräch bis zur ausführbaren Arbeit. Die Factory übergibt das Ticket oder ein bewusst gebildetes Paket mit allen nötigen Unterlagen. Der Draft-PR bündelt die Lieferung.

**Type:** task

**Blocked by:** 37, 44

**Status:** needs-triage

Plan: [Vom Konto bis zur laufenden Factory](../specs/work-backlog-factory-reise.md)

**Anforderungen:** A5, A14

Den Weg bis zum Draft-PR gibt es im Plan [Von der Idee zum Backlog](../../remote-control/specs/idee-bis-pr.md); er wird erweitert, kein zweiter gebaut. Neu sind die Factory als Empfängerin und der vollständige Inhalt. Der [Projektstart](../../remote-control/specs/projektstart.md) führt in den Chat. [Der Weg in die Factory](../specs/work-backlog-factory-architektur.md#vom-projektchat-in-die-factory) bewahrt die ursprüngliche Eingangskennung.

Jedes eindeutige Anliegen bekommt sofort sein Ticket und den lokalen Draft. Die Übergabe zur Ausführung folgt erst nach der Klärung. Die Freigabe für einen gemeinsamen Kanal und die Veröffentlichung auf GitHub sind je Ticket getrennt zu entscheiden.

## Abnahmekriterien

- [ ] Ein neuer Chat genügt als Anfang. Das Gespräch nennt immer den nächsten Schritt bis zur Übergabe.
  - Prüfung: review · Nutzer führt eine eigene Idee bis zum Eingang · manual
- [ ] Der PR nennt alle entstandenen Dokumente, Epics, Features, Tickets, Artefakte, Designs und Konzepte. Was fehlt, steht vor der Übergabe da.
  - Prüfung: critical · Test mit vollständigem und unvollständigem Inhalt
- [ ] Übergeben lässt sich erst, wenn keine Frage offen ist und jedes Ticket prüfbare Kriterien hat.
  - Prüfung: critical · Test je Fall
- [ ] Doppeltes Übergeben oder ein Abbruch erzeugt keinen zweiten PR und keinen zweiten Eingang.
  - Prüfung: critical · Test
- [ ] Die Übergabe lässt sich zurücknehmen, bis die ausführende Factory sie bestätigt.
  - Prüfung: standard · Test

## Comments

- 2027-01-01 · Aus dem Auftrag des Nutzers angelegt.
