---
sessions: ["4d6a0861-b200-4bba-8987-942177baf93a"]
---

# 56: Feature Backlog bleibt beim ersten Öffnen leer, solange die Seite lädt

**What to build:** Beim ersten Klick auf „Feature Backlog“ bleibt der Hauptbereich einige Sekunden ganz leer, ohne Titel und ohne Hinweis, dass geladen wird.

**Type:** bug

**Status:** ready-for-agent

## Was passiert

Beim ersten Klick auf „Feature Backlog“ bleibt der Hauptbereich einige Sekunden ganz leer, ohne Titel und ohne Hinweis, dass geladen wird.

## Was passieren sollte

Lädt die Seite noch, steht nach 300 ms „Features werden gelesen …“ mit dem Kreis (`LoadingNotice`, Text `t.workflow.features.loading`) an derselben Stelle, an der die Seite ihn zeigt, solange kein Stand vorliegt. Ist die Seite da, übernimmt ihr eigener Hinweis oder gleich die Liste, ohne dass etwas springt. Ist die Seite vor Ablauf der 300 ms da, erscheint kein Platzhalter.

## Schritte zum Nachstellen

1. `npm run dev`, eine Umgebung öffnen.
2. In der Seitenleiste zum ersten Mal „Feature Backlog“ öffnen.
3. Einige Sekunden: Hauptbereich leer, kein Titel, kein Inhalt.

## Abnahmekriterien

- [ ] Ein Test hält das Laden des Seitenmoduls an (`WorkflowView`, eingebunden in `MainPages.vue`) und prüft, dass nach 300 ms der Ladehinweis steht; er scheitert vor der Behebung und läuft danach grün.
- [ ] Ein Test prüft, dass kein Platzhalter erscheint, wenn das Modul vor Ablauf der 300 ms geladen ist.
- [ ] Die Schritte zum Nachstellen zeigen den Fehler nicht mehr: Ab 300 ms nach dem Klick steht durchgehend der Hinweis, bis die Liste da ist.
- [ ] Der Platzhalter nutzt `LoadingNotice` mit dem bestehenden Text „Features werden gelesen …“ / „Reading features …“, an der Stelle und mit den Abständen des Hinweises in `FeatureList.vue` ohne Stand; beim Wechsel vom Platzhalter zur Seite springt der Hinweis nicht. Kein neuer Text, keine erklärende Zeile.
- [ ] `WorkflowView` bleibt außerhalb des Einstiegs; `npm run budget` grün.
- [ ] Die Ursache steht unter `## Comments`.

## Comments

- 2026-12-10, Triage. Typ von `task` auf `bug`: Es fehlt nicht eine Ladeanzeige überhaupt; `FeatureList.vue` zeigt „Features werden gelesen …“ schon seit `cab67562`, solange kein Stand vorliegt. Leer bleibt die Zeit davor. Rückfragen an den Nutzer: nur beim ersten Öffnen nach dem Start, danach sofort da; gesehen unter `npm run dev`, einige Sekunden. Entscheidungen: Hinweis nach 300 ms (die App hatte dafür noch keinen Wert); der Platzhalter sieht aus wie die Seite ohne Stand (Hinweis oben links im Inhalt), keine Platzhalter-Karten, kein mittiger Hinweis.
- 2026-12-10, Korrektur des Nutzers nach erneutem Prüfen: Beim ersten Klick ist der Hauptbereich ganz leer, auch ohne Titel (zuerst hieß es: Titel da, darunter nichts). Damit ist das verzögert geladene Seitenmodul die vermutete Ursache, nicht ein übersehener Hinweis. Die frühere Entscheidung „mittig“ galt nur für diesen zweiten Fall und entfällt.
- Befund aus dem Code (Stand `fadd72cc`), nicht nachgestellt:
  - `MainPages.vue:23` lädt `WorkflowView` mit `defineAsyncComponent` ohne `loadingComponent`; bis das Modul da ist, rendert der Hauptbereich nichts. Unter `npm run dev` übersetzt Vite das Modul und alles, was es importiert, erst beim ersten Öffnen, das dauert Sekunden; im Paket meist nur Millisekunden. `loadingComponent` und `delay: 300` von `defineAsyncComponent` decken das ab.
  - Danach zeigt `FeatureList.vue:321` den eigenen Hinweis, solange kein Stand vorliegt (`FeatureList.test.ts:190`). Gelesen wird ab dem Öffnen der Umgebung (`use-environment-followers.ts`, `follow` in `stores/workflow-board.ts`).
  - `WorkflowView` dient auch der Seite `board` (Board eines Features). Wird sie als erste geöffnet (etwa über den Ansichtsverlauf), zeigt der Platzhalter ebenfalls „Features werden gelesen …“; das ist hingenommen.
- Abweichung von der Spezifikation: `spec.md` und `specs/ai-workflow.md` sagen nichts zum Laden; die Entscheidungen oben sind neu und stehen nur hier. Die Karte (`specs/ai-workflow-map.md`) führt Tickets nur bis 44; 56 bekommt dort wie 45 bis 55 keine Zeile.
- Nicht geprüft: im Paket (nur `npm run dev` beobachtet), macOS.
