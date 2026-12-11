---
references:
  - .scratch/app-rahmen/specs/felder.md
  - .scratch/app-rahmen/issues/40-feld-an-der-kopfzeile-verschieben.md
  - .scratch/app-rahmen/issues/41-felder-per-tastatur-und-ansage.md
---

# 45: Feld per Tastatur verschieben

**What to build:** Ein Feld lässt sich auch ohne Maus verschieben, an dieselben Ziele wie beim Ziehen der Kopfzeile: an eine Seite eines anderen Feldes oder an den äußeren Rand.

**Type:** task

**Blocked by:** 40, 41, 58

**Status:** ready-for-agent

## Ausgangslage

Seit 40 verschiebt man ein Feld, indem man seine Kopfzeile auf eine Randzone oder einen äußeren Streifen zieht (`layout.move`, Ereignis `move` in `shell/main-view.ts`, Griff `composables/use-pane-handle.ts`). Das geht nur mit Maus oder Zeiger; 40 hält das unter Comments fest. 41 bringt Tastatur für Nachbarfeld, Teilen, Schließen und Vergrößern, aber kein Verschieben.

## Offen für die Triage

- Bedienung: ein Kürzel je Richtung (etwa Cmd/Strg+Alt+Umschalt+Pfeil tauscht mit dem Nachbarn oder legt das Feld an dessen Seite) oder ein Modus „Feld verschieben“ mit Pfeilen und Enter.
- Wie der äußere Rand per Tastatur erreicht wird.
- Ansage nach dem Verschieben (wie in 41: Nummer, Anzahl, Titel, Status als Wort).
- Konflikte mit Kürzeln von Claude Code im Terminal und mit Bildschirmdrehung unter Windows (siehe 41).

## Kriterien (Entwurf)

- [ ] Ein Feld lässt sich per Tastatur an jede Seite eines Nachbarfeldes und an den äußeren Rand verschieben; es bleibt dasselbe Feld, Terminals und Editoren werden nicht neu aufgebaut.
- [ ] Die Aktion im Feldmenü ist per Tastatur erreichbar. Das Ziel kann ein anderes Feld oder der Workspace-Rand sein.
- [ ] Ansage nach dem Verschieben.
- [ ] Ein neuer Eintrag in Zurück/Vor wie beim Verschieben per Maus (44).
- [ ] Unit-Tests und E2E; `npm run check` grün.

## Umsetzung mit den Workspace-Vorlagen

Entscheidung 9 des [Workspace-Plans](../specs/gespeicherte-anordnungen.md) legt den Einstieg „Feld verschieben …“ im Feldmenü fest. Der Dialog wählt Zielfeld oder Workspace-Rand und eine Kante. Er nutzt dieselbe Planung wie Ziehen; kein eigenes Richtungskürzel und kein Tausch belegter Plätze. Ansage, Fokus, bestehende Feld-ID und Verlauf bleiben Abnahmekriterien. Die Blocker 40 und 41 sind im Basisstand implementiert. Die Umsetzung folgt auf 58, damit feste Plätze und Kanten dieselben Regeln einhalten.

