# 65: Inbox, nur der Mensch: Zugriffe entscheiden und Rollen freigeben

**What to build:** Nur der Mensch vertraut einem Agenten, erteilt und entzieht Zugriffe auf die Inbox und gibt die geänderte Rolle eines Agenten frei; das Fenster ruft dafür durch das Tor.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/44, workflow-board/68, 64

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 116, 125, 97, 107, 233

**Anforderungen:** A2, A4, A23

Einträge (2): `inboxAccess.decide`, `inbox.reviewRoles`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-inbox.md), Gruppe I4. Aus I4 der Tabelle bleiben hier nur die zwei Einträge „nur Mensch“; die übrigen sind fensterprivat (E122), entfallen (E125) oder stehen in 63 und 64. Das Ticket ändert nicht, was Zugriff und Rolle der Inbox bedeuten; wie sie sich zur Aktivierung eines Agenten (E102) verhalten, sagt der Plan nicht.

**Wartet auf:** Pull Request #352 in `main` (E143)

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation trägt das Merkmal „nur der Mensch“: Das Tor nimmt sie nur von `owner` an und weist jeden anderen Aufrufer ab, auch mit `control`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer · manual
- [ ] `inbox.reviewRoles` wird geteilt (E116): Die Unterschiede der Rollen liest eine eigene Operation ab `see`; sie ist die einzige Operation dieses Tickets ohne das Merkmal. Die Freigabe (`decision`) trägt es. Die Freigabe ist der einzige Weg, der die Rolle setzt, und sie setzt den Wert, den der Kern rechnet; `settings.set` schreibt die Rolle nicht (E233).
  - Prüfung: critical · Test je Art von Aufrufer für beide Operationen; Test: `settings.set` auf die Rolle wird abgewiesen · manual
- [ ] `inboxAccess.decide` wird je Art eine Operation (`trust`, `once`, `always`, `reject`, `revoke`), jede mit dem Merkmal.
  - Prüfung: critical · Test je Art und je Art von Aufrufer · manual
- [ ] Eine Änderung der Rolle im Repository ersetzt die freigegebene Rolle nicht von selbst: Bis zur Freigabe durch den Menschen gilt die zuletzt freigegebene.
  - Prüfung: critical · Test: Rolle in `.minimap/agents/` ändern, ohne Freigabe bleibt die alte wirksam · manual

## Comments
