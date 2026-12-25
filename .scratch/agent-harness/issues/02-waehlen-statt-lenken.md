# 02: Wählen statt Lenken: Verhaltensmodell und freie Schleife

**What to build:** Trägt die Trennung „Behavior Tree oder GOAP wählt den nächsten Auftrag, das Modell löst ihn frei“ die Fälle aus agents-actors-and-personas/49, ohne dass das Verhaltensmodell in den Turn eingreift?

**Type:** research

**Blocked by:** 01

**Status:** resolved

[Spannungsfeld](../research/freehand/uebernahme.md#spannungsfeld-freehand-gegen-behavior-tree-und-goap) · [agents-actors-and-personas/49](../../agents-actors-and-personas/issues/49-verhaltenssteuerung.md) · [agents-actors-and-personas/58](../../agents-actors-and-personas/issues/58-agent-editor.md) · [Verhalten und Planung](../../agents-actors-and-personas/specs/agent-runtime.md#verhalten-und-planung)

## Abnahmekriterien

- [x] Die aufgezeichnete Folge aus Ticket 49 (Auswahl, Zielwechsel, Rückfrage, abgelehnter Vorschlag, Rechteentzug) ist mit H1 durchgespielt. Jede Entscheidung fällt zwischen zwei Läufen, oder der Fall ist als Gegenbeispiel festgehalten.
  - Prüfung: review · Tabelle Fall → Entscheidungspunkt → Ebene · manual
  - Beleg: manuell · Tabelle mit zehn Fällen (Fall → Ereignis der Vorprobe → Entscheidungspunkt → wer entscheidet → Ebene → Urteil) in [research/waehlen/ergebnis.md](../research/waehlen/ergebnis.md#fall-für-fall); Durchgang auf Papier an der Vorprobe aus 49, weil es noch keine aufgezeichnete Folge gibt; Rechteentzug ist als Gegenbeispiel festgehalten
- [x] Der Aktionsraum des Verhaltensmodells ist als Liste benannt: Auftrag, Agent, Rolle, Ausschnitt, Grenzen, Zeitpunkt. Freigaben und Inhalte eines Turns gehören nicht dazu.
  - Prüfung: standard · Liste steht in der Spec · manual
  - Beleg: manuell · Leitidee 2 und H2 in der Spec, vom Nutzer am 2026-12-19 als verbindlich angenommen
- [x] H2 (Struktur je Modellstufe) ist als Experiment für den Harness-Prüfstand formuliert oder begründet verworfen.
  - Prüfung: standard · Verweis auf harness-evaluation/02 · manual
  - Beleg: manuell · als Experiment formuliert in [harness-evaluation/02](../../harness-evaluation/issues/02-vorlage-je-modellstufe.md) (knappe gegen ausführliche Autopilot-Vorlage, mindestens zwei Modellstufen, Prüfstand aus harness-evaluation/01); der rote Check (Fall 9) zeigt, dass die Vorlage den Ablauf im Turn vorgibt und deshalb dorthin gehört
- [x] Das Ergebnis ist mit Ticket 49 abgestimmt. Es entsteht kein zweiter Vergleich daneben.
  - Prüfung: review · Kommentar in 49 verweist hierher · manual
  - Beleg: manuell · Kommentar in agents-actors-and-personas/49

## Comments

2026-12-19 · Recherche erledigt, zwei Kriterien offen, weil die Recherche nur dieses Ticket und `research/waehlen/` schreiben durfte. Status bleibt, bis beides übertragen ist.

- **Kriterium 2:** Die Liste steht in [ergebnis.md](../research/waehlen/ergebnis.md#aktionsraum-des-verhaltensmodells), noch nicht in der Spec. Vorschlag für Leitidee 2 in `spec.md`: „**Wählen statt Lenken.** Behavior Tree, GOAP oder einfache Regeln wählen an den Entscheidungspunkten eines Laufs (begonnen, wartet, beendet) den nächsten Auftrag: Auftrag, Agent, Rolle, Ausschnitt, Grenzen und Zeitpunkt. Grenzen setzen sie nur enger, als die Person sie vorgegeben hat. Wie der Auftrag gelöst wird, entscheidet das Modell. Freigaben, Antworten auf offene Fragen eines Laufs, Inhalte eines Turns und das Anwenden von Vorschlägen gehören nicht zum Aktionsraum. Das Verhaltensmodell greift nie in einen Lauf ein. Im Lauf greift nur die Person ein (Lenken, Einreihen, Unterbrechen, Stopp, Widerruf); den Widerruf setzt der Rechtebesitzer im Host durch ([02](02-waehlen-statt-lenken.md)).“
- **Kriterium 4:** Kommentar für `agents-actors-and-personas/49`: „19.12.2026 · [agent-harness/02](../../agent-harness/issues/02-waehlen-statt-lenken.md) hat Auswahl, Zielwechsel, Rückfrage, abgelehnten Vorschlag und Rechteentzug auf Papier mit „Wählen statt Lenken“ durchgespielt. Der Vergleich hier läuft innerhalb dieses Aktionsraums (Auftrag, Agent, Rolle, Ausschnitt, Grenzen, Zeitpunkt); Freigaben und Inhalte eines Turns bleiben draußen. Der Vorprobe fehlen für die ganze Folge die Ereignisse „Auswahl geändert“ und „Ziel geändert“. [Ergebnis](../../agent-harness/research/waehlen/ergebnis.md)“
- **Grenze:** Eine aufgezeichnete Folge aus 49 gibt es noch nicht. Der Durchgang stützt sich auf die Vorprobe (`probe.test.mjs`), auf `agent-runtime.md`, auf `zusammenarbeit.md` und auf den gebauten Autopiloten. Ausgeführt wurde nichts.
- **Fragen an den Nutzer:** (1) Darf das Verhaltensmodell bei einem Zielwechsel einen Stopp beantragen, den die Person bestätigt, oder läuft ein überholter Auftrag immer zu Ende? (2) Gilt „Grenzen nur enger“ auch für den Rechtemodus des Autopiloten? (3) Soll das Ticket „H1“ und „H2“ der Recherche durch die Namen der Grundsätze ersetzen, damit sie nicht mit H1–H8 der Spec verwechselt werden? (4) Ist ein Actor am Board ein Lauf je Beitrag (M) oder eine lange native Session (N)? Im zweiten Fall käme ein Moduswechsel mitten im Lauf an (44, Draft-PR #79).

2026-12-19 (Orchestrator) · Nutzerentscheidungen: H2 verbindlich mit der geschärften Leitidee 2; (1) Stopp nur vorschlagen, die Person bestätigt; (2) Grenzen und Rechtemodus nur enger; (3) H1/H2 der Recherche meinen hier „Wählen statt Lenken“ und „Struktur je Modellstufe“, nicht H1–H8 der Spec; (4) ein Actor am Board ist ein Lauf je Beitrag (M), Hinweis an whiteboards/44.

2026-12-23 · Nachtrag: M2 und M4 der [Minimap-Agenten](../../agents-actors-and-personas/specs/minimap-agenten.md) erweitern H2. Die Wahl trifft ein Behavior Tree ohne GOAP; das Mini-Brain führt lesende Operationen und Antworten aus Vorlagen selbst aus und Wirkungen bis zur erteilten Stufe. „Rechtemodus nur enger“ bindet das Verhaltensmodell, nicht die Person ([cli-aufrufe](../../cli-aufrufe/spec.md) Q49, abgeleitet). Der Durchgang der zehn Fälle bleibt gültig; [70](../../agents-actors-and-personas/issues/70-spike-takt-und-nachspielen.md) spielt sie nach.

## Answer

**Nummerierung.** Die Kriterien zählen nach der Recherche: „H1“ ist dort „Wählen statt Lenken“ (in der Spec H2, Leitidee 2), „H2“ ist „Struktur je Modellstufe“.

**Kurz:** Ja. Urteil: **bestätigen, Wortlaut der Leitidee 2 anpassen.** Bei keinem der zehn Fälle greift das Verhaltensmodell in einen Turn ein: sechs sind getragen, drei mit einer Änderung an Daten, einer (Rechteentzug) ist Gegenbeispiel zur Zeitregel. Im Lauf greift nur die Person ein (Lenken, Einreihen, Unterbrechen, Stopp über den Composer, Widerruf über den Rechtebesitzer im Host). Das liegt außerhalb des Aktionsraums. Nicht geprüft ist der Actor am Board als lange native Session (offene Frage 4). Einzelheiten, Aktionsraum und Bautickets stehen in [research/waehlen/ergebnis.md](../research/waehlen/ergebnis.md).

| Fall | Entscheidungspunkt | Wer | Ebene | Urteil |
|---|---|---|---|---|
| Auswahl (A2, Gegenprobe durch Sam) | vor dem Lauf; ohne Freigabe nur eine Anfrage | Verhaltensmodell, Freigabe durch die Person | H, Lauf auf M | getragen |
| Zielwechsel | nächster Entscheidungspunkt; ein laufender Auftrag endet, sein Ergebnis gilt als überholt | Verhaltensmodell; Abbruch nur durch die Person | H | getragen mit Änderung: Ziel-ID im Auftrag; offen ist, ob das Modell einen Stopp beantragen darf |
| Rückfrage | Wartepunkt; zusätzlicher Kontext braucht eine neue Freigabe | Person antwortet, nie das Verhaltensmodell | M, N, H | getragen |
| Abgelehnter Vorschlag | vor oder nach dem Lauf | Person; danach neue Wahl | H | getragen mit Änderung: Ablehnung als Tatsache im Weltzustand, kein Umweg ohne Freigabe |
| Rechteentzug | **im Lauf**: Wirkungen sperren, abbrechen, verspätetes Ergebnis verwerfen | Person und Rechtebesitzer | H über N und M; auf T nur Prozess stoppen | Gegenbeispiel zur Zeitregel, bestätigt den Grundsatz |
| Person tippt noch, Ausschnitt geändert, Gegenprobe fehlt, roter Check, Ausgang unklar | vor oder nach dem Lauf | Verhaltensmodell oder Host | H | getragen (Zeitpunkt umfasst auch die Zustellung) |

**Aktionsraum:** Auftrag (mit Ziel-ID und Ausgangsstand), Agent, Rolle (mit Vorlage der ersten Nachricht), Ausschnitt, Grenzen (nur enger als die Decke der Person), Zeitpunkt (auch „abwarten“ und Zustellung zurückhalten). Nicht dazu gehören Freigaben, Antworten auf offene Fragen eines Turns, Inhalte eines Turns, das Anwenden von Vorschlägen sowie Umlenken oder Abbrechen eines Laufs.

**Der Autopilot ist schon ein solcher Wähler:** `autopilotQueue` und `ticketsToStart` wählen Auftrag und Zeitpunkt (Q1, Q2, Q7, Q9, Q24), `autopilotTemplate` die Rolle (Q25, Q26), der Worktree den Ausschnitt (Q6), Gleichzeitigkeit und `autopilotPermissionMode` die Grenzen (Q8, Q15). In laufende Sessions greift er nie ein (Q20, Q24).

**Empfehlung:** „Wählen statt Lenken“ als verbindlich bestätigen und den Wortlaut präzisieren: (1) Entscheidungspunkte „begonnen, wartet, beendet“ statt „zwischen zwei Läufen“; (2) im Lauf greift nur die Person ein, nie das Verhaltensmodell, und den Widerruf setzt der Rechtebesitzer durch; (3) Grenzen nur enger. Welcher Mechanismus wählt (Regeln, Behavior Tree, GOAP), bleibt der Vergleich in 49. Das Lenken über die erste Nachricht misst harness-evaluation/02.

**Folgende Bautickets (nicht angelegt):** Aktionsraum als Schema mit reiner Wahlfunktion (agents-actors-and-personas, nach 49); Ereignisse „Auswahl geändert“ und „Ziel geändert“ in der Vorprobe (Teil von 49); ADR mit den Glossareinträgen **Aktionsraum** und **Entscheidungspunkt** (agent-harness); Autopilot-Wahl auf dieselbe Auftragsform abbilden (always-on-agents, erst bei einem zweiten Wähler).
