# Vom Whiteboard zur Abnahme

Erste Discovery zum [digitalen Produktstudio](produktstudio.md) · 15. Dezember 2026 · [Untersuchter Stand auf main](https://github.com/MichaelKayos/Minimap/tree/a59cd3420e661c8e3fd17af13a6904a09517fb42)

**Empfehlung · weiter untersuchen (`research-more`), geringe Sicherheit.** Zuerst an echten Übergaben prüfen, wo Entscheidungen verloren gehen. Dann das gemeinsame Whiteboard mit einer einfacheren Lösung vergleichen. Bei dieser liegt dem vorhandenen Studioauftrag eine unveränderliche Klickfolge mit Begründung bei. Die Entscheidung über den Bau des Produktstudios bleibt offen.

## Woran wir den Nutzen erkennen würden

Eine Person entwirft A und B, gibt A2 frei und arbeitet an A3 weiter. Eine andere Person prüft die Umsetzung. Kann sie ohne Code und ohne Rückfrage erklären, welcher Stand gilt, warum er gewählt wurde und wo die Umsetzung abweicht?

Ein konkreter Testfall ist [das Verlassen einer geänderten Datei](user-flows.md#18a-datei-bearbeiten). Die Prüfung muss bemerken, wenn „Abbrechen“ die Ansicht wechselt. Ein zweiter, fehlerfreier Schritt deckt Fehlalarme auf. So prüfen wir Verhalten, auch wenn die Screenshots gleich aussehen.

## Worauf wir aufbauen können

| Befund | Konsequenz für den Entwurf |
|---|---|
| **F-028, F-015** · Das Studio hält [Rückmeldungen mit Revision](../src/shared/studio/handoff-result.ts) fest, schreibt einen [Auftrag](../src/shared/studio/handoff.ts) und führt Ergebnisse [zur Prüfung](../src/shared/studio/handoff-review.ts). | An diesem Auftrag die vereinbarte Variante und den Schritt referenzieren. Ein abgeschlossener Agentenlauf, die Erlaubnis zur Tab-Bedienung und die fachliche Abnahme sind drei getrennte Entscheidungen. |
| **F-019** · Beim [Zusammenführen zweier Canvas-Stände](../src/shared/canvas/merge.ts) gewinnt die Bearbeitung eines Knotens gegen seine gleichzeitige Löschung ohne Konflikthinweis. | Einen Actor-Beitrag zunächst als Vorschlag mit Ausgangsstand behandeln. Ist der Knoten inzwischen gelöscht, die Übernahme stoppen und den Konflikt zeigen. |
| **F-022** · Der [Workflow-Assistent](../src/renderer/src/components/workflows/assistant/WorkflowAssistant.vue) übergibt die Diagrammdefinition und optional eine Auswahl an den Store. Er erkennt veraltete Antworten. | Separat zeigen, worauf der Actor fokussiert ist und welchen Kontext er lesen darf. Was tatsächlich ein Modell erreicht, ist gesondert zu prüfen. |

Die drei Beobachtungen beziehen sich auf Quellcode im Hauptzweig. Eine veröffentlichte Version wurde nicht nachgewiesen. Die [bestehende Recherche zum Studio](../.scratch/design-studio/research/README.md) behandelt bereits Feedback, Chat, Prototypen und technische Vorversuche.

## Was andere Werkzeuge zeigen

| Vergleich | Belegter Teil des Ablaufs | Frage für Minimap |
|---|---|---|
| [Miro Prototypes](https://help.miro.com/hc/en-us/articles/26654269713682-Miro-Prototypes) | Aus Boardinhalten bearbeitbare Ansichten entwickeln und verknüpfte Screens durchklicken. | Ist die Markierung im Entwurf später am selben Schritt prüfbar? |
| [Codex und Figma](https://developers.openai.com/blog/building-frontend-uis-with-codex-and-figma) und [Google Stitch](https://blog.google/innovation-and-ai/models-and-research/google-labs/stitch-updates/) | Anbieter zeigen Wege zwischen Entwurf und Entwicklung. | Reicht die Verknüpfung eines externen Entwurfs mit dem Auftrag? |
| [Chromatic UI Review](https://www.chromatic.com/docs/review/) und [reg-suit](https://github.com/reg-viz/reg-suit) | Zweige oder Referenzbilder mit einem neuen Stand vergleichen. | Was passiert, wenn beide Implementierungen denselben fachlichen Fehler enthalten? |

Die Quellen belegen Teilfunktionen. Der Nutzen der Kombination für Minimap bleibt offen. In der [Stack-Overflow-Umfrage 2026](https://survey.stackoverflow.co/2026/ai/data) knüpften 48 % der 14.304 Antworten auf die Vertrauensfrage ihr Vertrauen an leicht überprüfbare KI-Ergebnisse. Die [Stichprobe](https://survey.stackoverflow.co/2026/methodology) erlaubt keine Aussage darüber, wie viele Kreativverantwortliche ein integriertes Studio nutzen würden.

**F-001 bis F-004** · Im [Bericht einer Designperson](https://reddit.com/r/UXDesign/comments/1hs8kd1/figma_handoff_is_a_nightmare/) gehen beim Kopieren Inhalte verloren. Eine [zweite Person im selben Thread](https://reddit.com/r/UXDesign/comments/1hs8kd1/comment/m5659rs/) kommt mit separaten Dateien zurecht und beschreibt viel Synchronisationsaufwand. Beide Berichte stammen aus demselben Kanal. Weder sie noch das eigene Discovery-Gespräch belegen, wie häufig Minimap-Teams den Grund für eine Entscheidung verlieren. Verantwortlichkeiten oder Pflegegewohnheiten könnten den Unterschied erklären.

## Welche Wege wir vergleichen

```mermaid
flowchart TD
    Ziel["Gewählten Stand und Abweichung erklären"] --> Wahl["Entscheidung erhalten"]
    Ziel --> Kontrolle["Umsetzung verlässlich prüfen"]
    Wahl --> Link["Fixierter Verweis im Studioauftrag"]
    Wahl --> Board["Feature-Whiteboard mit einem Actor"]
    Kontrolle --> Link
    Kontrolle --> Board
    Wahl -.-> Heute["Heutige Übergabe als Vergleich"]
    Kontrolle -.-> Heute
    Heute --> E1["EXP-01 · Problem und Aufwand"]
    Link --> E4["EXP-04 und EXP-05 · Fehlererkennung und Wiederwahl"]
    Board --> E4
    Board --> E2["EXP-02, EXP-03 und EXP-06 · Kontrolle und Konflikte"]
```

## Versuchsplan

Alle Zahlen sind Vorschläge für die Auswertung vor dem ersten Versuch. Es liegen keine Testergebnisse vor. Über die Schwelle für eine Produktfreigabe entscheiden die Produktverantwortlichen nach der Ausgangsmessung.

| Versuch | Vorgehen | Wann wir weitergehen |
|---|---|---|
| **EXP-01 · Bedarf** | Acht unabhängige Teams zeigen ihre letzte UI-Übergabe aus den vergangenen vier Wochen. Vor jeder Demo nach konkreten Rückfragen, Zeit und Nacharbeit suchen. Auch erfolgreiche Übergaben dokumentieren. | Mindestens fünf belegen ungefragt einen verlorenen Stand oder Grund mit Nacharbeit. Bei höchstens zwei Fällen die Investition zurückstellen. |
| **EXP-02 · Kontrolle** | Sechs Personen zeigen auf einen mehrdeutigen Pfad, erklären Lesebereich und Eingriff und nehmen die Änderung zurück. Zwei bedienen primär per Tastatur. | Mindestens fünf bewältigen die Aufgabe ohne Hilfe, darunter beide Tastaturnutzenden. Bei blockiertem Bedienweg zuerst den Entwurf ändern. |
| **EXP-03 · Konflikte** | Sechs synthetische Fälle in beiden Reihenfolgen prüfen. Verschieben, Umbenennen, Löschen, parallele Notiz, Doppelsendung und Neustart. | In allen zwölf Läufen bleiben Referenz und fremde Änderungen erhalten. Keine stille Überschreibung oder Doppelung. |
| **EXP-04 · Abnahme** | Sechs Prüfende bearbeiten drei vergleichbare Fälle mit heutigen Unterlagen, festem Verweis und simuliertem Board. Alle sechs Reihenfolgen verteilen. Zeit, Hilfen und Fehlfreigaben getrennt messen. | Mindestens fünf finden am Board Stand, Grund und Fehler und erkennen den korrekten Schritt. Keine falsche Freigabe. Bei Gleichstand den Verweis bevorzugen. |
| **EXP-05 · Wiederwahl** | Sechs Teams erhalten bei einer zweiten Übergabe freie Werkzeugwahl. Beobachten, womit sie die Aufgabe abschließen. | Mindestens vier wählen erneut das Board. Bei höchstens einem den Verweis vertiefen. |
| **EXP-06 · Grenzen** | Zwei Testumgebungen, je ein Import, eine Expertenanfrage, Rechteentzug und Stopp. Lokaler Modellersatz protokolliert den übergebenen Kontext. | Kein fremder Inhalt und keine unzulässige Folgeaktion in allen acht Fällen. Sonst Delegation sperren. |

Unvollständige Stichproben und Zwischenwerte bleiben offen. Die kleinen Versuche sollen grobe Fehlannahmen aufdecken. Sie liefern keine repräsentativen Marktanteile. Echte Unterlagen nur mit Zustimmung zeigen lassen. Für die Auswertung genügen anonymisierte Fallnummern und Messwerte.

## Was vor einer Umsetzung entschieden werden muss

1. **Bedarf belegen.** Für EXP-01 ein einheitliches Protokoll für Ausgangsstand, Entscheidungsgrund, Rückfrage, Dauer und Folge vorbereiten.
2. **Den kleinsten vollständigen Ablauf erproben.** Zwei Notizen, ein Actor-Vorschlag, zwei Varianten, eine bewusst fixierte Fassung und ein abweichender Schritt im Studio reichen für den Vergleich. Die Assistenz darf im Versuch offen simuliert werden.
3. **Grenzen prüfen.** Auftrag und Stopp müssen auch für hinzugezogene Experten gelten. Vorlagen enthalten Daten und erteilen keine Rechte. Vor echten Modellzugriffen sind Anbieter, Speicherung, Kosten und erlaubte Inhalte zu klären.

Erst wenn sich der zusätzliche Nutzen gegenüber dem Verweis zeigt, lohnt sich eine Entscheidung über das gemeinsame Board. Mehrere autonome Actors, Sprache, animierte Präsenz, geteilte Templates und eine komplexe Planungslogik brauchen jeweils eigene Nachweise.

## Methode und Grenzen

Eine begleitete Standarditeration mit sieben getrennten Perspektiven untersuchte Problem, Vergleichsangebote, Markt, Produktpassung, Machbarkeit, Bedienung und Risiken. Eine unabhängige Gegenlese prüfte die zusammengeführten Befunde. Die Quellen umfassen das Produktgespräch, Repository, Herstellerdokumentation, öffentliche Erfahrungsberichte und eine Entwicklerumfrage. Eine Feldstudie, ein technischer Versuch und eine Aufwandsschätzung stehen aus.
