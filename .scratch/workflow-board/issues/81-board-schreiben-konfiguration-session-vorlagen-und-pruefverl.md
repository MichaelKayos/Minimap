# 81: Board schreiben: Konfiguration, Session-Vorlagen und Prüfverlauf

**What to build:** Ein Aufrufer mit `control` speichert die Konfiguration des Boards, legt sie im Repository ab, schreibt und löscht Session-Vorlagen, legt die eingebauten Vorlagen an und schaltet das Führen des Prüfverlaufs, ohne Fenster.

**Type:** task

**Blocked by:** agenten-zugriff/54, 80

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 76, 132, 135, 146, 107

**Anforderungen:** A2, A4, A11

Einträge (6): `workflow.setReviewHistory`, `workflow.saveConfig`, `workflow.storeConfigInRepo`, `workflow.saveTemplate`, `workflow.deleteTemplate`, `workflow.seedTemplates`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-board-workflows.md), Gruppe B4. Präfix der Operationen: `board.*` (E146). Abweichung von der Erhebung: `workflow.setIndependentReview` steht in 86, weil der Schalter Rechte trägt (E132, E88). `workflow.setReviewHistory` und die lokale Konfiguration des Boards wandern später in die Einstellungsschicht (A14, E135); bis dahin bleiben sie eigene Operationen.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation verlangt `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] `workflow.saveConfig` schreibt nur über den gelesenen Stand und antwortet sonst mit einem geschlossenen Grund; `workflow.storeConfigInRepo` lässt eine vorhandene `.minimap/workflow.json` stehen.
  - Prüfung: critical · Test mit veraltetem Stand; Test mit vorhandener Datei · manual
- [ ] Eine Session-Vorlage mit Ablage im Profil (`origin`) schreibt und löscht nur `owner`, weil sie in jedem Ordner wirkt (A11); im Projekt (`.minimap/templates/`) genügt `control`.
  - Prüfung: critical · Test je Ablage und je Art von Aufrufer · manual
- [ ] Jedes Schreiben erscheint in den Strömen für Konfiguration und Vorlagen aus 71, für jeden Abonnenten der Umgebung.
  - Prüfung: standard · Test: Schreiben über die CLI, Änderung im Strom · manual

## Comments
