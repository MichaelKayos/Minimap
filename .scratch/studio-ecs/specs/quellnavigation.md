# Von der Laufzeit zur geprüften Quelle

Stand 23.12.2026 · [Ticket 15](../issues/15-inventar.md) · Profil: komplex · [Basis 565b2ce70](https://github.com/MichaelKayos/Minimap/commit/565b2ce704dfdc251cd1813e3cef8c435dd6ee93)

## Problem

Die [Laufzeitenansicht](../../../src/renderer/src/components/studio/model/InventoryDetails.vue) zeigt Abonnements und weitere Verbraucher. Die Wächterkennung beschreibt die gemeinsam genutzte Überwachung. Die Nutzerin kann daraus noch keine konkrete Quellfassung öffnen. Insbesondere können zwei Verbraucher denselben Wächter nutzen und an unterschiedlichen Stellen angemeldet sein.

## Hypothese

Wenn das Studio Quelle und beobachtete Anmeldung getrennt zeigt, kann eine Person von einer Meldung zur richtigen Stelle gelangen, ohne den Code zu durchsuchen. Widerlegt ist die Hypothese, wenn eine gleichnamige Datei, ein anderer Branch oder der andere Verbraucher geöffnet wird.

## Ziel

Ausgangswert auf der Basis sind null direkte Quellsprünge für die beiden Beispiele. Ziel sind zwei richtige Zuordnungen und kein falscher Sprung nach einem Versionswechsel. Prüfen vor der Abnahme mit einer lokalen Kopie von Minimap. Die Wirkung im Alltag ist unbekannt.

## Umfang

Erster Durchlauf im Studio für die zwei Anmeldungen im Board. Kein allgemeiner Repository-Scan. Der [Quellenvergleich der Markierungsregel](../../../src/main/studio/model-evidence.ts) zeigt bereits, wie ein eindeutiger Anker über den Port geprüft wird. Die Quellzuordnung darf weder das Ereignisrecht noch die Agenten-API erweitern.

## Anforderungen

- **A1** · muss · Die Ansicht unterscheidet Quellhinweis, bestätigte Registrierung und tatsächliche Meldung. Die Wahl des Verbrauchers bestimmt die Fundstelle, auch bei gleicher Wächterkennung. · Quelle: [Aktivitätsbilanz](../research/registrierungen-317.md)
- **A2** · muss · Vor dem Öffnen die gewählte Umgebung, den relativen Pfad, den eindeutigen Anker und die gelesene Dateifassung prüfen. Bei Entzug, Wechsel, fehlender Datei oder mehreren Treffern keinen Sprung ausführen. · Quelle: [Ticket 15](../issues/15-inventar.md)
- **A3** · muss · Ein neuer Zuordnungsvorschlag zeigt den Unterschied zur bisherigen Fassung. Erst ausdrückliches Speichern mit passender Ausgangsrevision darf sie verändern. · Quelle: [Produktmodell](../../../src/main/studio/product-model.ts)

## Entwurf

| Verbraucher | Basisbefund in Minimap | Gegenprobe |
| --- | --- | --- |
| `workflow.config` | [Anmeldung der Konfiguration](https://github.com/MichaelKayos/Minimap/blob/565b2ce704dfdc251cd1813e3cef8c435dd6ee93/src/main/workflow/watch.ts#L184) | Wechsel zum Board trotz gemeinsamer Überwachung |
| `workflow.board` | [Anmeldung der Ticketquelle](https://github.com/MichaelKayos/Minimap/blob/565b2ce704dfdc251cd1813e3cef8c435dd6ee93/src/main/workflow/watch.ts#L284) | Gleichnamige Datei in einer anderen Umgebung |

Die Zeilen sind Belege der Ausgangsfassung. Der produktive Sprung darf keine dieser Zeilennummern als Konstante übernehmen.

1. A1 und A2 im Hauptprozess über die bestehende Projektberechtigung und den Dateizugang prüfen. Im Ergebnis nur freigegebene relative Adressen, Revision und Fundstelle liefern. Keine Pfade aus fremden Ereignissen übernehmen.
2. In der Detailansicht die bestätigte Quelle öffnen. Wenn der Filter die Auswahl entfernt oder das Fenster das Projekt wechselt, ausstehende Antworten verwerfen. Ein geschlossener Verbraucher bleibt als historische Beobachtung erkennbar.
3. Für A3 eine neue Zuordnung erst als lokalen Entwurf zeigen. Mit zwei konkurrierenden Fassungen nachweisen, dass die zweite die erste nicht überschreibt.

## Entscheidungen

1. Die Quelle der Anmeldung ist vom beobachteten Dateipfad zu unterscheiden. Ein Board-Abo führt zu seiner Implementierung. Inhalt und absoluter Pfad eines beobachteten Tickets gehören nicht ins Inventar.
2. Die bestehende Sperre für die automatische Abholung bleibt bestehen. 06, 07 und 09 liegen zur persönlichen Prüfung vor. Der Merge schließt diese Tickets nicht.

## Gates

| Gate | Datum | Urteil | Wer | Beleg |
| --- | --- | --- | --- | --- |
| G1 | 2026-12-23 | offen | Codex | Problem und zwei Quellen auf dem gemeinsamen Stand dokumentiert, fachliche Bestätigung offen. |
| G8 | 2026-12-23 | offen | Codex | [Ticket 15](../issues/15-inventar.md) enthält den Prüfweg. Produkt- und Testnachweise stehen aus. |
