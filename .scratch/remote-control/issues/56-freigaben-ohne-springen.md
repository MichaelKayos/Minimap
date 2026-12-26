---
stage: verify
---

# 56: Freigaben ohne Springen, und jeder Tipper antwortet

**What to build:** Der untere Rand bleibt ruhig, während der Agent mehrere Freigaben nacheinander braucht, und jeder Tipper zeigt sofort eine Wirkung.

**Type:** bug

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 16, 17, 42

**Anforderungen:** A1

## Anlass

Vom Nutzer am 25.12.2026: „die approvals im main chat scheinen nicht korrekt zu funktionieren. Ich werde immer gefragt und es sprint zwischen den buttons. Generell fühlt sich die seite sluggish an. Manchmal verschwindet der seiten titel. Inhalte laden oft spät rein, es gibt viel flash of content und wenig user feedback. Auch die UI beäuchte noch etwas polishing“

Im Code gelesen, nicht am Gerät nachgestellt:

- Nach jeder Antwort wechselt `SessionDock.vue` von `DecisionDock` zu `ComposeDock` und bei der nächsten Anfrage zurück. Bei mehreren Befehlen springt der Rand jedes Mal.
- `useTapGuard` verwirft Tipper in den ersten 600 ms nach dem Erscheinen ohne jede Rückmeldung. Weil jede Anfrage den Rand neu aufbaut (`:key="requestKey"`), beginnt die Sperre immer neu. Das wirkt wie ein kaputter Knopf.
- Vermutung: Auch bei „Alles erlauben“ steht eine Anfrage kurz als offen im Stand, bis `native-answers.ts` (`follow`) sie beantwortet. Liest das Handy genau dann, blitzen die Knöpfe auf.

## Abnahmekriterien

- [ ] Fünf Freigaben nacheinander: Zwischen ihnen wechselt der untere Rand weder Höhe noch Art, solange der Lauf weitergeht und die nächste Anfrage gleich folgt.
  - Prüfung: critical · Komponententest und Film bei 390×844 · manual
- [x] Mit „Alles erlauben“ erscheinen für selbst beantwortete Anfragen weder Karte noch Knöpfe noch „braucht dich“, auch nicht kurz.
  - Prüfung: critical · Unit-Test, der im offenen Augenblick liest · manual
- [x] Der gedrückte Knopf zeigt sofort, dass die Antwort unterwegs ist. Solange der Schutz gilt, sehen die Knöpfe gesperrt aus; kein Tipper verschwindet stumm.
  - Prüfung: standard · Komponententest · manual
- [x] Ein Doppeltipp auf „Senden“ gibt weiterhin nichts frei (Entscheidung 17).
  - Prüfung: critical · Komponententest · manual

## Comments
- Vom Nutzer am 25.12.2026 bestätigt: „wenn approvals kommen ich aber automatisch erlaube, flashed kurzzeitig ein approvalbanner auf“. Behoben, indem eine Anfrage, die Minimap selbst beantwortet, schon mit diesem Vermerk ankommt und weder Status noch Karte auslöst. Am Gerät noch zu prüfen.
- 25.12.2026: Aus dem Zuverlässigkeitsreview behoben: Eine Anfrage, die Minimap doch dem Nutzer überlässt, stand in den Listen weiter als „arbeitet“; die erste Freigabe nach einer Nachricht ließ den unteren Rand springen; ein zweites „Alles erlauben“ während der eigenen Prüfung ließ die Karte stehen.
- 26.12.2026: Gebaut, `Entwurf grün` für `b27efff720` ([Lauf 51862974244](https://github.com/MichaelKayos/Minimap/actions/runs/51862974244)). Offen: ein Film von fünf Freigaben nacheinander.
