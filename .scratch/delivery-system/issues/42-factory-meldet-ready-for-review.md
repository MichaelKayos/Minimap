# 42: Die Factory meldet: bereit zur Review

**What to build:** Sind die Tickets eines Auftrags gebaut und geprüft, meldet sich die Factory einmal beim Nutzer und führt den PR bis zur Abnahme. Im Verbund mergt die Main-Factory mit dem Ja des Nutzers zum geprüften Commit.

**Type:** task

**Blocked by:** 28, 44

**Status:** needs-triage

Plan: [Vom Konto bis zur laufenden Factory](../specs/work-backlog-factory-reise.md)

**Anforderungen:** A6, A9, A14

Die ausführende Factory meldet den Stand über den Vertrag aus [44](44-uebergaben-zwischen-factories.md). Lokal verantwortet sie ihren eigenen Auftrag, im Verbund die übernommene Arbeit. [49](49-dieselben-uebergaben-lokal-und-zwischen-factories.md) vergleicht die Übergaben beider Betriebsarten. Der Mensch erhält das Ergebnis und das unabhängige Urteil zur selben Lieferung. Für den lokalen Betrieb gilt [19](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/issues/19-mergen-und-schliessen-durch-das-team.md).

## Abnahmekriterien

- [ ] Die Meldung kommt genau einmal pro geprüftem Stand, wenn für alle zugehörigen Tickets die Belege vorliegen. Sie führt zum lokalen Draft und gegebenenfalls zum veröffentlichten PR. Ein Neustart wiederholt sie nicht.
  - Prüfung: critical · Test
- [ ] Sie nennt in wenigen Sätzen, was gebaut wurde, was belegt ist, was offen ist und wie man es in höchstens fünf Minuten ausprobiert.
  - Prüfung: review · Nutzer prüft einen echten PR damit · manual
- [ ] Feedback aus der Review geht als Nacharbeit an denselben PR zurück. Danach meldet sich die Factory erneut.
  - Prüfung: critical · Test
- [ ] Ohne Abnahme und grüne Prüfungen zum selben Stand gibt es keinen Merge.
  - Prüfung: critical · Test mit veraltetem Prüfurteil
- [ ] Nach dem Merge stimmen Spalte und Status aller Tickets des PRs.
  - Prüfung: standard · Test

## Comments

- 2027-01-01 · Aus dem Auftrag des Nutzers angelegt.
- 2027-01-01 · R3 ist entschieden: Die Main-Factory mergt mit dem Ja des Nutzers.
