# Clickdummy Deliverables

Runde 1 zu [Ticket 02](../../issues/02-clickdummy-deliverable-durchstich.md), nach M1–M23 der [Spec](../../spec.md): ein Deliverable „Sequenz zu einem Flow“ durch seinen ganzen Lebenslauf (M16).

Starten: `npm run clickdummy -- studio-methoden/deliverables` (Neuladen), statisch `npm run clickdummy:build -- studio-methoden/deliverables`, dann [dist/clickdummy.html](dist/clickdummy.html).

## Durchklicken

1. [Backlog als Liste](dist/clickdummy.html#backlog) nach Zustand („zur Prüfung“ und „in Arbeit“ zuerst), Filter Bereich, Art, Disziplin, „Nach Phase“; [als Board](dist/clickdummy.html#board) (M23, M10). Links der Abschnitt „Deliverables“ über Designsystemen und Prototypen, „Alle anzeigen (n)“.
2. [Methodenauswahl](dist/clickdummy.html#methode): Phasen als Gruppen, Disziplin als Filter; Titel, Bereich, Zweck und Kriterien vor dem Anlegen bearbeitbar, Schritte mit „Halt“ als Vorschau (M6, M6a, M11).
3. [Angelegt](dist/clickdummy.html#angelegt) → [Arbeit starten](dist/clickdummy.html#starten) mit Startauftrag der Methode, oder [Zuweisen an …](dist/clickdummy.html#zuweisen): Agenten, die die Methode anbieten, zuerst (M19, M9).
4. [Halt](dist/clickdummy.html#halt): Schritt 3 „wartet auf dich“, die Session braucht dich; „Weiter“ stellt den nächsten Schritt zu (M6a).
5. [Sequenz](dist/clickdummy.html#sequenz): gerenderte Ansicht, jede Nachricht trägt ihre ID als `data-testid`; ein Klick auf einen Pfeil wählt das Ziel der Rückmeldung (M3, M4).
6. [Zur Prüfung](dist/clickdummy.html#pruefung) → „Abnehmen“ → [Abgenommen](dist/clickdummy.html#abgenommen) mit [abgenommener Fassung](dist/clickdummy.html#fassung) als schreibgeschütztem Tab (M14, M20, M21).
7. [Umsetzung ableiten …](dist/clickdummy.html#ableiten) → [Umsetzungsticket](dist/clickdummy.html#ticket) mit „Grundlage“, Rückweg zum Deliverable und zur abgenommenen Fassung (M22).
8. [Grundlage geändert](dist/clickdummy.html#grundlage) nach „Flow ändern“: „Ignorieren“ (danach „Rückgängig“) und „Übernehmen“ (M15). [Neuere Fassung](dist/clickdummy.html#neuer) erst nach einer Änderung der Sequenz selbst, mit „Vergleichen“ (M21).
9. [Prüfen mit …](dist/clickdummy.html#pruefen) am Artefakt: nur Prüfmethoden, das Artefakt ist festgehalten (M11, M7).

Randfälle im Panel: [Quelle ungültig](dist/clickdummy.html#sequenz&ungueltig) (letzte gute Ansicht bleibt, gedimmt), [kein Projektbereich](dist/clickdummy.html#methode&keinbereich) (projektweite Methoden fragen nach dem Bereich, M12), [sehr langer Titel](dist/clickdummy.html#halt&lang), [keine Deliverables](dist/clickdummy.html#backlog&leer), Last (40 weitere Deliverables). Breiten: ab 1500 px stehen die Rückmeldungen neben der Seite, darunter als Reiter der rechten Seitenleiste; unter 1240 px klappt die linke Seitenleiste ein.

## Was echt ist und was nicht

- Echt aus der App: Stile, `ModalDialog` mit `studio-dialog.css`, `StudioSegmentTabs`, `AppIcon`, Statusfarben und -wörter der Sessions.
- Entwurf (zieht beim Bau nach `src/renderer/src/components/studio/`): `DeliverableSection.vue`, `Backlog.vue`, `MethodPicker.vue`, `DeliverablePage.vue`, `ArtifactView.vue`, `ArtifactNotes.vue`, `Dialogs.vue`. Texte nur Deutsch in `texte.ts`; beim Bau in den Katalog (de, en).
- Nachgebildet: der Rahmen (`Studio.vue`), die Session rechts (Terminal simuliert), Daten, Agenten und Hashes (`model.ts`). Schreibzugriffe stehen als „(Entwurf)“ im Protokoll des Panels.
- Abweichungen: Die Sequenz ist mit CSS-Raster statt Mermaid gezeichnet (offene Frage: Rendering-Spike, siehe Spec „Folgen für andere Bereiche“). Die Rückmeldungen sind eine schlichte Liste, nicht `StudioNotesColumn`. „Ergebnis simulieren“, „Flow ändern“ und „Sequenz ändern“ (gestrichelt) gibt es nur im Clickdummy.
