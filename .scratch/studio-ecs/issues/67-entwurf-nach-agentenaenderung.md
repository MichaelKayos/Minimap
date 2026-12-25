# 67: Ungespeicherten Entwurf nach der Änderung eines Agenten behalten

**What to build:** Speichert ein Agent mit `ecs.edit` einen neuen Mindestabstand, während im Studio ein ungespeicherter Entwurf offen ist, lässt sich der Entwurf danach weiter speichern, statt nur verworfen zu werden.

**Type:** bug

**Status:** needs-triage

## Was passiert

Speichert ein Agent mit `ecs.edit` einen neuen Mindestabstand, während im Studio ein ungespeicherter Entwurf offen ist, erfährt das Studio nichts davon. Das nächste Speichern endet mit einem Konflikt, auch wenn der Entwurf etwas anderes ändert. Danach ist Speichern gesperrt (`canSave` in `ProductStudio.vue`), weil die Grundlage auf der alten Revision bleibt. Der einzige Ausweg ist „Gespeicherten Stand laden“: Er ersetzt den Entwurf und leert den Rückgängig-Stapel (`load` in `use-product-document.ts`).

Still überschrieben wird nichts, und verworfen wird erst auf Klick. Denselben Konflikt gab es schon bei einem zweiten Fenster oder einer fremden Dateiänderung; seit [35](35-cli-mcp.md) löst ihn auch ein Agent im Hintergrund aus.

## Was passieren sollte

Hat sich am gespeicherten Stand nur die Kopie der Markierungsregel (`copy`) geändert, nimmt das Studio ihn als neue Grundlage und behält den Entwurf. Zu klären: Reicht das, oder soll das Studio die Änderung eines Agenten sofort melden? Was gilt, wenn auch der Entwurf den Abstand ändert?

## Schritte zum Nachstellen

1. Im Studio das Produktmodell öffnen und ein Objekt ändern, nicht speichern.
2. Als Agent mit der Stufe „Steuern“ den Mindestabstand ändern: `expected` aus `minimap ecs inspect --id studio:model`, dann `minimap ecs edit --expected '<expected>' --gap 44`.
3. Im Studio „Änderungen speichern“ wählen.

## Abnahmekriterien

- [ ] Ein Test stellt den Fall nach und ist nach der Behebung grün: Nach einer fremden Änderung, die nur den Abstand betrifft, lässt sich der Entwurf speichern. Der neue Abstand und die Änderungen des Entwurfs stehen danach beide im Modell, der Rückgängig-Stapel bleibt.
  - Prüfung: critical · Entwurf und Abstand des Agenten stehen in der neuen Revision · studio
- [ ] Ändert die fremde Fassung mehr als den Abstand, bleibt es beim Konflikt. Es wird nichts still überschrieben.
  - Prüfung: critical · Speichern bleibt gesperrt, der gespeicherte Stand unverändert · studio
- [ ] Die Schritte zum Nachstellen zeigen den Fehler nicht mehr, und die Grenze im [Howto](../../../docs/howto/ecs-cli-mcp.md#bekannte-grenzen-beim-ändern) ist angepasst.
  - Prüfung: standard · Schritte im Studio durchgehen · studio

## Comments

25.12.2026 · Folgeticket zu ECS-7 aus der Review von 33 und 35. Am Code gelesen, mit nachgebautem Store nachgestellt und von der Release-Sitzung im Fenster bestätigt. Bis zur Behebung ist der Fall im Howto als Grenze beschrieben.
