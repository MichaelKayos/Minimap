# Einstieg der Oberfläche verkleinern

Stand 24.12.2026 · Profil: standard · Grundlage: [Recherche](../research/einstieg-verkleinern/bericht.md) · Baut auf [02](../issues/02-nachladen-startzeit-und-budget.md) und [04](../issues/04-einstieg-nachladen.md) auf

## Problem

Das Budget des Einstiegs hält Entwickler auf, ohne den Start zu verbessern. Gemessen am 24.12.2026 ([Recherche](../research/einstieg-verkleinern/bericht.md)):

| Was | Wert |
| --- | --- |
| Bytes vor dem ersten Bild | 992.189, davon 73 % Texte in zwei Sprachen |
| Texte, die die Startseite braucht | rund ein Sechstel |
| Commits, die das Budget seit dem 21.12. änderten | 13 |
| Merges auf PR 333, bei denen beide Seiten die Datei änderten | 4 |

Jeder neue Text eines beliebigen Bereichs vergrößert den Einstieg. Deshalb hebt fast jeder größere Branch das Budget an, und langlebige Branches treffen sich in derselben Zeile.

## Hypothese

Wir glauben, dass Entwickler und Agenten das Budget kaum noch anheben müssen, wenn nur die Texte der Startseite im Einstieg liegen. Widerlegt ist das, wenn das Budget in den vier Wochen nach dem Merge trotzdem mehr als einmal steigt.

## Ziel

| Messgröße | Heute | Ziel |
| --- | --- | --- |
| `eagerBytes` | 992.189 | höchstens 425.000 |
| Anhebungen des Budgets | 13 in vier Tagen | höchstens 1 in vier Wochen |
| Zeit bis zum ersten Bild | unter Volllast gemessen, nicht belastbar | auf ruhigem Rechner nicht langsamer als vorher |

Ein schnellerer Start ist **kein** Ziel. Die Messungen geben ihn nicht her.

## Umfang

Enthalten: Texte im Einstieg der App, Texte im Arbeits-Thread der Vorschau, Regel und Prüfung des Budgets.

Nicht enthalten:

- Nur die gewählte Sprache laden. Das lohnt erst, wenn die Startseite selbst zu groß wird.
- Schemas (`valibot`), Options-API von Vue und weitere Komponenten aus dem Einstieg nehmen. Sie bringen zusammen wenig.
- Die Handyseite (`vite.config.phone.ts`). Sie lädt ebenfalls fast alle Texte und kann später denselben Weg gehen; hier darf sie nur nicht kaputtgehen.
- Inhalt und Wortlaut der Texte.

## Anforderungen

- **A1** · muss · Ein neuer Text, den die Startseite nicht braucht, vergrößert den Einstieg nicht · Quelle: Recherche, Zerlegung
- **A2** · muss · Der gebaute Einstieg hat höchstens 425.000 Bytes · Quelle: Recherche, Versuch A
- **A3** · muss · Gelangt ein Text eines anderen Bereichs in den Einstieg, scheitert `npm run budget` und nennt die Datei · Quelle: Recherche, „Falle beim Bündeln“
- **A4** · muss · Zwei Branches, die das Budget unabhängig voneinander um wenige Bytes überschreiten, tragen denselben neuen Wert ein · Quelle: Nutzer, 24.12.2026 (Merge-Konflikte)
- **A5** · muss · Ein Sprachwechsel zur Laufzeit stellt wie heute alle sichtbaren Texte um, auf der Startseite und in einer Umgebung · Quelle: ADR 0005
- **A6** · muss · Kein Text fehlt zur Laufzeit: Nutzt Code im Einstieg einen Text, der dort nicht liegt, scheitert schon die Typprüfung oder das Budget · Quelle: Recherche, „Worauf A achten muss“
- **A7** · muss · Hauptprozess, Preload, Handyseite und Tests lesen die Texte weiter synchron und vollständig · Quelle: Recherche
- **A8** · muss · Das erste Bild kommt auf einem ruhigen Rechner nicht später als vorher; der Median von zehn Paaren liegt höchstens 5 % darüber · Quelle: performance/04, Kriterium 2
- **A9** · soll · Der Arbeits-Thread der Vorschau lädt nur die Texte, die er darstellt · Quelle: Recherche, Nebenbefund
- **A10** · soll · Texte mit einem einzigen Leser außerhalb der Startseite liegen nicht im gemeinsamen Katalog · Quelle: Recherche, PR 333

## Entwurf

### Zwei Zugänge zu den Texten

Der Versuch der Recherche lud den Rest der Texte asynchron nach. Der Plan nimmt einen einfacheren Weg mit derselben Aufteilung: Welche Texte geladen sind, folgt allein daraus, welches Modul importiert ist.

```mermaid
flowchart LR
  M["main.ts, App.vue, Startseite"] --> S["use-start-i18n.ts<br/>Sprache und Texte der Startseite"]
  A["nachgeladene Ansichten"] --> V["use-i18n.ts<br/>alle Texte"]
  V --> S
  V --> K["shared/i18n/index.ts<br/>voller Katalog"]
  M -. "import()" .-> A
```

| Modul | Inhalt | Wer es nutzt |
| --- | --- | --- |
| `src/shared/i18n/start.ts` (neu) | Texte der Startseite in beiden Sprachen, Typ `StartMessages`; Sprachen und `localeOf` stehen in `language.ts` daneben | `use-start-i18n.ts` |
| `src/renderer/src/composables/use-start-i18n.ts` (neu) | die Sprache des Fensters, `setLanguage`, `currentLanguage`, `currentLocale`, Zugang zu den Texten der Startseite | alles, was der Einstieg statisch lädt |
| `src/renderer/src/composables/use-i18n.ts` | `m()` und `useMessages()` wie heute, mit der Sprache aus `use-start-i18n.ts` | alles andere, unverändert |
| `src/shared/i18n/index.ts` | voller Katalog, synchron, wie heute | Hauptprozess, Preload, Handyseite, Tests, `use-i18n.ts` |

- **Kein asynchroner Schritt:** `setLanguage` bleibt synchron, und keine Ansicht wartet auf Texte. Wer `m()` importiert, hat sie schon.
- **Kleiner Umbau:** Im Probelauf waren 22 Dateien umzustellen. Die übrigen Aufrufer von `m()` bleiben, wie sie sind.
- **Schutz statt Sorgfalt:** `use-i18n.ts` und `shared/i18n/index.ts` dürfen nicht im Einstieg stehen. Die Prüfung liest das aus dem Build (A3, A6). `StartMessages` enthält nur, was dort liegt; ein fremder Schlüssel scheitert an der Typprüfung.
- **Zwei Stellen, die leicht übersehen werden:** `GitRequirement.vue` liest `gitActions`, `stores/startup.ts` die Texte zum belegten Port. Beide zeigt schon die Startseite, also gehören diese Texte zu `StartMessages`.

### Texte der Erweiterungen

`shared/commands.ts` lädt die Liste der Erweiterungen, und jede trägt ihre Texte in beiden Sprachen. Diese Kette muss getrennt werden, sonst bleiben rund 213 KB im Einstieg.

- Jede Erweiterung bekommt `src/shared/plugins/<id>/messages.ts`. Eine Liste `src/shared/plugins/messages.ts` steht neben `contracts.ts` und folgt demselben Muster.
- `definePlugin` verliert `messages` für Kern-Erweiterungen. Nutzer-Erweiterungen behalten es, ihre Texte kommen aus dem Manifest.
- `extensions/core-entries.ts` liest Namen in beiden Sprachen künftig aus der neuen Liste.
- Dass kein Name doppelt vorkommt, prüfen weiter `withPlugins` und `merged`.

### Budget

- **Stufen:** `eagerBytes` ist immer ein Vielfaches von 25.000. Wer die Grenze reißt, trägt die Stufe ein, die die Meldung nennt. Gleiche Werte vereint Git ohne Konflikt.
- **Verbotene Module:** Neben `forbiddenPackages` stehen `startTexts` (erlaubte Textmodule) und `forbiddenModules`. Jedes andere Modul unter `src/shared/i18n/de/` oder `en/` im Einstieg ist ein Verstoß.
- **Bericht:** `entry-report-index.json` nennt Bytes für Texte und Code getrennt. Eine Überschreitung zeigt damit gleich, woher sie kommt.
- **Am Ende** sinkt die Stufe auf 375.000 (Grenze 412.500). Geplant waren 400.000; gemessen sind 362.237 Bytes.

### Probelauf

Am 24.12.2026 im echten Build gemessen, danach zurückgenommen (Stand `a708aa129`):

- `eagerBytes`: **392.344**. Die übrigen Texte beider Sprachen liegen in einer eigenen Datei von 601.940 Bytes, die mit der ersten Ansicht lädt.
- Im Versuch fehlten im Einstieg noch `gitActions` und die Texte zum belegten Port, zusammen wenige KB. Das Ziel von 425.000 lässt dafür Platz.
- Nicht geprüft: Start der App, Sprachwechsel, Typprüfung und Tests mit diesem Umbau.

### Risiken

| Risiko | Umgang |
| --- | --- |
| Ein ungenutzter Import zieht einen Katalog zurück in den Einstieg | Liste erlaubter Textmodule (Ticket 12) |
| Der Einstieg zerfällt in viele kleine Dateien und startet langsamer | Anzahl der Dateien im Bericht, Startmessung vor dem Merge (A8) |
| Viele offene Branches ändern Texte und Erweiterungen | Ticket 10 und 11 kurz halten und nacheinander mergen; vorher `main` holen |
| PR 333 ändert Budget und Texte des Workflow-Skills | Ticket 08 wartet auf PR 333 oder wird dort miterledigt |

## Entscheidungen

Der Nutzer hat am 24.12.2026 zuerst die Empfehlungen der Recherche übernommen (1 bis 3), dann 4 bis 6 bestätigt.

1. Die Texte werden nach Zeitpunkt geteilt, nicht nach Sprache · Grund: Nur so hört der Einstieg auf, mit jedem Bereich zu wachsen · betrifft A1, A2
2. Das Budget läuft in Stufen von 25.000 · Grund: 3 statt 13 Änderungen seit dem 21.12., gleiche Werte ohne Konflikt. Preis: bis zu 25.000 Bytes Zuwachs fallen nicht auf · betrifft A4
3. Die Entscheidung vom 10.12. (performance/04), die zweite Sprache nicht nachzuladen, bleibt im Ergebnis bestehen, aber mit neuer Begründung: Sie bringt heute 348 KB statt 75 KB, nur löst der andere Schnitt das Problem besser · betrifft A1
4. Zwei synchrone Zugänge statt nachgeladener Kataloge · Grund: kein halb geladener Zustand, kein asynchroner Sprachwechsel · betrifft A5, A6, A7
5. Beide Sprachen der Startseite bleiben im Einstieg · Grund: rund 60 KB je Sprache, dafür schaltet die Startseite sofort um · betrifft A2, A5
6. Die Entscheidung kommt als Nachtrag in [ADR 0005](../../../docs/adr/0005-eigener-katalog-statt-vue-i18n.md) und in `docs/architecture.md` · betrifft A6

## Reihenfolge

| Ticket | Inhalt | Wartet auf |
| --- | --- | --- |
| [07](../issues/07-budget-in-stufen.md) | Budget in Stufen | – |
| [08](../issues/08-texte-mit-einem-leser.md) | Texte mit einem Leser auslagern (zurückgestellt, nicht in PR 373) | PR 333 |
| [09](../issues/09-worker-nur-seine-texte.md) | Arbeits-Thread nur mit seinen Texten | – |
| [10](../issues/10-texte-der-erweiterungen-loesen.md) | Texte der Erweiterungen aus ihren Daten lösen | – |
| [11](../issues/11-startseite-eigener-textzugang.md) | Eigener Textzugang der Startseite | 10 |
| [12](../issues/12-textmodule-im-einstieg-pruefen.md) | Textmodule im Einstieg prüfen, Budget senken | 07, 11 |

07, 09 und 10 berühren verschiedene Dateien und können nebeneinander gebaut werden. 08 und 11 ändern beide den Katalog. 07 und 12 ändern beide die Prüfung des Budgets. 07 bringt sofort Ruhe und kann als Erstes gemergt werden.

## Gates

| Gate | Datum | Urteil | Wer | Beleg |
| --- | --- | --- | --- | --- |
| G1 | 2026-12-24 | erfüllt | Luis85 | [Recherche](../research/einstieg-verkleinern/bericht.md), Empfehlungen vom Nutzer übernommen |
| G2 | 2026-12-24 | erfüllt | Luis85 | Versuch A im echten Build, Empfehlungen vom Nutzer übernommen |
| G3 | 2026-12-24 | erfüllt | Luis85 | A1 bis A10 im Gespräch bestätigt; keine unabhängige Prüfung mit `review-plan` |
| G4 | 2026-12-24 | übersprungen | Claude | Keine Änderung an der Oberfläche |
| G5 | 2026-12-24 | erfüllt | Luis85 | Entscheidungen 4 bis 6 im Gespräch bestätigt, Probelauf im echten Build |
