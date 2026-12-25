# 109: Arbeitsstände schreiben: Quellen, Ableitungen, Fortsetzung und Fakten

**What to build:** Ein Aufrufer mit `control` verknüpft einen Stand als Quelle einer Session, erstellt und redigiert Ableitungen, bindet Text an einen neuen Chat und beantwortet Vorgemerktes und Abschlussvorschläge.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 108

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 120, 146, 97, 107

**Anforderungen:** A2, A4, A11

Einträge (10): `workContextSources.link`, `workContextSources.choose`, `workContextDerivations.overview`, `workContextDerivations.redact`, `workContextDerivations.discard`, `workContextContinuations.bind`, `workContextContinuations.drop`, `workContextEvents.refresh`, `workContextEvents.settleHeld`, `workContextEvents.answerClosing`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-arbeitsstaende.md), Gruppe WS3. Die Erhebung ordnet die Einträge nach Name, Kommentar und Route ein, nicht nach dem Dienst `src/main/work-contexts/`; das Kriterium „am Dienst bestätigt“ trägt hier die ganze Einordnung. Von `workContextEvents.answerClosing` ändert nur `complete` den Zustand.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation verlangt `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] Ein `minimap-agent` wird von jeder Operation der Gruppe mit einem geschlossenen Grund abgewiesen (106, E120); `external` handelt als Nutzer mit seiner Stufe.
  - Prüfung: critical · Test je Operation mit `minimap-agent` und mit `external` · manual
- [ ] `workContextSources.link` und `workContextSources.choose` übermitteln nichts und geben nichts frei; die Freigabe einer Quelle und ihr Widerruf bleiben beim Menschen (111). `workContextDerivations.overview` und `workContextEvents.refresh` laufen ohne Anbieter und ohne Lauf zum Modell.
  - Prüfung: critical · Test: Rechte vor und nach `link` und `choose` gleich; Test zählt die Aufrufe am Fake-Anbieter · manual
- [ ] `workContextContinuations.bind` sendet nichts: Den Text liefert der Aufrufer, und erst der nächste Auftrag des neuen Chats nimmt die Übergabe mit. Die Freigabe einer Ableitung (`workContextDerivations.release`) baut 112.
  - Prüfung: standard · Test: nach `bind` kein Lauf; nach dem nächsten Auftrag ist die Bindung verwendet · manual

## Comments
