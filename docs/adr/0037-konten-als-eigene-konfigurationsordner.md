# Ein Konto ist ein eigener Konfigurationsordner, Minimap wechselt nie selbst

Entschieden im Grilling vom 20. Dezember 2026 (Q2, Q4, Q5, Q6, Q9, Q11, Q19) für den Bereich [Mehrere Konten](../../.scratch/mehrere-konten/spec.md). Ergänzt [ADR 0020](0020-agent-provider.md) (Instanz, Konto und Speicherbereich getrennt) und [ADR 0028](0028-eigene-eintraege-in-projektdateien-von-agenten.md) (keine Änderung an der Konfiguration der Agenten).

**Ausgangslage.** Bisher registriert Minimap genau eine Claude-Instanz mit einem Konfigurationsordner. Wer mehrere Abos hat, kann nur von Hand außerhalb der App wechseln. Claude Code dokumentiert für mehrere Konten auf einem Rechner je Konto ein eigenes `CLAUDE_CONFIG_DIR`. Jeder Ordner hat dann eine eigene Anmeldung, eigene Einstellungen und einen eigenen Verlauf. Bei Codex leistet `CODEX_HOME` dasselbe. Die Bedingungen von Anthropic und OpenAI verbieten es, Limits zu umgehen. Ob mehrere private Abos nur für mehr Kontingent zulässig sind, lassen sie offen ([Recherche](../../.scratch/mehrere-konten/research/konten/anbieter-und-bedingungen.md)).

**Entscheidung.**

- **Ein Konto, ein Ordner.** Jedes Konto eines Anbieters ist eine eigene Instanz, die genau an einen Konfigurationsordner gebunden ist (`CLAUDE_CONFIG_DIR`, später `CODEX_HOME`). Minimap startet jeden Prozess dieser Instanz mit diesem Ordner: Terminal, Chat, Hintergrund, Kontingent und Anmeldung.
- **Minimap schreibt nicht in den Ordner.** „Konto hinzufügen“ legt höchstens einen leeren Ordner an, und das nur auf Klick. Einstellungen, `.claude.json`, Anmeldedaten und Verlauf schreibt allein die CLI. Einzige Ausnahme ist, wie schon bisher, das Umbenennen und Archivieren einer Session auf Klick; dabei schreibt das Agent SDK in ihr Transkript. Minimap kopiert nichts zwischen den Ordnern. Entfernen trägt das Konto nur aus Minimap aus, der Ordner bleibt.
- **Anmeldedaten bleiben beim Anbieter.** Angemeldet wird nur über den eigenen Befehl der CLI in einem Terminal. Minimap liest nie Schlüsselbund, `.credentials.json` oder `auth.json`. Es speichert je Konto nur Name, Ordnerpfad und die gehashte Kontokennung.
- **Nie selbst wechseln.** Minimap wählt kein anderes Konto als das gewählte oder das Standardkonto, rotiert nicht, rechnet keine Kontingente zusammen und schlägt kein freies Konto vor. Eine Session bleibt an ihr Konto gebunden, auch wenn sie ihr Limit erreicht. Autopilot und Inbox warten in diesem Fall.
- **Die Zugangsart ist egal.** Ob ein Konto ein Abo, einen API-Schlüssel, Bedrock oder Vertex nutzt, sperrt keinen Start (geändert am 23. Dezember 2026, D14; vorher sollte ein anderer Zugang als das Abo den Start verhindern). Umgebungsvariablen entfernt Minimap nicht.

**Warum.** Der Konfigurationsordner ist der dokumentierte Weg des Anbieters. Er trennt Anmeldung, Verlauf und Agentenansicht ohne eigene Logik in Minimap, und die Anmeldedaten bleiben dort, wo die CLI sie ablegt. Mit einem automatischen Wechsel würde Minimap genau das tun, was die Bedingungen als Umgehung von Limits verbieten. Eine stille Ausweichabrechnung wäre zudem die Art Eingriff in laufende Arbeit, die `PRODUCT.md` ausschließt.

**Verworfen.**

- **Ein Ordner mit Kontowechsel über `/logout` und `/login`:** Das ändert die Anmeldung aller laufenden Sessions und zerlegt den Verlauf eines Ordners auf mehrere Konten.
- **Eigene Anmeldung durch Minimap und eigene Token-Ablage:** Anthropic erlaubt Drittanbietern keine claude.ai-Anmeldung in ihrer App. Außerdem verlangt das, Anmeldedaten zu halten.
- **Einstellungen beim Anlegen aus `~/.claude` kopieren:** Das wäre eine Änderung an der Konfiguration ohne Diff und führte zu Abweichungen, die Minimap nicht bemerkt.
- **Automatischer Wechsel oder Vorschlag bei einem Limit:** Das ist Rotation zur Umgehung von Limits.
- **Variablen wie `ANTHROPIC_API_KEY` vor dem Start entfernen:** Das ändert still, wie der Agent läuft.

**Folgen.**

- Die Sessionliste, der Verbrauch und die Jobs werden je registriertem Ordner gelesen (mehrere-konten/01, 03).
- Ausnahme: Der Codex-Chat behält vorerst seine eigene Anmeldung mit verschlüsselt abgelegten Tokens (D18). Codex kann die Anmeldung aus `~/.codex` nicht nutzen, ohne auch Regeln, `.env` und `environments.toml` von dort zu laden; der Chat bekäme mehr Rechte. Der Umzug wartet auf einen Schalter der CLI (mehrere-konten/16).
- Neue Anbieter mit Konten folgen demselben Muster: ein Wurzelordner je Konto, die Anmeldung über die eigene CLI, kein Wechsel durch Minimap.
