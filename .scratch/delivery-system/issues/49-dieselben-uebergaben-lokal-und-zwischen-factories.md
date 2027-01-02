# 49: Dieselben Übergaben lokal und zwischen Factories

**What to build:** Beschreibe an einem Auftrag, wie die lokale Factory und die Main-Factory mit Subfactories Arbeit übergeben, die Verantwortung übernehmen, Fragen beantworten und Ergebnisse melden. In beiden Fällen muss der Mensch denselben Auftrag wiederfinden.

**Type:** task

**Blocked by:** 44

**Status:** needs-triage

Plan: [Vom Konto bis zur laufenden Factory](../specs/work-backlog-factory-reise.md)

**Anforderungen:** A3, A8, A9, A14

Der Kanalvertrag und seine Prüfbelege stehen in [44](44-uebergaben-zwischen-factories.md). Der [gemeinsame Entwurf](../specs/work-backlog-factory-uebergaben.md) beschreibt die vier Vorgänge und die [Gegenproben](../specs/work-backlog-factory-uebergaben.md#ein-nachweis-je-auftrag). Lokal kann eine Factory beide Rollen ausüben. Im Verbund nutzen externe Sessions das Kanalformat aus [25](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/issues/25-kanalformat-als-vertrag.md). Das Format und die fachliche Zuständigkeit sind getrennt zu prüfen.

Der [Entwurf für die Vergabe](../specs/work-backlog-factory-anspruch.md) konkretisiert die [Reihenfolge aus PR 43](https://github.com/Luis85/Minimap-Fork/blob/fe52c16a1bee00bd8a5d07f5892477077e4739f6/.scratch/remote-control/specs/factory-am-handy.md). Ein Paket bindet alle seine Tickets. Die [Vorprüfung](../specs/work-backlog-factory-anspruch-pruefung.md) trennt die Nachweise zum vorhandenen Kanal aus [PR 50](https://github.com/Luis85/Minimap-Fork/blob/543a9e01b4a6c073b055a103fc4c0b3f91611e23/.scratch/delivery-system/issues/44-uebergaben-zwischen-factories.md) von den offenen Kriterien der Produktfunktion.

## Abnahmekriterien

- [ ] Derselbe CSV-Auftrag durchläuft lokal und im Verbund dieselben vier Übergaben. Die lokalen Schritte funktionieren ohne Netz, die Main-Factory startet im Verbund keinen Worker.
  - Prüfung: review · Q17 vor der Vergabe, Q18 danach und die Meldung zu E1 in beiden Varianten vergleichen · manual
- [ ] Bei gleichzeitigem Zugriff, verlorener Bestätigung oder Neustart gibt es höchstens eine zuständige Factory. Ein Wechsel der Betriebsart gibt laufende Arbeit nicht frei.
  - Prüfung: critical · Zwei konkurrierende Übernahmen, ausbleibende Antwort, anschließend eine verspätete Meldung zur alten Vergabe · manual
- [ ] Ist nur die Main-Factory offline, dürfen A und B freigegebene Arbeit abrufen. Ist auch der gemeinsame Kanal unerreichbar, warten neue Einsätze. Die Rückkehr der Leitung erzeugt keine doppelten Starts oder Fragen.
  - Prüfung: critical · Paket 17 und 18, Einzelauftrag 9, Q18 und Wiederverbindung in beiden Reihenfolgen · manual
- [ ] Ein Anspruch bindet das ganze Paket. Ein alter Autopilot, ein lokaler Starter oder ein zweiter Klon derselben Factory kann keinen parallelen Einsatz auslösen.
  - Prüfung: critical · Einzelanspruch auf das zweite Ticket, Rücknahme, ungewisser Start und verspätete Lieferung nach bestätigter Rückgabe · manual
- [ ] Jede Factory schreibt nur ihr eigenes Journal. Andere sehen die freigegebenen Verweise und nur Inhalte, für die sie Leserecht haben.
  - Prüfung: standard · Test

## Comments

- 2027-01-01 · [R8](../specs/work-backlog-factory-reise.md#entscheidungen) · Lokal und im Verbund sind dieselben vier Übergaben zu prüfen. Die Umsetzung bleibt offen.
- 2027-01-02 · [R7](../specs/work-backlog-factory-reise.md#entscheidungen) · Freigegebene Arbeit läuft bei geschlossener Main-Factory weiter. [Gegenproben](../specs/work-backlog-factory-anspruch-pruefung.md) festgehalten. Der Entwurf erteilt keine Startrechte.
- 2027-01-02 · Die offenen Kriterien für beide Betriebsarten und die Leserechte am Journal stehen hier zur Klärung. Ticket 44 behält seinen Prüfstand. Der Bau ist nicht freigegeben.
