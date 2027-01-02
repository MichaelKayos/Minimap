// Job-Objekt je Terminal unter Windows (terminal/25, ADR 0018).
//
// contain(pid): legt ein Job-Objekt mit KILL_ON_JOB_CLOSE an und nimmt den
//   Prozess hinein; jedes Kind, das er danach startet, gehört dazu. Ergebnis:
//   { job: Nummer } oder { error: Windows-Fehlercode }. Wirft nie.
// terminate(job): beendet jeden Prozess im Job hart und gibt ihn frei.
// release(job): nimmt KILL_ON_JOB_CLOSE zurück und gibt den Job frei; was noch
//   läuft, läuft weiter.
// Unbekannte Nummern sind ohne Wirkung. Ergebnis beider: true, wenn es den Job gab.
// processes(job): die Prozesse im Job als [{ pid, ppid, name }] (name: der Pfad
//   des Programms, leer, wenn der Prozess ihn nicht nennt), oder undefined,
//   wenn es den Job nicht gibt oder die Abfrage scheitert. Ohne Befehlszeile:
//   Die stünde nur im Speicher des fremden Prozesses.
#include <node_api.h>
#include <windows.h>
#include <winternl.h>

#include <string>
#include <unordered_map>
#include <vector>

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

// Der Helfer muss den Job nach dem Signal bis zum letzten Prozess beobachten können.
napi_value Signal(napi_env env, napi_callback_info info) {
  uint32_t id;
  if (!Argument(env, info, &id)) return Boolean(env, false);
  auto found = jobs.find(id);
  return Boolean(env, found != jobs.end() && TerminateJobObject(found->second, 1));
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

napi_value Undefined(napi_env env) {
  napi_value result;
  napi_get_undefined(env, &result);
  return result;
}

napi_value Utf8(napi_env env, const std::wstring& text) {
  int size = WideCharToMultiByte(CP_UTF8, 0, text.c_str(), static_cast<int>(text.size()), nullptr, 0, nullptr, nullptr);
  std::string bytes(size > 0 ? size : 0, '\0');
  if (size > 0) WideCharToMultiByte(CP_UTF8, 0, text.c_str(), static_cast<int>(text.size()), &bytes[0], size, nullptr, nullptr);
  napi_value result;
  napi_create_string_utf8(env, bytes.c_str(), bytes.size(), &result);
  return result;
}

using QueryProcess = NTSTATUS(NTAPI*)(HANDLE, PROCESSINFOCLASS, PVOID, ULONG, PULONG);

/** NtQueryInformationProcess aus ntdll, einmal gesucht. */
QueryProcess NtQuery() {
  static QueryProcess query =
      reinterpret_cast<QueryProcess>(GetProcAddress(GetModuleHandleW(L"ntdll.dll"), "NtQueryInformationProcess"));
  return query;
}

/**
 * Pfad des Programms und Elternprozess, je Prozess für sich: Eine Momentaufnahme
 * aller Prozesse des Systems kostete gemessen rund 40 ms je Abfrage.
 */
bool Describe(DWORD pid, std::wstring* path, DWORD* parent) {
  HANDLE process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
  if (!process) return false;
  wchar_t buffer[MAX_PATH * 2];
  DWORD size = sizeof(buffer) / sizeof(buffer[0]);
  if (QueryFullProcessImageNameW(process, 0, buffer, &size)) path->assign(buffer, size);
  PROCESS_BASIC_INFORMATION basic = {};
  QueryProcess query = NtQuery();
  bool known = query && query(process, ProcessBasicInformation, &basic, sizeof(basic), nullptr) >= 0;
  // Reserved3 ist InheritedFromUniqueProcessId.
  if (known) *parent = static_cast<DWORD>(reinterpret_cast<ULONG_PTR>(basic.Reserved3));
  CloseHandle(process);
  return known;
}

napi_value Processes(napi_env env, napi_callback_info info) {
  uint32_t id;
  if (!Argument(env, info, &id)) return Undefined(env);
  auto found = jobs.find(id);
  if (found == jobs.end()) return Undefined(env);
  // Platz für 256 Prozesse; reicht das nicht, ein zweites Mal mit der gemeldeten Zahl.
  std::vector<char> buffer(sizeof(JOBOBJECT_BASIC_PROCESS_ID_LIST) + 256 * sizeof(ULONG_PTR));
  auto list = reinterpret_cast<JOBOBJECT_BASIC_PROCESS_ID_LIST*>(buffer.data());
  BOOL ok = QueryInformationJobObject(found->second, JobObjectBasicProcessIdList, list,
                                      static_cast<DWORD>(buffer.size()), nullptr);
  if (!ok && GetLastError() == ERROR_MORE_DATA) {
    buffer.resize(sizeof(JOBOBJECT_BASIC_PROCESS_ID_LIST) + list->NumberOfAssignedProcesses * sizeof(ULONG_PTR));
    list = reinterpret_cast<JOBOBJECT_BASIC_PROCESS_ID_LIST*>(buffer.data());
    ok = QueryInformationJobObject(found->second, JobObjectBasicProcessIdList, list,
                                   static_cast<DWORD>(buffer.size()), nullptr);
  }
  if (!ok) return Undefined(env);
  napi_value result;
  napi_create_array_with_length(env, list->NumberOfProcessIdsInList, &result);
  for (DWORD index = 0; index < list->NumberOfProcessIdsInList; index++) {
    DWORD pid = static_cast<DWORD>(list->ProcessIdList[index]);
    std::wstring name;
    DWORD parent = 0;
    bool known = Describe(pid, &name, &parent);
    napi_value item, value;
    napi_create_object(env, &item);
    napi_create_uint32(env, pid, &value);
    napi_set_named_property(env, item, "pid", value);
    if (known) {
      napi_create_uint32(env, parent, &value);
      napi_set_named_property(env, item, "ppid", value);
    }
    napi_set_named_property(env, item, "name", Utf8(env, name));
    napi_set_element(env, result, index, item);
  }
  return result;
}

napi_value Init(napi_env env, napi_value exports) {
  napi_property_descriptor properties[] = {
      {"contain", nullptr, Contain, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
      {"signal", nullptr, Signal, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
      {"terminate", nullptr, Terminate, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
      {"release", nullptr, Release, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
      {"processes", nullptr, Processes, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
  };
  napi_define_properties(env, exports, sizeof(properties) / sizeof(properties[0]), properties);
  return exports;
}

}  // namespace

NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)
