# 89: Sessions schreiben: Import von außen

**What to build:** Ein Aufrufer mit `control` durchsucht freigegebene Quellen außerhalb der Umgebung, kopiert Einträge hinein und steuert den Import.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 88

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 114, 116, 146, 97, 107

**Anforderungen:** A2, A4, A11

Einträge (5): `outsideImport.scan`, `outsideImport.start`, `outsideImport.control`, `outsideImport.saveProfile`, `outsideImport.budget`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-sessions.md), Gruppe SS5. Der Import gehört fachlich zu Dateien (Hinweis H3 der Erhebung). Die Erteilung aus `outsideImport.select` gilt heute nur im Bereich des Fensters, das gewählt hat. Nur nach Name, Schema und Route eingeordnet: `outsideImport.scan`, `outsideImport.start`, `outsideImport.saveProfile`, `outsideImport.budget`.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation verlangt `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] `outsideImport.scan` und `outsideImport.start` hängen an der Erteilung aus `outsideImport.select` (`token`): Ohne gültige Erteilung antworten sie mit einem geschlossenen Grund, und kein Pfad außerhalb der Umgebung wird gelesen. Die Erteilung gibt nur der Mensch (91).
  - Prüfung: critical · Test ohne Erteilung und mit einer fremden Erteilung · manual
- [ ] `outsideImport.control` wird je Aktion eine Operation (E116): `cancel`, `undo`, `discard` und `removeProfile` mit `control`. `resume` erteilt die Quellen neu und ist nur für den Menschen; es bleibt bis 91 eine Route des Fensters.
  - Prüfung: critical · Test je Aktion und je Art von Aufrufer · manual
- [ ] `outsideImport.saveProfile` mit `global: true` wirkt auf das ganze Profil; das Tor nimmt es nur vom Besitzer an (A11). Ohne `global` genügt `control`.
  - Prüfung: critical · Test je Art von Aufrufer mit und ohne `global` · manual

## Comments
