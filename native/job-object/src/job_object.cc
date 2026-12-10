// Job-Objekt je Terminal unter Windows (terminal/25, ADR 0018).
//
// contain(pid): legt ein Job-Objekt mit KILL_ON_JOB_CLOSE an und nimmt den
//   Prozess hinein; jedes Kind, das er danach startet, gehört dazu. Ergebnis:
//   { job: Nummer } oder { error: Windows-Fehlercode }. Wirft nie.
// terminate(job): beendet jeden Prozess im Job hart und gibt ihn frei.
// release(job): nimmt KILL_ON_JOB_CLOSE zurück und gibt den Job frei; was noch
//   läuft, läuft weiter.
// Unbekannte Nummern sind ohne Wirkung. Ergebnis beider: true, wenn es den Job gab.
#include <node_api.h>
#include <windows.h>

#include <unordered_map>

namespace {

std::unordered_map<uint32_t, HANDLE> jobs;
uint32_t next_job = 0;

napi_value Error(napi_env env, DWORD code) {
  napi_value result, value;
  napi_create_object(env, &result);
  napi_create_uint32(env, code, &value);
  napi_set_named_property(env, result, "error", value);
  return result;
}

napi_value Boolean(napi_env env, bool flag) {
  napi_value result;
  napi_get_boolean(env, flag, &result);
  return result;
}

bool Argument(napi_env env, napi_callback_info info, uint32_t* out) {
  size_t argc = 1;
  napi_value argv[1];
  if (napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr) != napi_ok || argc < 1) return false;
  return napi_get_value_uint32(env, argv[0], out) == napi_ok;
}

bool SetKillOnClose(HANDLE job, bool kill) {
  JOBOBJECT_EXTENDED_LIMIT_INFORMATION limits = {};
  // Wer ausdrücklich aus dem Job ausbrechen will (CREATE_BREAKAWAY_FROM_JOB), darf das;
  // sonst scheiterte sein Start mit „Zugriff verweigert“.
  limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_BREAKAWAY_OK | (kill ? JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE : 0);
  return SetInformationJobObject(job, JobObjectExtendedLimitInformation, &limits, sizeof(limits)) != 0;
}

napi_value Contain(napi_env env, napi_callback_info info) {
  uint32_t pid;
  if (!Argument(env, info, &pid) || pid == 0) return Error(env, ERROR_INVALID_PARAMETER);
  HANDLE process = OpenProcess(PROCESS_SET_QUOTA | PROCESS_TERMINATE, FALSE, pid);
  if (!process) return Error(env, GetLastError());
  HANDLE job = CreateJobObjectW(nullptr, nullptr);
  if (!job) {
    DWORD code = GetLastError();
    CloseHandle(process);
    return Error(env, code);
  }
  if (!SetKillOnClose(job, true) || !AssignProcessToJobObject(job, process)) {
    DWORD code = GetLastError();
    CloseHandle(job);
    CloseHandle(process);
    return Error(env, code);
  }
  CloseHandle(process);
  uint32_t id = ++next_job;
  jobs[id] = job;
  napi_value result, value;
  napi_create_object(env, &result);
  napi_create_uint32(env, id, &value);
  napi_set_named_property(env, result, "job", value);
  return result;
}

HANDLE Take(napi_env env, napi_callback_info info) {
  uint32_t id;
  if (!Argument(env, info, &id)) return nullptr;
  auto found = jobs.find(id);
  if (found == jobs.end()) return nullptr;
  HANDLE job = found->second;
  jobs.erase(found);
  return job;
}

napi_value Terminate(napi_env env, napi_callback_info info) {
  HANDLE job = Take(env, info);
  if (!job) return Boolean(env, false);
  TerminateJobObject(job, 1);
  CloseHandle(job);
  return Boolean(env, true);
}

napi_value Release(napi_env env, napi_callback_info info) {
  HANDLE job = Take(env, info);
  if (!job) return Boolean(env, false);
  SetKillOnClose(job, false);
  CloseHandle(job);
  return Boolean(env, true);
}

napi_value Init(napi_env env, napi_value exports) {
  napi_property_descriptor properties[] = {
      {"contain", nullptr, Contain, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
      {"terminate", nullptr, Terminate, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
      {"release", nullptr, Release, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
  };
  napi_define_properties(env, exports, sizeof(properties) / sizeof(properties[0]), properties);
  return exports;
}

}  // namespace

NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)
