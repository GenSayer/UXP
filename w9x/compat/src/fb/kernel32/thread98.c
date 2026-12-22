/* OpenThread: Windows Me and NT. Windows 98 has no way to open another
   thread by id without kernel32 internals, but a thread can always get a
   real handle to itself, which is what the JS engine asks for at startup.
   Other threads fail with ERROR_CALL_NOT_IMPLEMENTED; callers (the hang
   profiler, plugin hang UI) skip the work then. */
#include "w9xutil.h"

HANDLE WINAPI w9x_OpenThread(DWORD access, BOOL inherit, DWORD tid)
{
    HANDLE h = 0;
    (void)access;
    if (tid == GetCurrentThreadId()) {
        if (DuplicateHandle(GetCurrentProcess(), GetCurrentThread(), GetCurrentProcess(),
                            &h, 0, inherit, DUPLICATE_SAME_ACCESS))
            return h;
        return 0;
    }
    SetLastError(ERROR_CALL_NOT_IMPLEMENTED);
    return 0;
}
