# Job-Objekt je Terminal unter Windows (terminal/25, ADR 0018). Nur Node-API,
# darum läuft dieselbe Datei unter Node und Electron. Bauen: `npm run native:job-object`.
{
  "targets": [
    {
      "target_name": "job_object",
      "sources": ["src/job_object.cc"],
      "defines": ["NAPI_VERSION=8", "UNICODE", "_UNICODE"],
      "msvs_settings": {
        "VCCLCompilerTool": { "ExceptionHandling": 1 }
      }
    }
  ]
}
