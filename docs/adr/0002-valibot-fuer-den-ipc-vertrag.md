# Valibot für die Prüfung im IPC-Vertrag

Eingaben von der Oberfläche an den Hauptprozess prüft ein Schema aus Valibot, nicht eigene Prüf-Funktionen und nicht Zod. Schema und TypeScript-Typ kommen so aus einer Quelle; heute schreiben die Handler den Typ nur hin, und die Prüfung ist je Handler verschieden (Befund B1 im [Review](../review/review.md)). Valibot statt Zod, weil es aus einzelnen Funktionen besteht und nur das gebündelt wird, was der Vertrag nutzt; die Prüfungen hier sind einfach (Texte, Zahlen, kleine Objekte), dafür braucht es nicht den Umfang von Zod.

Geprüft wird nur die Richtung Oberfläche → Hauptprozess. Antworten und Ereignisse des Hauptprozesses bleiben ungeprüft: Beide Seiten entstehen im selben Build, und die Oberfläche vertraut dem Hauptprozess ohnehin.

**Abgelöst für Antworten und Ereignisse** durch [ADR 0014](0014-ausgaben-und-ereignisse-als-schemas.md): Auch sie haben jetzt ein Schema, geprüft im Fake-Transport und im Entwicklungs-Build, nicht im ausgelieferten. Die Prüfung der Eingaben bleibt, wie sie hier steht.

Grundlage: Entscheidung E-1 im [Plan](../review/spec.md), Arbeitspaket 1.1; entschieden am 3. Dezember 2026.
