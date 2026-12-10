---
sessions: ["4d6a0861-b200-4bba-8987-942177baf93a"]
---

# 56: Feature Backlog bleibt beim ersten Öffnen leer statt „Features werden gelesen …“ zu zeigen

**What to build:** Beim ersten Öffnen des Feature Backlogs steht einige Sekunden nur die Überschrift „Feature Backlog“, darunter nichts, ohne Hinweis, dass gelesen wird.

**Type:** bug

**Status:** ready-for-agent

## Was passiert

Beim ersten Öffnen des Feature Backlogs steht einige Sekunden nur die Überschrift „Feature Backlog“, darunter nichts, ohne Hinweis, dass gelesen wird.

## Was passieren sollte

Vom Klick auf den Reiter „Feature Backlog“ bis die Liste steht, zeigt der Inhalt „Features werden gelesen …“ mit dem Kreis (`LoadingNotice`, Text `t.workflow.features.loading`), mittig im leeren Inhalt statt als kleine Zeile oben links. Der Hinweis erscheint erst nach 300 ms; kommt der Stand früher, blitzt er nicht auf.

## Schritte zum Nachstellen

1. `npm run dev`, dieses Repo als Umgebung öffnen (18 Bereiche, etwa 545 Tickets).
2. Gleich danach in der Seitenleiste „Feature Backlog“ öffnen.
3. Einige Sekunden: Überschrift „Feature Backlog“ ohne Meta-Zeile (Ordner und Zahlen), darunter leer.

## Abnahmekriterien

- [ ] Ein Test stellt den Zustand des Fehlers nach (erstes Öffnen, noch kein Stand) und prüft, dass nach 300 ms der Hinweis mittig im Inhalt steht; er scheitert vor der Behebung und läuft danach grün.
- [ ] Die Ursache steht unter `## Comments` (siehe Befund dort); ergibt das Nachstellen, dass der Hinweis heute erscheint und nur übersehen wurde, ist das die Ursache.
- [ ] Die Schritte zum Nachstellen zeigen den Fehler nicht mehr: Ab 300 ms nach dem Öffnen bis zur Liste steht der Hinweis durchgehend, auch während das Seitenmodul lädt.
- [ ] Der Hinweis ist derselbe Baustein `LoadingNotice` mit dem bestehenden Text „Features werden gelesen …“ / „Reading features …“; kein neuer Text, keine erklärende Zeile. Mittig nur auf dieser Seite; die anderen Verwendungen von `LoadingNotice` bleiben unverändert.
- [ ] Liegt der Stand vor Ablauf der 300 ms vor, erscheint der Hinweis nicht; ein Test prüft beide Fälle (Stand vor und nach 300 ms).
- [ ] `WorkflowView` bleibt außerhalb des Einstiegs; `npm run budget` grün.

## Comments

- 2026-12-10, Triage. Typ von `task` auf `bug`: Die Ladeanzeige gibt es seit `cab67562`, sie erscheint beim Nutzer aber nicht. Rückfragen an den Nutzer: Der Hauptbereich zeigt den Kopf, darunter nichts; im Kopf nur die Überschrift, ohne Meta-Zeile (also noch kein Stand); nur beim ersten Öffnen nach dem Start, danach sofort da; gesehen unter `npm run dev`, einige Sekunden. Entscheidungen: Falls der Hinweis nur übersehen wurde, wird er deutlicher (mittig, gleicher Baustein und Text), keine Platzhalter-Karten. Er erscheint nach 300 ms (die App hatte dafür noch keinen Wert).
- Befund aus dem Code (Stand `fadd72cc`), nicht nachgestellt; zuerst nachstellen (`/diagnosing-bugs`):
  - `FeatureList.vue:321` zeigt `LoadingNotice`, solange `board.snapshot` fehlt; `FeatureList.test.ts:190` prüft das. Nach Code müsste der Hinweis dastehen. Die Überschrift „Feature Backlog“ zeigt nur `FeatureList.vue:260` (die Titelleiste nicht), die Seite war also schon gerendert.
  - Kandidaten: (a) Der Hinweis wird gerendert, ist aber als kleine graue Zeile oben links nicht zu erkennen. (b) Etwas zwischen Kopf und `.body` verhindert ihn (Stil, Bedingung, Reihenfolge des Renderns). (c) Das Seitenmodul lädt verzögert (`MainPages.vue:23`, `defineAsyncComponent` ohne Platzhalter), unter `npm run dev` spürbar; erklärt allein nicht, warum die Überschrift schon steht. Für (c) bieten `loadingComponent` und `delay` von `defineAsyncComponent` die 300 ms.
  - Gelesen wird ab dem Öffnen der Umgebung (`use-environment-followers.ts`, `follow` in `stores/workflow-board.ts`); das erste Lesen liest jede Ticket-Datei (siehe 54). Wer gleich nach dem Öffnen ins Backlog geht, wartet darauf.
- Abweichung von der Spezifikation: `spec.md` und `specs/ai-workflow.md` sagen nichts zum Laden; die Entscheidungen oben sind neu und stehen nur hier. Die Karte (`specs/ai-workflow-map.md`) führt Tickets nur bis 44; 56 bekommt dort wie 45 bis 55 keine Zeile.
- Nicht geprüft: im Paket (nur `npm run dev` beobachtet), macOS.
