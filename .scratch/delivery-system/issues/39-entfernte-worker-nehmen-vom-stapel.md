# 39: Entfernte Worker nehmen selbst vom Stapel

**What to build:** Ein Worker außerhalb dieses Rechners meldet sich bei der Factory an, ruft den nächsten zulässigen Schritt ab und liefert den Stand im zugewiesenen Workspace zurück. Die zuständige Factory verantwortet den Branch.

**Type:** task

**Blocked by:** 13, 37

**Status:** needs-triage

Plan: [Vom Konto bis zur laufenden Factory](../specs/work-backlog-factory-reise.md)

**Anforderungen:** A3

So arbeitet das heutige Team schon von Hand: über den Git-Kanal und die Auftragsliste. Der Anspruch über den Branch ist auch in [always-on-agents/23](../../always-on-agents/spec.md) geplant; es soll nur eine Regel geben. Den Anschluss des Kanals führen [27](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/issues/27-inbox-liest-den-kanal.md) bis [30](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/issues/30-lokale-session-nimmt-teil.md).

Ganze Factories verbindet [40](40-subfactories.md). Hier geht es um einzelne Worker einer Factory.

## Abnahmekriterien

- [ ] Greifen ein lokaler und ein entfernter Worker zugleich nach demselben Ticket, bekommt es genau einer. Der andere nimmt das nächste.
  - Prüfung: critical · Test gegen echtes Git mit zwei Klonen
- [ ] Meldet sich ein Worker nicht mehr, sind Zeitpunkt und offener Anspruch sichtbar. Eine Frist löst eine Klärung aus. Ein neuer Schreiber wartet auf den Nachweis, dass das bisherige Schreibrecht beendet ist.
  - Prüfung: critical · Test mit verstummtem Worker und später Lieferung
- [ ] Eine Nachricht von außen gilt nie als Freigabe und startet lokal nichts.
  - Prüfung: critical · Test
- [ ] Zugangsdaten und private Pfade gelangen nicht in den Kanal.
  - Prüfung: critical · Test mit erkennbaren Platzhaltern
- [ ] Ohne Netz kann unabhängige lokale Arbeit weiterlaufen. Bei ungeklärtem Anspruch wartet der betroffene Auftrag.
  - Prüfung: standard · Test

## Comments

- 2027-01-01 · Aus dem Auftrag des Nutzers angelegt.
- 2027-01-01 · Nach dem zweiten Auftrag später: Der 1. Release braucht es nicht, siehe [damalige Reihenfolge](https://github.com/Luis85/Minimap-Fork/blob/b407163dfeded2b20c93966fb2a889c228e5f407/.scratch/delivery-system/specs/work-backlog-factory-reise.md#reihenfolge).
- 2027-01-01 · [R8](../specs/work-backlog-factory-reise.md#entscheidungen) · Ein einzelner entfernter Worker ist eine zusätzliche Besetzung innerhalb einer Factory. Die gemeinsame Übergabe setzt ihn nicht voraus.
