---
stage: verify
---

# 10: Nach einem Absturz beim Löschen noch einmal zählen

**What to build:** Bevor das Aufräumen beim Start einen Rest `.loeschen-<Kennung>` entfernt, zählt es die Änderungen; gibt es welche oder ist der Stand unbekannt, bleibt der Ordner und erscheint als verwaist.

**Type:** task

**Status:** ready-for-agent

Anlass: [Retro zu PR #278](../../../docs/retros/pr-claude-sandbox-projekt-9ca4c4-ef5e7c0.md). Die Lücke ist dort beschrieben; der Code steht in `src/main/sandbox/remainders.ts`.

Entscheidung: Die Markierung hält fest, dass das Löschen feststeht (Zustimmung des Nutzers oder letztes Zählen ohne Änderung). Nur dann bringt der nächste Start einen Rest ohne Blick zu Ende. Sonst zählt er erst; bei Änderungen oder unbekanntem Stand kommt die Sandbox an ihren Platz zurück und steht als verwaist auf der Startseite.

## Abnahmekriterien

- [x] Endet die App zwischen dem Umbenennen und dem letzten Zählen, bleibt danach Gespeichertes erhalten
  - Prüfung: critical · Test bricht genau dort ab und startet neu · manual
  - Beleg: test · `tests/unit/main/sandbox/crash.test.ts`, Abbruch zwischen Umbenennen und letztem Zählen, grün · a33917061
- [x] Ein Rest, dessen Löschen der Nutzer bestätigt hatte, geht beim nächsten Start weiter ohne Rückfrage
  - Prüfung: standard · beide Wege im Test unterschieden · manual
  - Beleg: test · `crash.test.ts` und `remainders.test.ts`, mit und ohne `deletionSettledAt`, grün · a33917061
- [x] Der Abschnitt „Löschen ohne Rückfrage“ in `docs/sandbox-loeschen.md` nennt die Lücke nicht mehr
  - Prüfung: review · Text gegen Code · manual
  - Beleg: manuell · Abschnitte „Löschen ohne Rückfrage“ und „Aufräumen beim Start“ gegen den Code gelesen

## Comments

**Umgesetzt.** Die Markierung bekommt `deletionSettledAt` (`src/main/sandbox/settled.ts`): mit Zustimmung vor dem Umbenennen, ohne Rückfrage nach dem letzten Zählen, immer vor der ersten gelöschten Datei. Ein Rest ohne diesen Vermerk wird beim Start gezählt; nicht sicher Unverändertes kommt an seinen Platz zurück und steht im selben Lauf als verwaist da. Jedes stille Löschen und jedes Behalten nimmt zuerst einen alten Vermerk weg. Beim Zurücklegen ziehen die Worktrees jetzt vor der Sandbox um: Endet die App dazwischen, findet der nächste Start den Rest noch.

- Tests: `tests/unit/main/sandbox/crash.test.ts` (Abbruch genau an jedem Schritt, dann ein neuer Lauf auf denselben Ordnern), dazu `orphans.test.ts`.
- `docs/sandbox-loeschen.md` und die Folgen für `docs/sandbox-behalten.md` sind angepasst; ADR 0048 stimmt weiter.
- Von Hand offen: die App in der echten Umgebung beim Löschen hart beenden und neu starten.

**Nachtrag aus dem Review.** Zwei Lücken geschlossen:

- Eine leere Hülle `.loeschen-<Kennung>` geht nur noch, wenn keine Worktrees daneben liegen, die zu ihr gehören können. Vorher löschte der nächste Start sie ungezählt mit (Tests in `remainders.test.ts`).
- Findet das letzte Zählen eine Änderung und lässt sich die Sandbox nicht zurücklegen, behält sie ihre Markierung: Der nächste Start zählt und zeigt sie als verwaist. Vorher verschwand sie aus jeder Liste. Die Markierung geht nur noch, wenn ein geschriebener Vermerk nicht auszuschließen ist (Tests in `delete.test.ts`, `crash.test.ts`, `orphans.test.ts`).

Bekannt und nicht geändert: Ein Löschen mit Zustimmung, das auf ein so gescheitertes stilles Löschen wartet, meldet `outside-root`. Der Text dazu führt in die Irre, verloren geht nichts.
