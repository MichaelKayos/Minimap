# 71: Board lesen: Board, Konfiguration, Vorlagen und Projektkarte

**What to build:** Ein Aufrufer liest Board, Konfiguration, Vorlagen, Prüfverlauf und Projektkarte einer Umgebung ohne Fenster und beobachtet Board, Konfiguration, Vorlagen und Projektkarte als Strom.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, 67, 74

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 67, 76, 126, 146, 107

**Anforderungen:** A2, A4, A5

Einträge (10): `workflow.reviewHistory`, `workflow.show`, `workflow.config`, `workflow.checkRoot`, `workflow.ticketImage`, `workflow.templates`, `workflow.planTemplates`, `workflow.existing`, `projectMap.show`, `projectMap.plans`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-board-workflows.md), Gruppe B1. Präfix der Operationen: `board.*` (E146); die Namen legt das Ticket fest. In keiner Gruppe steht `workflow.createTicket`: Das Anlegen baut 67, die Angaben eines Bugs ergänzt 72.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen; keine Antwort enthält ein Geheimnis (Schlüssel, Token).
  - Prüfung: standard · Test je Art von Aufrufer und Stufe · manual
- [ ] Was heute nur als Ereignis antwortet, antwortet als Ergebnis oder als Strom mit Momentaufnahme; ein Paar aus Beobachten und Abbestellen wird ein Strom.
  - Prüfung: standard · Test je betroffener Operation · manual
- [ ] `workflow.show` wird ein Strom: Momentaufnahme und Änderungen ersetzen `workflow.snapshot`. `workflow.config` und `workflow.templates` liefern ihre Änderungen ebenso als Strom statt als `configChanged` und `templatesChanged`. Das Lesen des Boards als Ergebnis baut 67 und bleibt.
  - Prüfung: standard · Test je Strom: Momentaufnahme, Änderung nach einem Schreiben, Abmelden · manual
- [ ] Der Wächter des Basisordners, das Beobachten der Vorlagen und die Ansicht der Projektkarte gehören zur Umgebung, nicht zu einem Fenster. `projectMap.hide` wird das Abmelden vom Strom von `projectMap.show` (E126).
  - Prüfung: critical · Test: zwei Abonnenten, einer meldet sich ab, der andere bekommt weiter Änderungen; nach dem Ende der Umgebung bleibt kein Wächter · manual
- [ ] `workflow.ticketImage` antwortet mit Bytes und Medientyp aus 74, nicht mit einer Adresse; `workflow.releaseTicketImage` bleibt beim Fenster.
  - Prüfung: standard · Test: gleiche Bytes wie die Datei; Gründe `missing`, `refused`, `tooLarge` · manual
- [ ] Der Strom des Boards nennt am Feature „Ohne Feature“ die Marke `withoutFeature`. Der Dienst der Releases (`src/main/releases/releases.ts`, heute über `board.watch.onSnapshot`) erfährt einen Wechsel des Basisordners von der Umgebung, auch ohne Fenster.
  - Prüfung: critical · Test: Marke im Strom; Test: Der Basisordner wechselt ohne Fenster, der Zuhörer erfährt ihn · manual

## Comments

- 2026-12-25 (Einordnung von #284): Letztes Kriterium neu. Der Dienst der Releases beobachtet `<Basisordner>/releases/plan/` und hört einen Wechsel des Basisordners nur über den Stand eines Fensters. [releases/14](../../releases/issues/14-releases-lesen-im-katalog.md) wartet darum auf dieses Ticket. Die sechs Zeilen der Releases gehören nicht in diese Gruppe.
