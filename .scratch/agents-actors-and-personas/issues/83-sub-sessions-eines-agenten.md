# 83: Sub-Sessions eines Agenten

**What to build:** Ein Agent startet über eine Operation eine Sub-Session als native Session; sie ist ein Eintrag im Session-Register mit ihrem Elternteil.

**Type:** task

**Blocked by:** 78

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 8 · Entscheidungen 30, 49, 90

**Anforderungen:** A19, A24

Den Namen der Operation legt das Ticket fest. Sub-Agenten im Programm des Herstellers zählt Minimap nicht (E90).

## Abnahmekriterien

- [ ] Die Tiefe ist ab Werk 1, das Profil erlaubt bis 3; darüber antwortet die Operation mit einem geschlossenen Grund.
  - Prüfung: standard · Test je Tiefe · manual
- [ ] Kosten und Schritte einer Sub-Session zählen auf die Grenze des Elternlaufs; je Agent laufen höchstens drei Sub-Sessions zugleich.
  - Prüfung: standard · Test mit erreichter Grenze · manual
- [ ] Für die Sub-Session gilt die kleinste Stufe der Kette (E90).
  - Prüfung: critical · Test: Eltern `control`, Auftraggeber `see`, Sub-Session `see` · manual
- [ ] Jede Sub-Session hat genau einen Schreiber; der Elternteil liest ihr Ergebnis und schreibt nicht in sie.
  - Prüfung: critical · Test: `session-busy` für den Elternteil · manual

## Comments
