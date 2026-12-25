# 114: Bug: Der Composer zeigt beim Ziehen einer Datei nicht, dass er sie annimmt

**What to build:** Schwebt eine Datei über dem Composer, ändert sich an ihm nichts; ob das Loslassen etwas bewirkt, erfährt man erst danach.

**Type:** bug

**Status:** needs-triage

## Was passiert

Das Formular in `src/renderer/src/components/sessions/NativeComposer.vue` fängt `dragover` nur ab (`@dragover.prevent.stop`) und merkt sich nicht, dass etwas darüber schwebt. Es fragt auch nicht, was gezogen wird: Der Browser meldet das Loslassen für alles als möglich, auch für eine Session, bei der `drop` in `use-native-references.ts` dann nichts anhängt, und im nicht aktiven Feld, wo es sofort endet.

Andere Ziele zeigen eine Marke: Randzonen und leeres Feld die Vorschau `DropPreview.vue`, Terminal und Shell einen Rahmen (`.drop-ready`). Der Composer der leeren rechten Leiste ist derselbe und zeigt ebenso nichts.

## Was passieren sollte

Der Composer zeigt eine Marke, solange etwas darüber schwebt, das er annimmt, und nur dann. Nach Loslassen, Verlassen und Esc ist sie weg.

## Schritte zum Nachstellen

1. Einen Chat öffnen und eine Datei aus dem Explorer über den Composer ziehen, ohne loszulassen.
2. Der Composer sieht aus wie vorher.
3. Dasselbe über dem Composer der leeren rechten Leiste.

## Abnahmekriterien

- [ ] Ein Test zieht eine Datei über den Composer: vor der Änderung rot, danach steht die Marke und verschwindet nach Loslassen, Verlassen und Abbruch.
  - Prüfung: standard · Komponententest, Ausgabe vor und nach der Änderung im Kommentar · manual
- [ ] Beim Wechsel auf ein Kind des Composers (Textfeld, Knöpfe) flackert die Marke nicht.
  - Prüfung: standard · Komponententest mit `relatedTarget` im Formular · manual
- [ ] Über einem Zug, den der Composer nicht annimmt (Session, Shell, Feld), steht keine Marke.
  - Prüfung: standard · Je Art ein Fall · manual
- [ ] Datei von außerhalb der App: Marke wie bei einer Datei aus dem Explorer.
  - Prüfung: standard · Komponententest mit `Files` · manual
- [ ] In der App steht die Marke im Chat und in der leeren rechten Leiste, hell und dunkel.
  - Prüfung: standard · Bildschirmfoto je Stelle · manual

## Comments

- 2026-12-25, aus der Freigabeprüfung des App-Rahmens (REL-81, P2, hält nicht auf), dort auf `cda558bca` im E2E-Bau gesehen und schon auf `f7e1724df` so.
- 2026-12-25, bestätigt auf `24bb78bbf`: Im Wegwerf-Komponententest ist das Formular nach `dragenter` und `dragover` mit einer Datei Zeichen für Zeichen gleich. In der App nicht nachgestellt.
- Vorschlag: `useDropSurface` (`src/renderer/src/composables/use-drop-surface.ts`) mit dem Rahmen von Terminal und Shell. Die Prüfung schlug die Marke der Felder vor; `DropPreview` sagt aber „Hier entsteht ein Feld“, und der Composer nimmt wie das Terminal etwas in die Eingabe auf.
- Andere Ursache als [115](115-randzonen-ueber-dem-aktiven-chat.md): Hier fehlt eine Marke, dort verdeckt ein `z-index` die Randzonen. Die rechte Leiste hat diesen Mangel ohne jenen. Beides kam mit `7c581d8e6` (Ticket 11) und trifft im aktiven Chat zusammen: Außer am äußeren Rand des Hauptbereichs zeigt dort nichts, wohin die Datei geht.
