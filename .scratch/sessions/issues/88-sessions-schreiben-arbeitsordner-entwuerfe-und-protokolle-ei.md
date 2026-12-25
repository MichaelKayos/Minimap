# 88: Sessions schreiben: Arbeitsordner, Entwürfe und Protokolle einer Session

**What to build:** Ein Aufrufer mit `control` ändert Dateien und Git-Stand im Arbeitsordner einer Session, legt Worktrees für einen Start an, speichert Entwürfe und gibt den Platz der Lauf-Protokolle frei.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 87

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 114, 116, 146, 97, 107, 267, 278

**Anforderungen:** A2, A4, A11

Einträge (9): `native.saveTransfer`, `native.saveDraft`, `native.saveHistory`, `native.changeFile`, `native.gitAction`, `newSession.packageWorktree`, `newSession.provision`, `newSession.resetChoices`, `harnessDetails.storage`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-sessions.md), Gruppe SS4. `newSession.packageWorktree` und `newSession.provision` gehören fachlich zu Worktrees, `native.changeFile` und `native.gitAction` zu Git (Hinweis H3 der Erhebung); `push` und `create` von `native.gitAction` wirken nach außen. `newSession.provision` lässt sich wie ein Start abbrechen. `native.saveHistory` ist nach der Tabelle eine Operation; die Erhebung empfiehlt, den Eintrag zu streichen, wenn der Kern das gescheiterte Speichern selbst wiederholt. `native.saveDraft` und `native.saveTransfer` stehen nach der Erhebung hier (Hinweis H1); A2 nennt Entwürfe als fensterprivat, E122 dazu aber nur die Entwürfe von Vorschau und Inbox-Chat. Nur nach Name, Schema und Route eingeordnet: `native.saveHistory`, `native.changeFile`, `native.gitAction`, `newSession.packageWorktree`, `newSession.provision`.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Lesende Operationen verlangen die Stufe der Tabelle, schreibende `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer und Stufe; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] `native.gitAction` verlangt für jede Aktion `confirmed: true` als Pflichtfeld, `control` genügt (E116). `native.changeFile` (`stage`, `unstage`, `revert`) wirkt nur auf Dateien im Arbeitsordner der Session. Ohne das Feld oder mit einem Pfad außerhalb antworten sie mit einem geschlossenen Grund.
  - Prüfung: critical · Test ohne `confirmed`; Test mit einem Pfad nach außen · manual
- [ ] `native.saveDraft` und `native.saveTransfer` schreiben nur gegen die erwartete Fassung (`previous`), sonst `busy`; `native.saveTransfer` bekommt diesen Schutz neu.
  - Prüfung: critical · Test mit zwei Schreibern auf denselben Entwurf · manual
- [ ] `harnessDetails.storage` wird geteilt: Die Vorschau (`confirm: null`) liest ab `see`, das Löschen der Protokolle verlangt `control`. Die Einstellung `harnessRules` schreibt die Operation nicht: Der Teil wirkt auf das Profil und bleibt eine Route des Fensters, bis `settings.set` (app-rahmen/122) ihn schreibt.
  - Prüfung: critical · Test je Teil und je Art von Aufrufer; Test: die Operation ändert `harnessRules` nicht · manual
- [ ] Für jeden anderen Aufrufer als `owner` gehen `native.changeFile`, `native.gitAction`, `newSession.packageWorktree` und `newSession.provision` durch die Regel zu Minimaps Datenordner (agenten-zugriff/65; E267, E278): Was dort eine Datei vormerken, zurücknehmen, verwerfen, committen oder daraus kopieren würde, antwortet mit einem geschlossenen Grund oder lässt sie beim Kopieren weg. Dateien und Index bleiben unverändert.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: je Operation eine Zeile mit Probe, `native.changeFile` je Aktion; Vergleich von Datenordner und Index vorher und nachher · manual

## Comments

- 2026-12-25 (Art-Director, E278): Letztes Kriterium neu (PLAN79-8). Was vorher galt und was jetzt gilt, steht in [agenten-zugriff/65](../../agenten-zugriff/issues/65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md). Es liegt über agenten-zugriff/54 vor diesem Ticket.
