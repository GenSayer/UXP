# Darkside on Windows 95 and NT 3.51: plan

Status 2026-12-24: Darkside starts on Windows 95 OSR 2 (4.00.950 B) and NT 3.51
SP5 in QEMU, draws its windows and text, and opens HTTPS sites. The same build
still starts and draws text on 98 SE, Me and NT 4.0 SP6a. Nothing has been tried
on real hardware. For NT 4.0, whose work this builds on, see `NT4-PLAN.md`.

## Order

1. Windows 95 OSR 2: closest to 98 SE, uses the same 9x code.
2. NT 3.51 SP5: uses the NT 4 code, but has the old Program Manager shell.
3. Windows 95 before OSR 2: also has no `ole32.dll` in setup's base files.

The same build must keep working on 98 SE, Me and NT 4.0 SP6a.

## Stage 1: load (imports)

`me_imports.py --95` and `--nt351` check against the DLLs of the two installed
systems (`95b-exports.json`, `nt351-exports.json`).

| | 95 OSR 2 | NT 3.51 SP5 |
|---|---|---|
| Functions missing in DLLs it has | 19 | 25 (2 only used by unicows on 9x) |
| DLLs it lacks | `crypt32`, `iphlpapi`, `setupapi`, `ws2_32`, `msvcrt` | `crypt32`, `iphlpapi`, `ws2_32` |

- [x] Fallbacks or failing stubs for all of them except `msvcrt.dll`.
      `compat/test/w95fb.c` passes on both systems.
- [x] `TryEnterCriticalSection` on 95: the owner is found by locking a private
      critical section; 95 keeps the lock's data pointer in another place.
- [x] `GetDiskFreeSpaceExA`: the fix for "C:" without a backslash on 9x existed but
      was never switched on. It is now, on 98 and Me too.
- [x] Windows 95 can't load a DLL with a TLS directory at run time (error 1114), and
      MinGW puts one into every DLL. `tools/notls.py` removes it when packaging, and
      our own entry point (`compat/src/fb/kernel32/dllentry.c`) calls the TLS callbacks.
- [x] Our entry point must not be exported, or DLLs linked to `mozglue.dll` import it
      and run the wrong startup code (`-exclude-symbols` in `dllentry.c`).
- [x] Neither system converts UTF-8 (`CP_UTF8`): `compat/src/fb/kernel32/utf8.c`.
- [x] `msvcrt.dll`: neither Windows 95 nor NT 3.51 (SP5 included) comes with it, and
      the one on the OSR 2 CD (4.00) lacks `_lock`, `_unlock` and `__lc_codepage`.
      Users install it themselves (Visual C++ 6.0 `vcredist.exe`). The setup program
      looks for these functions on every system and explains what to do; the version
      number doesn't tell, as NT 4 SP6a's 4.20 has them. Tried: 6.00.8397 (98 SE) on
      95, 6.10.8924 on NT 3.51.

## Stage 2: random numbers

HTTPS keys depend on these. 95 OSR 2 has CryptoAPI and it works. NT 3.51 has none.

- [x] Without CryptoAPI the shim used a generator seeded from the clock, which
      anyone could predict. `compat/src/fb/advapi32/random.c` now hashes (SHA-256)
      cycle counter readings around memory, disk and scheduler work with system
      state, and replaces its key after every request.
- [ ] Get it reviewed by someone else, and measure the cycle counter on real
      hardware **(test)**. In the VM one round alone takes hundreds of different times.

## Stage 3: SSE

- [x] Windows 95 doesn't save the SSE registers: `MozOSSavesSSE()` says no there too.
- [ ] Check in a VM with an SSE processor, as for NT 4.

## Stage 4: start and use Darkside

Fixed so far:

- [x] No "Application Data" folder without Internet Explorer 4 or NT 4. 95: beside the
      Start Menu folder, as IE 4 does. NT 3.51: in the user's home directory, or
      `%SystemRoot%\Application Data\<user>` if none is set (`shell32/folders.c`).
- [x] 95: `unicows.dll` calls ANSI functions that 95 lacks; the shim then uses its own
      fallback (`w9x_ansi_missing` in `resolve_impl.h`).
- [x] 95: no Tahoma; Arial replaces the bitmap fonts instead.
- [x] NT 3.51: `CreateThread` crashes without an address for the thread id.
- [x] NT 3.51: functions that are exported but not implemented (`nt351.c` in gdi32,
      user32 and shell32), and `EnumDisplayDevices` with two parameters, not four.
- [x] NT 3.51: draws characters only, not glyph numbers (`w9xf_chars` in
      `gdi32/cmap.c`). Glyphs without a character, such as ligatures in web fonts,
      are left blank.
- [x] NT 3.51: toolbar buttons showed the wrong icons. `StretchDIBits` counts the rows
      of a top-down image from the top there, other systems from the bottom; cairo now
      passes only the rows it needs (`cairo-win32-surface.c`).
- [x] NT 3.51 and NT 4: no bookmark could be created, as each needs a random id from
      CryptoAPI. NT 3.51 has none, NT 4 refuses `CRYPT_SILENT`. The shim now supplies
      the random numbers, or retries without the flag (`advapi32/random.c`).
- [x] NT 3.51: no Open or Save window. It refuses the Explorer style together with a
      hook, writes to the initial directory's string, and separates several files with
      spaces (`nsFilePicker.cpp`).
- [x] NT 3.51: every download ended as "Failed". `OS.File.move` called
      `GetNamedSecurityInfoW`, which came with NT 4 (`osfile_win_front.jsm`).
- [x] 95: downloads stopped without a message, as there is no "My Documents" folder until
      Office or IE 4 adds one (`shell32/folders.c`).
- [x] NT 3.51: the page of a second Composer window stayed black. It now gets the second
      repaint that 9x has (`nsWindowGfx.cpp`).

Checked on both: Mail (up to the account wizard), Address Book, Composer, Chat (without
connecting), downloads, image, audio and video formats, and sound with a Sound Blaster 16.

Still to do:

- [ ] NT 3.51: no folder picker, file icons, tray icon or recycle bin (not in its shell).
- [ ] Both: JavaScript speed, printing, sending and receiving mail.
- [ ] `me_imports.py` can't see functions that are only stubs in the system's DLLs.

## Stage 5: installer

- [x] NSIS's `System` plug-in can't load on 95 (it has a TLS directory). Our own small
      plug-in, `installer/w9xsetup.c`, does what setup needs instead.
- [x] 95: setup installs Darkside and starts it.
- [x] NT 3.51: asking NSIS for `$DESKTOP` or `$SMPROGRAMS` crashes setup. It makes a
      Program Manager group instead, and skips the Quick Launch page (no tray).
      Uninstalling removes the group.
- [ ] NT 3.51: setup has no picture and opens in the corner. Harmless.
- [ ] NT 3.51: setting Darkside as the default browser is untested.
