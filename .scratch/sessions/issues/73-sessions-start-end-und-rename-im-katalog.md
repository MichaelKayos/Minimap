# 73: `sessions.start`, `end` und `rename` im Katalog

**What to build:** Drei Operationen, mit denen ein Aufrufer mit `control` eine Session startet, beendet und umbenennt, auch ohne Fenster.

**Type:** task

**Blocked by:** 72, 71, agenten-zugriff/47, agenten-zugriff/65

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 5 · Entscheidungen 75, 92, 100, 117, 177, 222, 236, 267, 278

**Anforderungen:** A2, A4, A11, A24



**Schmale Nachprüfung von Schritt 11 (25. Dezember 2026):** Kriterium 1 nennt jetzt, woher die drei Eingaben heute kommen, und was für `source` gilt ([Bericht](../../architecture/research/einordnung/q-nachpruefung-http-remote-control.md), N7).

## Abnahmekriterien

- [ ] `sessions.start` startet eine Terminal-Session (Anbieter, Ordner, erster Prompt als Argument, wie der Autopilot heute) oder eine native Session und antwortet mit der Kennung; Stufe `control`. `sessions.start` nimmt dazu drei Eingaben, die für jeden Aufrufer mit `control` gelten (E222, E236): einen neuen Worktree als Arbeitsordner; den Bezug auf einen Pull Request (die Session startet in dessen Worktree und ist mit ihm verknüpft); und `source` für „In neuem Chat fortsetzen“ (der Kern liest den Verlauf der genannten Session und stellt ihn der neuen als ersten Auftrag zu). `source` beginnt eine neue Session; das Fortsetzen einer Session über ihre Kennung (E114, 85) ist etwas anderes. Die Quelle muss aus der Umgebung der neuen Session kommen; sonst und bei leerem, zu großem oder fehlendem Verlauf antwortet die Operation mit einem geschlossenen Grund und startet nichts. Heute tragen das Fenster (`sessions.handover` in `src/main/ipc/routes/sessions.ts`, der neue Worktree in `new-session.ts`) und der Weg des Handys (`src/main/remote-control/session-start.ts`, `continuation.ts`) die drei getrennt; die Operation nutzt `sessionHandover` (`src/main/sessions/session-handover.ts`) wieder.
  - Prüfung: standard · Test mit Fakes der Anbieter; Test je Eingabe: mit `control` startet die Session im neuen Worktree, im Worktree des Pull Requests mit Verknüpfung und mit dem Verlauf der Quelle als erstem Auftrag; ohne `control` weist das Tor ab; Test: Eine Quelle aus einer anderen Umgebung und eine ohne Verlauf werden mit einem geschlossenen Grund abgewiesen · manual
- [ ] `sessions.end` beendet eine Session, die Minimap hält; für `holder: 'external'` antwortet sie mit einem geschlossenen Grund. `sessions.rename` verlangt `control`.
  - Prüfung: standard · Test je Fall · manual
- [ ] Kein Weg schreibt in eine laufende Terminal-Session: Für `minimap-agent` und `external` antwortet jeder Versuch mit `not-owner` (E92).
  - Prüfung: critical · Test je Art von Aufrufer · manual
- [ ] Spricht das Konto gegen einen Start (mehrere-konten/04), antwortet `sessions.start` mit demselben geschlossenen Grund wie das Fenster.
  - Prüfung: review · Test mit einem gesperrten Konto · manual
- [ ] Ohne Fenster: starten, in der Liste sehen, beenden. Für Anbieter mit direktem Start (`strategy: 'direct'`, heute Codex und Gemini) antwortet `sessions.start` ohne Fenster mit `no-window`, bis 79 gebaut ist (E117).
  - Prüfung: standard · E2E gegen `minimap serve`; Test: direkter Anbieter ohne Fenster antwortet `no-window`; die betroffenen E2E-Journeys · manual
- [ ] Für jeden anderen Aufrufer als `owner` geht `sessions.start` durch die Regel zu Minimaps Datenordner (agenten-zugriff/65; E267, E278): Der neue Worktree bekommt über `.worktreeinclude` keine Datei daraus, auch nicht bei einem Start aus dem Fenster (die Regel steht in `copyIncluded` und kommt mit agenten-zugriff/65); die übrigen kopiert es.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: Zeile mit Probe; Test: `.worktreeinclude` nennt ein ignoriertes Whiteboard, im Worktree entsteht keine Kopie · manual

## Comments

- 2026-12-25 (E278): Letztes Kriterium neu. Der Start bereitet einen Worktree mit derselben Kopie vor wie `git.prepareWorktree` (`prepare` in `src/main/sessions/new-session.ts`; PLAN79-9). agenten-zugriff/65 ist eigener Blocker, weil dieses Ticket nicht an agenten-zugriff/54 hängt.
- 2026-12-25 (EIN284-1): Letztes Kriterium geschärft: Die Regel sitzt an der Kopie selbst, nicht an der Operation, weil auch der Autopilot die Vorbereitung ohne Operation ruft. Ein Worktree gehört dem Agenten, der darin startet; darum gilt sie auch für das Fenster. Der Rest bleibt.
