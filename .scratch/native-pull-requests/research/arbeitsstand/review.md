# Bedienprüfung des Clickdummys · 21. Dezember 2026

Ausgangsstand 1420a8168 · [Entwurf](../../prototype/arbeitsstand/README.md) · [Entscheidungen Q111 und Q112](../../spec.md#entscheidungen-aus-der-bedienprüfung)

## Was sich verändert hat

Der Reiter „Review“ öffnet jetzt nur die Prüfung. Wer den PR in eine andere Stufe versetzen möchte, nutzt die beschriftete Auswahl im Kopf. Beim CSV-Vergleich bleiben Abweichung und nächster Schritt gemeinsam sichtbar. Der Composer folgt direkt. Die Rückkehr aus einer früheren Session ändert das Schreibziel nicht.

| Vorher · 390 × 844 | Nachher · 390 × 844 |
| --- | --- |
| ![Navigation verdrängt den Prüfpunkt](../../assets/arbeitsstand/review-vorher.png) | ![Prüfergebnis, Aktion und Composer im ersten Bildschirm](../../assets/arbeitsstand/review-nachher.png) |

| Breite × Höhe | Ganze PR-Zeilen bei 16 PRs | Unterkante der Aktion „Korrektur anfordern“ |
| --- | --- | --- |
| 1280 × 900 | 9 → 11 | 603 → 426 px |
| 700 × 900 | 9 → 12 | 636 → 452 px |
| 390 × 844 | 2 → 10 | 1103 → 512 px |

Gemessen im Browser anhand der sichtbaren Zeilen und der Position der Aktion bei Einstieg über den Hash. Die Werkbank legt „Prototyp“ rechts unten über die Ansicht. Dieser Knopf gehört nicht zur App. Bei 1030 × 900 lag die Aktion nach dem Feinschliff bei 426 px. Die vier Ansichten Startseite, Liste mit Lastdaten, Review und Autopilot hatten bei allen vier Breiten keinen horizontalen Überlauf im Hauptinhalt.

## Befunde vor der Überarbeitung

Der CSV-Vergleich, die Liste mit 16 PRs und die getrennte Merge-Bestätigung passen zu Minimap. Das größte Risiko entsteht beim Wechsel zwischen PRs. Eine begonnene Notiz oder ein Auftrag kann am falschen Ziel landen.

| Heuristik | Punkte | Nächster Punkt |
|---|---|---|
| Status | 2 | F5, F7 |
| Sprache | 4 | – |
| Kontrolle | 3 | F12 |
| Konsistenz | 2 | F1, F9 |
| Prävention | 1 | F1–4, F6 |
| Wiedererkennen | 3 | F10 |
| Effizienz | 2 | F8 |
| Übersicht | 3 | F11, F15 |
| Fehlerbehebung | 2 | F13 |
| Hilfe | 2 | F14 |

## Prioritäten

Verwechslung von Stufe und Reiter vermeiden. Entwürfe, Ziel und laufende Aufträge schützen. Der Review zeigt fünf Stufen, sechs Tabs und einen Composer gleichzeitig. Das beeinträchtigt Gliederung und Hierarchie. Wer schnell wechselt, riskiert eine Stufenänderung. Bei Tastaturbedienung geht der Fokus verloren. Bei mehreren Agenten sind vermeintliche Neustarts irritierend. Der verständliche Soll-Ist-Vergleich führt zum Aha-Moment, nach der Freigabe fehlt eine eindeutige Rückmeldung.

## Alle Befunde

| ID | Priorität | Beobachtung und Korrektur |
|---|---|---|
| F1 | P1 | Detailkopf · Stufenwechsel und Navigation trennen |
| F2 | P1 | Vorbereiteter Auftrag überschreibt Eingabe · Entwurf erhalten |
| F3 | P1 | Historie reaktiviert gemergtes Ziel · schreibgeschützt öffnen |
| F4 | P1 | Diskussion · Notizen je PR halten |
| F5 | P1 | Verlauf meldet Neustart · ursprünglichen Anbieter zeigen |
| F6 | P1 | Zweite Übergabe ersetzt Aufträge · Doppelstart sperren |
| F7 | P2 | Review-Ergebnis als Text ankündigen |
| F8 | P2 | 22 Tab-Schritte und Fokusverlust · Sprung zum Prüfpunkt |
| F9 | P2 | Auswahlzustände für Stern und Navigation zugänglich machen |
| F10 | P2 | Kontext und Anbieter als Auswahl kennzeichnen |
| F11 | P2 | Bei 700 px Navigation gekürzt, Historie isoliert · Kopf verdichten |
| F12 | P2 | Abbruch bei Neuanlage ergänzen |
| F13 | P2 | Leere Suche zurücksetzbar machen |
| F14 | P2 | Offline-Sperre vor Ort begründen |
| F15 | P3 | Helle Trennlinie beruhigen |
| F16 | P2 | H1 → H3 im Review · Fortschritt als Status |
| F17 | P3 | 23px und 6px in Flow.vue an Typografie und Radien der App angleichen |

Quellscan 0 primäre Befunde, 2 Hinweise. Browser 8 Warnungen in 6 Ansichten, davon 6 pauschale Schriftwarnungen und 2 Überschriftensprünge. Der Schriftname allein ist kein Mangel.

Wie lässt sich die Stufe beim Lesen schützen? Wo bleibt das Ziel auch nach dem Wechsel sichtbar?

## Nachprüfung

- **F1–F6** · In Edge durchgeklickt. Reiterwechsel lässt die Stufe unverändert. PR #41 und #46 behalten getrennte Notizen. Ein vorhandener Eingabeentwurf übersteht die Auftragsvorbereitung. Nach dem Merge von #41 zeigt die alte Session Codex als ursprünglichen Anbieter. Die nächste Nachricht geht an die Vorschau. Die zweite Übergabe ist während laufender Aufträge gesperrt.
- **F7–F10** · Beim direkten Einstieg in den Review genügt ein Tab vom fokussierten Prüfstatus zur Aktion. Korrektur, Nachprüfung und Freigabe mit Enter durchlaufen. Der Fokus kehrt nach jedem Schritt zum Ergebnis zurück. Stern, Auswahl und aktive Reiter haben programmatisch lesbare Zustände.
- **F11–F14** · Den Projektzugriff bei 390 px, den Abbruch beider Neuanlagen, die Rückkehr aus der leeren Suche und die Offline-Sperre vor dem Merge geprüft. Der Eingabeentwurf bleibt beim Wechsel des PRs erhalten.
- **F15–F17** · Vergleich, Überschriftenfolge und Layout anhand von Screenshots und Markup geprüft. Der erneute Quellscan von Flow.vue und main.ts liefert keine Treffer.

Die Ausgangsbewertung wurde nicht erneut erhoben. Die Browserläufe verwenden Beispieldaten. Die simulierten Übergaben belegen weder ein echtes GitHub-Ergebnis noch eine Sperre im Hauptprozess. Der Nutzer hat den Entwurf am 21. Dezember 2026 auf Stand 79e653204 visuell abgenommen.
