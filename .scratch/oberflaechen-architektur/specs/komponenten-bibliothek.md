# Komponenten-Bibliothek des Rahmens

Stand 24.12.2026 · Profil: komplex · Pull Request: `pr-feature-app-rahmen-als-huelle-6344940` · Schwesterplan: [App-Rahmen als reine Hülle](app-rahmen-als-huelle.md)

Der Plan ist am 24.12.2026 über `intake-work` angelegt. Problem, Hypothese, Ziel und Umfang sind ein Entwurf nach `frame-problem` vom selben Tag; G1 und G2 hat der Nutzer noch nicht entschieden. Anforderungen und Entwurf entstehen danach.

## Problem

**Wer und wann.** Wer die App erweitert und dabei im Styleguide bleiben soll. Heute sind das Coding-Agenten im Auftrag von Luis, die Ansichten der Kernbereiche bauen: Das Repo beginnt am 28.11.2026 und hat 1491 `.vue`-Dateien unter `components/`, 684 davon kamen in den letzten sieben Tagen dazu. Später sind es Autoren von Nutzer-Erweiterungen. · Quelle: `git log origin/main`, Anliegen 1

**Was hindert.**

- Für Knopf, Dialog und Feld gibt es ein gemeinsames Vokabular, und es wird genutzt. Für die Meldungen einer Ansicht (Hinweis, Fehler mit Ausweg, leerer Zustand, Laden) gibt es keinen Baustein, oder er wird umgangen. Jede Ansicht entscheidet Ansage, Klasse und Ausweg selbst, und sie entscheiden verschieden.
- Was eine Vorgabe sein müsste, ist an mehreren Stellen eine Wahl je Datei: ob der Fokus nach einem Dialog zurückkehrt, ob eine Fläche sich im Overlay-Stapel anmeldet, welcher der drei Wege für An und Aus gilt.
- Der Autor einer Erweiterung bekommt nichts davon. `packages/extension-api` gibt keine Komponente heraus, und die Vorlage zeichnet mit einer eigenen Klasse (`h('p', { class: 'ticket-count' })`). Eine Beschreibung des Vokabulars für Autoren habe ich weder im Paket noch unter `docs/howto/` gefunden. · Quelle: `packages/extension-api/template/src/renderer.ts`

**Was sie heute tun.** Sie schreiben das Muster in der Ansicht neu. Von den 1346 `.vue`-Dateien, die in den letzten 30 Tagen dazukamen (ohne `ui/`), schreiben 455 eine Ansage (`role="alert"` oder `role="status"`) selbst, 160 einen Knopf ohne gemeinsame Klasse, und 244 setzen im eigenen `scoped`-Block Aussehen für Knopf, Feld oder Meldung; 667 tun mindestens eins davon. · Quelle: Zählung vom 24.12.2026 über `git log --diff-filter=A` und die Vorlagen (Regex für das CSS, Größenordnung)

**Annahme, nicht belegt:** dass ein Nutzer der App die Abweichungen merkt (anderes Aussehen, fehlende Ansage, verlorener Fokus). Nichts lief; das zeigt nur ein Blick in die laufende App.

Die drei Anliegen von Luis vom 24.12.2026, im Wortlaut:

1. „Das neue Frontend muss Modals, Dialoge, Notices, Errors, Alerts, etc. Kapseln und den Plugins als Komponente zur Verfügung stellen. Ziel ist, dass der App-Rahmen alles zur Verfügung stellt um die App einfach erweitern zu können und sich im styleguide zu bewegen, wir Standard Komponenten so gut und oft es geht wiedervewenden können. Ich sehe den App-Rahmen als eine Art Framework/Komponenten-Bibliothek, die es ermöglicht eine Enterprise-Software herzustellen.“
2. „Ich würde mich gerne an NuxtUI orientieren um hier klare Trennungen zwischen Komponenten und Plugins zu ermöglichen.“
3. „Im gleiche Zuge möchte ich auch die bisherigen verwendeten Komponenten konsolidieren und soviele Basis Komponenten wie möglich abstrahieren“

### Stand je Muster

Bestandsaufnahme vom 24.12.2026 ([Bericht](../research/bestandsaufnahme-ui-muster.md), Stand `73768dd24`): automatisch erhoben über die Vorlagen aller 1492 `.vue`-Dateien und ihre statischen Klassen, je Muster 2 bis 6 Dateien gelesen, nichts lief. Die Knopfklassen habe ich am 24.12.2026 nachgezählt.

Gemeinsamer Weg vorhanden und genutzt:

| Muster | Gemeinsamer Weg | Nutzung | Abweichung |
| --- | --- | --- | --- |
| Knopf | Klassen aus `buttons.css`, keine Komponente | 1905 von 2234 `<button>` tragen eine gemeinsame Klasse, in 19 Kombinationen; die vier häufigsten decken 1540 | 283 ohne gemeinsame Klasse (12,7 %); 82 Regeln in 61 Dateien überschreiben eine gemeinsame Knopfklasse im Kontext; 218 Symbolknöpfe in vier Bauweisen |
| Dialog | `ModalDialog.vue` für das Verhalten, `dialogs.css` für den Rahmen | 108 direkt, 26 über 5 Schalen; kein rohes `<dialog>`; Rahmenklassen in 4 Kombinationen; Knopfleiste `.actions` oder `.dialog-actions`, beide in `dialogs.css` | `return-focus` ist eine Wahl, 28 von 108 setzen es nicht; 3 `div[role=dialog]`; 9 von 10 `popover`-Flächen melden sich in ihrer Datei nicht im Overlay-Stapel an |
| Feld | `fields.css` gestaltet das Element, keine Komponente | 559 von 670 Textfeldern ohne eigene Klasse | 87 Dateien setzen eigenes Feld-Aussehen; 29 von 43 `aria-invalid` ohne `aria-describedby` |

Baustein vorhanden, aber selten genutzt:

| Muster | Baustein | Nutzung | Daneben |
| --- | --- | --- | --- |
| Laden | `LoadingNotice.vue` | 39 | 77 Ladetexte (Heuristik) und 19 Kreise direkt in der Ansicht |
| An und Aus | `SwitchButton.vue` | 2 | 155 Häkchen, 111 Knöpfe mit `aria-pressed`; welche Form wofür gilt, steht in keiner gelesenen Regel |
| Menü | `ContextMenu.vue`, `usePopupMenu` | 15 und 6 | 8 von 10 weiteren `role="menu"` ohne `.popup-menu`; 7 `popover`-Menüs ohne Rolle |

Kein Baustein:

| Muster | Vorkommen | Was jede Ansicht selbst entscheidet |
| --- | --- | --- |
| Hinweis in der Ansicht | 702 Elemente mit `role="alert"` oder `role="status"` direkt in der Ansicht (darunter 288 Fehler-, 32 Lade- und 26 Leertexte) | Rolle, Klasse (357 ohne), Schließen |
| Fehler mit Ausweg | 330 Fehlertexte in 289 Dateien (Heuristik); `ErrorDetails.vue` zeigt nur die ausklappbaren Details und steht in 7 Dateien | Rolle: `alert` 193, `status` 60, keine 76; `.error` steht mit allen dreien. „Erneut versuchen“: 50 Knöpfe, 13 Klassensätze, 29 Katalogschlüssel |
| Leerer Zustand | 197 Leertexte in 172 Dateien (Heuristik) | 172 ohne Rolle, 22 `status`; 31 Klassennamen |
| Tooltip | 449 `title` | 157 stehen an Elementen, die die Tastatur nicht erreicht |
| Reiter, Statuswort | 5 `tablist`, 300 Status-Elemente | je Reiterleiste eine eigene Klasse; 61 Status-Klassennamen |

Was die Zahlen nicht tragen:

- „584 Klassensätze an Knöpfen“ und „107 an Dialogen“ aus der ersten Fassung dieses Abschnitts zählen Zeichenketten, nicht Aussehen. An Knöpfen stehen 491 eigene Klassennamen als Haken für Lage und Tests (401 davon einmal; `close` 59, `row` 33, `cancel` 14); bei 408 von 485 solchen `.button` setzt der eigene Block für die Klasse kein Aussehen. Fast jeder Dialog trägt eine eigene Klasse für seine Breite.
- 1954 Zeilen gemeinsames CSS stehen 43 943 Zeilen in `scoped`-Blöcken gegenüber. Wie viel davon Aufbau einer Ansicht ist und wie viel Aussehen eines Bausteins, zeigt die Zeilenzahl nicht.
- `:class` ist nur per Regex erfasst, `<component :is>` (60 Stellen) gar nicht, Klassen aus Elternkomponenten fehlen. Fehler-, Lade- und Leertexte sind über den Namen im Ausdruck erkannt.

Was im Repo schon für und gegen einen Baustein spricht:

- Eine Regel mit Prüfung hält: UI-Text kommt nur aus dem Katalog, ESLint prüft es, und alle 449 `title` sind gebunden, keiner steht fest in der Vorlage. · Quelle: Bestandsaufnahme, `AGENTS.md`
- Ein Vokabular ohne Prüfung hält zum großen Teil: 85 % der Knöpfe tragen eine gemeinsame Klasse.
- Eine Komponente ohne Prüfung hält schlecht: `LoadingNotice` steht 39-mal, daneben stehen 96 Ladetexte und Kreise ohne sie.

### Was sonst gilt

- `components/ui/` hält 12 Komponenten. Genutzt außerhalb des Ordners: `AppIcon` in 289 Dateien, `ModalDialog` in 109, `LoadingNotice` in 38, `ContextMenu` in 15, `ErrorDetails` in 7, `SwitchButton` und `StatusParts` in je 2. · Quelle: `src/renderer/src/components/ui/`
- Das gemeinsame Aussehen liegt per Regel in CSS: `docs/architecture.md` („Aussehen (CSS)“) schreibt das vor, der Skill `design-system-audit` räumt danach auf. Basis-Komponenten ändern diese Regel.
- Hinweise des Fensters laufen über `stores/notices.ts` mit einer geschlossenen Menge fachlicher Arten (`window`, `stop`, `ticket`, `board`, `link-failed`) und drei Anzeige-Komponenten mit je eigenem Markup; der Store importiert Typen der Sessions. Dialoge laufen über `stores/dialogs.ts`, Überlagerungen melden sich in `stores/overlays.ts` an. · Quelle: die genannten Dateien
- Nutzer-Erweiterungen zeichnen mit der Vue-Instanz der App; `vue`, `pinia` und `@minimap/extension-api` kommen vom Host. · Quelle: `packages/extension-api/template/vite.config.ts` (Q14)
- Das Projekt hat keine UI-Bibliothek und kein Tailwind als Abhängigkeit. · Quelle: `package.json`
- `DESIGN.md` legt Farben, Abstände, Radien und Regeln fest, darunter: Farbe ist Zustand, das Wort steht neben der Farbe, höchstens ein primärer Knopf je Ansicht, keine Schatten.

## Hypothese

Wir glauben, dass Basis-Komponenten für die Meldungen einer Ansicht (Fehler mit Ausweg, leerer Zustand, Laden, Hinweis), zusammen mit einer Prüfung, die das rohe Muster in neuen Dateien meldet, für alle, die eine Ansicht bauen, dazu führen, dass eine neue Ansicht Ansage, Klasse und Ausweg nicht mehr selbst schreibt, bei gleichem Aussehen.

Widerlegt ist sie, wenn eines davon eintritt:

- Die vorhandenen Meldungen des ersten Bereichs lassen sich mit den Komponenten nicht ohne eigenes CSS für die Meldung ausdrücken.
- Dateien, die nach dem Inkrement im ersten Bereich dazukommen oder sich ändern, schreiben das Muster weiter selbst.
- Die Probe-Erweiterung des Schwesterplans braucht für Fehler, Leer und Laden eigenes Markup oder eigenes CSS.

Die riskanteste Annahme: dass eine Komponente ändert, was geschrieben wird. Das Repo spricht für die Prüfung und nicht für die Komponente allein (siehe oben: `LoadingNotice` gegen die Regel für UI-Text). Deshalb gehört die Prüfung zum kleinsten Inkrement.

## Ziel

| Beobachtbare Veränderung | Ausgangswert | Zielwert | Zeitpunkt | Quelle |
| --- | --- | --- | --- | --- |
| Im ersten Bereich schreibt keine Datei die Meldung einer Ansicht selbst (Ansage, Klasse, Ausweg) | `git-bar`: 16 von 33 Dateien; 22 Elemente mit Rolle; 13 Fehlertexte mit `alert` 4, `status` 5, ohne Rolle 4 | 0 Dateien; jede Fehlermeldung mit derselben Ansage | Ende des Inkrements, und wieder nach den nächsten zehn neuen oder geänderten Dateien des Bereichs | Zählskript der Bestandsaufnahme |
| Eine Erweiterung zeigt Fehler, Leer und Laden ohne eigenes Markup und CSS dafür | nicht möglich: keine Komponente im Paket, die Vorlage schreibt eine eigene Klasse | 0 eigene Regeln und 0 eigene Ansagen in der Probe-Erweiterung | Stufe 2 des Schwesterplans | Diff der Probe (dort A14) |
| Neue Dateien des ganzen Renderers, die eine Ansage selbst schreiben | 455 von 1346 in 30 Tagen | sinkt; ein Zielwert erst nach dem ersten Bereich | vier Wochen nach dem Inkrement | dieselbe Zählung über `git log --diff-filter=A` |

Der Ausgangswert für `git-bar` ist gezählt (Heuristik über den Namen im Ausdruck). Unbekannt ist, ob ein Nutzer die drei Ansagen unterscheidet.

## Umfang

Kleinstes Inkrement, das die Hypothese prüft:

- Basis-Komponenten für die Meldungen einer Ansicht: Fehler mit Ausweg, leerer Zustand, Laden, Hinweis. Sie nutzen die Werte aus `tokens.css`; das Aussehen bleibt gleich (Entscheidung 3).
- Ein Bereich stellt um. Vorschlag: `git-bar`, weil er schon eine Kern-Erweiterung ist (kein Umzug nötig) und alle drei Ansagen für Fehler nebeneinander hat. Kosten wäre der Bereich, der im Schwesterplan zuerst umzieht, hat aber nur 5 Dateien mit Meldungen.
- Eine Prüfung (ESLint), die im umgestellten Bereich das rohe Muster meldet.
- Herausgabe über `@minimap/extension-api`, als `unstable` (Entscheidung 4), für die Probe-Erweiterung des Schwesterplans.
- ~~Ein Versuch mit Nuxt UI als Abhängigkeit, als Wegwerf-Code: eine der Komponenten damit gebaut, gemessen mit `npm run budget`. Er entscheidet Entscheidung 2.~~ Entfällt mit Entscheidung 9.

Bewusst nicht im kleinsten Inkrement, aber im Plan:

- Knopf und Feld als Komponente. Ihr Vokabular trägt heute; ob eine Komponente mehr bringt, zeigt der erste Bereich.
- Der Dienst für Dialoge und Hinweise mit einem Wirt im Rahmen (Schwesterplan, Stufe 4 und A22).
- Die übrigen Bereiche; sie stellen um, wenn sie im Schwesterplan umziehen (Entscheidung 3).
- Schalter, Menü, Reiter, Tooltip, Statuswort.

Nicht enthalten:

- Die Regionen des Rahmens, das Ansichtsregister und die Naht zur Host-API; sie stehen im Schwesterplan ([A22](app-rahmen-als-huelle.md)).
- Ein neues Aussehen.
- Tabellen, Formulare mit Prüfung und Rechte, solange offen ist, was „Enterprise-Software“ als Maß heißt.

## Einschätzung

- Wert: Jede neue Ansicht schreibt weniger selbst, und Ansagen werden einheitlich; bei rund 100 neuen `.vue`-Dateien am Tag wächst der Bestand, der später umzustellen wäre.
- Belege: Der Stand je Muster ist gezählt. Dass ein Nutzer die Abweichung merkt, ist eine Annahme.
- Aufwand, grob: vier Komponenten, eine Lint-Regel, 16 Dateien in `git-bar`.
- Risiko: Die Komponente wird wie `LoadingNotice` umgangen; die Prüfung soll das verhindern.
- Richtung: passt zum Schwesterplan (A22) und zu `DESIGN.md` (das Wort steht neben der Farbe).

Empfehlung: **weiter**, mit dem kleinsten Inkrement als Prüfung der riskantesten Annahme. Vor G2 lohnt ein Blick in die laufende App auf drei bis fünf der gezählten Abweichungen (`npm run live`), damit aus der Annahme über den Nutzer ein Befund wird.

## Entwurf

Nuxt UI nach seiner Dokumentation (ui.nuxt.com, gelesen am 24.12.2026), als Vorbild für die Schnittstelle (Entscheidung 2):

- Version 4, MIT; über 125 Komponenten. Läuft ohne Nuxt in Vue mit Vite (`@nuxt/ui/vite`, `app.use(ui)`, die Wurzel in `<UApp>`); für Electron nennt die Dokumentation `router: false`.
- Der Installationsbefehl verlangt Tailwind CSS (Syntax der Version 4). Gebaut auf Reka UI und Tailwind Variants; das Plugin bringt automatische Importe mit. `theme.unstyled` nimmt die Klassen des Themes weg, Tailwind bleibt nötig.
- Muster: `UApp` als ein Wirt für Toasts, Tooltips und programmatische Überlagerungen; `useOverlay().create(Komponente).open(props)` gibt ein Promise mit dem Ergebnis; `useToast().add({ title, color, actions })`; Komponenten mit den Props `color`, `variant`, `size` und benannten Slots; semantische Farben.
- Nicht belegt: Zahlen zur Größe des Bündels.

## Entscheidungen

1. **Eigener Plan im selben Bereich** (Luis, 24.12.2026). Der Plan „App-Rahmen als reine Hülle“ hält nur die Naht (dort Entscheidung 42, A22).
2. **Nuxt UI ist zuerst Vorbild für die Schnittstelle** (Luis, 24.12.2026): ein Wirt wie `UApp`, `useOverlay` und `useToast`, Props `color`, `variant`, `size`, benannte Slots. Ob es Abhängigkeit wird, entscheidet ein Versuch in diesem Plan mit gemessener Größe des Bündels (dort Entscheidung 43). Nachtrag: Es wird keine Abhängigkeit (Entscheidung 9).
3. ~~**Erst die Bibliothek, dann je Bereich umstellen** (Luis, 24.12.2026): Ein Bereich stellt um, wenn er in Stufe 5 des Schwesterplans umzieht, bei gleichem Aussehen (dort Entscheidung 44).~~ · ersetzt am 24.12.2026 durch Entscheidung 10
4. **Erweiterungen bekommen die Komponenten über `@minimap/extension-api`** (Luis, 24.12.2026), als `unstable` markiert; zuerst die Kern-Erweiterungen (dort Entscheidung 45).
5. **Erst Wegfindung, dann Bau** (Luis, 24.12.2026). Geschnitten sind nur die Tickets bis zu den Anforderungen: der Befund in der laufenden App (67), der Versuch mit Nuxt UI (68, entfällt mit Entscheidung 9), das Nachschärfen von Problem und Ziel nach der Prüfung (69), das Urteil zu G1 und G2 (70) und die Anforderungen (71). Bau-Tickets folgen danach. Nachtrag: Der Umbau des Rahmens wartet nicht mehr auf Ticket 71 (Entscheidung 10).
6. **„Enterprise-Software“ heißt hier drei Dinge** (Luis, 24.12.2026): Die Meldungen einer Ansicht (Fehler, leer, laden, Hinweis) sehen gleich aus und werden gleich angesagt; alles ist mit der Tastatur bedienbar; der Fokus kehrt nach einem Dialog zurück. Tabellen, ein Formular-Framework und Rechte gehören nicht dazu. `PRODUCT.md` gilt weiter: heutiges Niveau der Barrierefreiheit, kein formaler Standard.
7. **Keine Toasts** (Luis, 24.12.2026). `DESIGN.md` („Don't add notifications“) gilt; Hinweise bleiben in der Ansicht oder laufen über die bestehenden Hinweise des Rahmens.
8. **Erst der Befund, dann alles andere** (Luis, 24.12.2026). Ticket 67 läuft zuerst und allein. Findet es nichts, was ein Nutzer merkt, endet der Plan nach G2, und es bleiben zwei kleine Tickets: `return-focus` als Vorgabe in `ui/ModalDialog.vue` und `LoadingNotice` ins Rezept. Nachtrag: Die beiden Tickets sind schon geschnitten (Entscheidung 12).
9. **Nuxt UI wird keine Abhängigkeit** (Luis, 24.12.2026). Es bleibt Vorbild für Architektur und Aufbau: ein Wirt, Dienste für Überlagerungen, Props und benannte Slots. Der Versuch (Ticket 68) entfällt; das schließt Entscheidung 2 (dort Entscheidung 68).
10. **Herausgabe und Umstellung gehören in diesen Plan** (Luis, 24.12.2026). Die Herausgabe über `@minimap/extension-api` ist nicht mehr Teil des Schwesterplans (dort Entscheidung 63). Die Umzüge dort warten nicht auf die Bibliothek (dort Entscheidung 62); stellt sie um, schneidet sie je Bereich ein eigenes Ticket. Das ersetzt Entscheidung 3.
11. **Die Rolle eines Fehlertexts folgt seinem Anlass** (Luis, 24.12.2026). Ein Fehler, der eine Aktion des Nutzers beantwortet, trägt `alert`; was im Hintergrund geschieht, trägt `status`. Die Regel kommt in `DESIGN.md` und in die Rezepte, auch wenn der Plan nach G2 endet (Ticket 73).
12. **Zwei kleine Tickets laufen sofort** (Luis, 24.12.2026), unabhängig vom Ausgang: `return-focus` als Vorgabe in `ui/ModalDialog.vue`, mit dem Befund aus der laufenden App zuerst (Ticket 74), und `LoadingNotice` in die Rezepte und in `AGENTS.md` (Ticket 75).


## Gates

Profil `komplex` (neuer Vertrag in der Erweiterungs-API, mehr als zwei Bereiche, eine Regel aus `docs/architecture.md` ändert sich), Einstieg in der Phase `discovery` (G1 und G2 sind nicht belegt); beides vom Nutzer bestätigt am 24.12.2026. Der Plan läuft auf dem Pull Request des Schwesterplans weiter (#357).

| Gate | Datum | Urteil | Wer | Beleg |
| --- | --- | --- | --- | --- |
| G1 | 2026-12-24 | offen | – | Problem nach `frame-problem` mit der Bestandsaufnahme der Muster. `review-plan problem` auf `c263e0234`: nicht erfüllt, ein P0 und drei P1 ([Bericht](../../../docs/review/plan-komponenten-bibliothek-2026-12-24.md)): Die Streuung im Code ist gezählt und hält der Nachzählung stand, aber dass sie jemanden hindert, ist nirgends beobachtet. Nicht eingearbeitet; die Antwort sind die Tickets 67 und 69, das Urteil Ticket 70 |
| G2 | 2026-12-24 | offen | – | Hypothese, Ziel und kleinstes Inkrement als Entwurf; der erste Bereich (`git-bar`) ist ein Vorschlag. `review-plan problem` auf `c263e0234`: nicht erfüllt, zwei P0 und sechs P1 ([Bericht](../../../docs/review/plan-komponenten-bibliothek-2026-12-24.md)): Keine der drei Zeilen des Ziels kann anders ausgehen als geplant, und das kleinste Inkrement enthält mehr, als die Hypothese braucht. Nicht eingearbeitet; die Antwort ist Ticket 69 (der Versuch mit Nuxt UI entfällt, Entscheidung 9), das Urteil Ticket 70 |

## Offene Fragen

Die Prüfung vom 24.12.2026 ([Bericht](../../../docs/review/plan-komponenten-bibliothek-2026-12-24.md)) nennt 3 Befunde P0, 8 P1 und 3 P2 und empfiehlt G1 und G2 als nicht erfüllt. Sie widerspricht der „Einschätzung“ oben in zwei Punkten: Ein Schaden ist nicht beobachtet, und für die Komponente gegen die billigeren Wege (gemeinsame Klasse mit Prüfung, Vorgabe und Rezept, Zustand als Daten) nennt der Plan keinen Grund. Nichts davon ist in Problem, Hypothese, Ziel und Umfang eingearbeitet; das ist Ticket 69. Aus der Prüfung offen:

- Welche Ansage gehört dem Rahmen (A8 des Schwesterplans) und welche der Komponente in der Ansicht? Für Fehler beantwortet mit Entscheidung 11; der Rest: Ticket 69.
- Welche der 12 Dateien in `components/ui/` sind Basis-Komponenten im Sinn von A22, und wo liegen die neuen? Beantwortet Ticket 71.
- `DESIGN.md` sagt „Don't add notifications“; das Vorbild `useToast` steht dagegen. Beantwortet mit Entscheidung 7: keine Toasts.
- Vorhandene Wege, die der Plan nicht nennt: `use-announcer`, die Regel in `stores/notices.ts`, die Regel in `.impeccable/design-full.md`, `PaneViewMode` mit `notice`. Beantwortet Ticket 69.

Aus dem Entwurf offen:

- Der erste Bereich: `git-bar` (Vorschlag) oder Kosten? Beantwortet Ticket 71.
- Was heißt „Enterprise-Software“ als Maß: welche Eigenschaften soll die Bibliothek sichern (Barrierefreiheit, Tastatur, Formulare, Tabellen, Rechte)? Beantwortet mit Entscheidung 6.
- Wie verhält sich eine Basis-Komponente zum CSS des Design-Systems: Sie nutzt dessen Klassen, oder sie ersetzt sie? Beantwortet Ticket 71.
- Nuxt UI als Abhängigkeit: Größe des Bündels gegen das Budget des Einstiegs, Tailwind neben den eigenen CSS-Modulen, die Regeln aus `DESIGN.md`. Beantwortet mit Entscheidung 9: keine Abhängigkeit.
- Welche Dienste gibt der Rahmen heraus (Dialog öffnen und Ergebnis erwarten, Hinweis zeigen, Fehler melden), und wie verhalten sie sich zu `stores/dialogs.ts`, `stores/notices.ts` und `stores/overlays.ts`? Beantwortet Ticket 71.
- Entscheidung 3 nennt Stufe 5 des Schwesterplans als Zeitpunkt des Umstellens. `git-bar` zieht nicht um; gilt für Bereiche, die schon Kern-Erweiterung sind, „jederzeit“? Beantwortet mit Entscheidung 10.
