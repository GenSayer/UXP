# Darkside on Windows NT 4.0: plan

Status: done, except for the open points in stages 5 and 6. Tested in a QEMU VM
with SP6a, not on real hardware. Items still marked **(test)** are unconfirmed.

## Goal

Target: NT 4.0 SP6a, x86, without requiring Internet Explorer. The same build
must keep working on Windows 98 SE and Me.

Done means, in a clean SP6a VM:

1. Darkside starts, creates a profile and restarts with it.
2. Text renders in the UI and on pages, including web fonts.
3. HTTPS pages load, and JavaScript-heavy pages run without crashing.
4. Mail, Composer and Chat open.
5. The installer installs and uninstalls.
6. The Me and 98 SE checks still pass.

Not in scope: SP5 and older, SSE through third-party drivers,
Windows 95 and NT 3.51.

## What is wrong today

| # | Problem | Effect |
|---|---|---|
| A | 34 imports don't resolve | Doesn't start |
| B | CPU checks don't ask whether the OS supports SSE | Expected crash on SSE-capable CPUs without `intlfxsr.sys` |
| C | Glyph lookup needs `usp10.dll`, which NT 4 lacks | Text missing or wrong |
| D | `SHGetSpecialFolderPathW` fallback calls the `A` version, which NT 4 also lacks | Special folders not found |
| E | Behaviour that is switched on only for 9x, but NT 4 needs too | Invisible popups, possibly wrong web fonts |

## Stage 0: build and test setup (done)

- Compiler: mingw-build's i586 GCC 16.2.1 (release 20261212), chosen instead
  of Ubuntu's GCC 13. Its startup code, libstdc++ and winpthreads contain no
  SSE; libgcc has some only in half-float, bfloat16 and `_BitInt` helpers.
- `-march=pentium2` instead of `-march=pentium3`. The SSE in ordinary code
  comes from that `mozconfig` flag, whichever GCC is used.

Differences from GCC 13 that the build has to handle:

- The toolchain defaults to `_WIN32_WINNT=0x0400`; define `0x0A00` as Ubuntu does.
- C needs `-fpermissive` (GCC 14 made old constructs errors).
- `libmsvcrt.a` already has static versions of nine functions, so
  `gen.py` skips them: `_aligned_malloc/_free/_realloc`, `_strtoi64`,
  `_strtoui64`, `_wcstoi64`, `_vscwprintf`, `wcstok_s`, `_fstat64`.

Testing in QEMU:

- NT 4 can't read the FAT32 disk that `vm/mkxfer.sh` makes. Use FAT16
  (partition type 06), and keep the system disk small (2 GB).
- The Cirrus video and PCnet network drivers are on the NT 4 CD.
- On Me, setup does not find the PCI bus, which leaves 16 colours and no network
  or sound. Fix: Device Manager > Plug and Play BIOS > Update Driver > show all
  hardware > "PCI bus", restart, then accept the devices it finds.

Run NT 4 checks on two CPUs:

| CPU | Purpose |
|---|---|
| `pentium3,+sse2` | Proves SSE is really left alone (problem B) |
| `pentium2` | Proves no SSE instruction is needed anywhere |

## Stage 1: teach the tools about NT 4 (done)

- [x] `me_imports.py --nt4` checks against `nt4-exports.json`, taken from the
      DLLs of the installed SP6a VM (no Internet Explorer 4 or later).
- [x] The resolver knows the Windows version (9x, NT 3, NT 4, NT 5 and later).
- [x] New digit after a mode in `apis.txt`: `f4` also uses our fallback on NT 4
      and older when the export exists, `f3` only on NT 3.x.
- [x] `VerifyVersionInfoA/W` use `f4`. Confirmed necessary: given our condition
      mask, SP6a's own function says NT 4 is not at least 4.0. Our version now
      also knows the NT service pack number.
- [x] The crash log and `W9XCOMPAT_LOG` work on NT 4 and older.
- [x] `build.sh` and `gen.py` take another toolchain from `W9X_PREFIX` and
      `W9X_SYSLIB`, and skip functions it links in statically.

`compat/test/ostier.c` tests this; it passes on NT 4 SP6a and Windows 11.

## Stage 2: the 34 imports (done)

On a plain install `wininet.dll` is missing too, along with `shlwapi`, `usp10` and
`msimg32`: the service pack only updates it where IE has installed it. Every
API from these four must be bound lazily, or Darkside won't load.

| Group | APIs | Approach |
|---|---|---|
| Monitors (4) | `MonitorFromPoint/Rect/Window`, `EnumDisplayMonitors` | One primary monitor; add `GetMonitorInfoW` (below) |
| Windows (3) | `AnimateWindow`, `FlashWindowEx`, `InSendMessageEx` | `ShowWindow`; `FlashWindow`; `InSendMessage` |
| Profiler (5) | `CreateToolhelp32Snapshot`, `Module32First/Next`, `Thread32First/Next` | Failing stubs; the profiler is optional |
| Paths (8) | `PathAppendW`, `PathCanonicalizeW`, `PathFindFileNameW`, `PathGetDriveNumberW`, `PathIsRelativeW`, `PathRemoveFileSpecW`, `PathSearchAndQualifyW`, `PathStripPathW` | Real implementations with unit tests |
| Shell helpers (3) | `SHDeleteKeyW`, `SHStrDupW`, `AssocQueryStringW` | First two real; the third fails cleanly |
| Uniscribe (4) | `ScriptGetCMap`, `ScriptItemize`, `ScriptShape`, `ScriptBreak` | Failing stubs, see stage 4 |
| Other (7) | `SetLayout`, `GradientFill`, `ImmAssociateContextEx`, `GetLongPathNameA`, `SetThreadExecutionState`, `InternetGetConnectedStateExW`, `InternetQueryOptionW` | `GetLongPathNameA` real; `GradientFill` simple version; rest harmless stubs |

Also done, beyond the 34:

- `GetLongPathNameW` and `GetMonitorInfoW` have real fallbacks. `GetGeoInfoW`
  stays a stub.
- `SHGetSpecialFolderPathW`: when neither version exists, use `shfolder.dll`, then
  `SHGetSpecialFolderLocation`. On this SP6a install every folder we tested is
  found except COMMON_APPDATA.
- Callers traced: `PathFindFileName` in `nsPluginsDirWin.cpp`, `PathStripPath` in
  `WinUtils.cpp`, `AssocQueryString` in `nsOSHelperAppService.cpp` (Windows 8 and
  later only). The caller of `SHStrDupW` was not found; its fallback is real.

Results:

- `me_imports.py`: nothing missing for NT 4, 98 SE or Me.
- NT 4 (`pentium2`): `loadtest.exe` loads every DLL; `nt4fb vm` passes.
- Me: `nt4fb vm` passes, with no difference from Me's own functions where the test
  compares them. Darkside opens the JavaScript test page with correct results.
- 98 SE: import check; run later, see stage 6.

`compat/test/nt4fb.c` is the test. **Run `nt4fb vm` only in a throwaway VM**: it
creates and deletes registry keys, files and folders. On 9x, run it from a folder
with `unicows.dll`.

**Darkside opens on NT 4** (`pentium2`) since the message window fix (stage 5). It
loaded duckduckgo.com over HTTPS and closed without a crash. All the
letters of a word were drawn in one place until stage 4.

Left for later: `PathUnExpandEnvStringsW` is still a stub, and on Windows 95
`GetMonitorInfoW` goes through unicows and needs checking.

## Stage 3: SSE (done)

Rule: **on NT below 5.0, report no SSE of any level.** MMX stays allowed.
(Windows 95 should get the same rule later.)

The rule is `MozOSSavesSSE()` in `mfbt/OSSavesSSE.h`. Every run-time check that is
in the build asks it: the JavaScript JIT, mozglue's `SSE.cpp` (also used by libwebp,
speex, Web Audio, string and YUV code), Moz2D, qcms, pixman, Skia, ffvpx, libjpeg,
libvpx, libyuv, libtheora, soundtouch and protobuf. NSS has no SSE code in this build.
Opus never asks the CPU here and always uses its C code.

Two places had no usable check:

- `__mingw_has_sse()` in libmingwex looks at cpuid only, and `fesetenv()` then runs
  `ldmxcsr`. `Assembler-x86-shared.cpp` now replaces it. Only `mozjs.dll` needs this.
- `media/libopus/moz.build` compiled Opus's dispatch tables with SSE flags, so the
  compiler used SSE in the C fallbacks. This crashed on `pentium2`.

Results, with a page that decodes images (JPEG, PNG, GIF, WebP, colour profile),
audio (Opus, Vorbis, MP3, FLAC, AAC) and video (VP8, VP9, Theora, H.264):

- NT 4 on `pentium2` and on `pentium3,+sse2`: everything works, same values on both,
  and the videos play to the end. JavaScript results are right.
- Me: still uses SSE; same JavaScript, image and audio values.
- JavaScript test in the emulator: about 30 s on NT 4, 2-3 s on Me. Long scripts can
  bring up the "unresponsive script" box.
- Not covered: real hardware. Sound output on NT 4: see stage 5.

### SSE on SP6a: possible later

The SP6a kernel has no FXSAVE/FXRSTOR code, but the installed system has a Microsoft
driver, `intlfxsr.sys` ("Intel(R) Streaming SIMD Extensions Driver"), that does. In
the `pentium3,+sse2` VM CR4.OSFXSR is set, SSE instructions run, and six threads kept
their own registers for 20 s (`compat/test/ssetest.c`: 50379 rounds, 0 changed).
`IsProcessorFeaturePresent` still says no.

So on SP6a the rule is stricter than it has to be. Allowing SSE when this driver is
running would bring Ion back. Still open: a safe way to tell that it is active, CPUs
other than Intel's (the driver contains the string `GenuineIntel`), and a test on real
hardware. An SSE probe alone is not enough.

[WINSIMD](https://github.com/ages2001/WINSIMD) 1.2 is another driver that does this,
on NT 3.1-4.0 and Windows 95:

- **It is GPL-3.0: never copy or link its code or headers into Darkside.** Users
  install it themselves. We only check, with our own code, whether it is running.
- On NT its README says to require `GuardFlags & 3 == 3` in the volatile key
  `HKLM\SYSTEM\CurrentControlSet\Services\winsimd\Runtime`.
- Its README reports testing in QEMU only. We have not tried it. **(test)**

### Found on the way: Theora on Me

`oc_aligned_malloc()` in `media/libtheora/lib/internal.c` aligns correctly only if
`malloc` returns 8-byte aligned blocks. Me's can be 4-byte aligned; then the SSE2 code
crashes on Ogg Theora video. The 35.0.0 build from before this work crashes too. Not fixed.

## Stage 4: text (done)

- [x] Without `usp10.dll`, `compat/src/fb/gdi32/cmap.c` reads the font's own
      character table (formats 0, 4, 6, 12, and symbol fonts) and measures glyphs
      with `GetGlyphOutline`. Bitmap fonts use `GetCharacterPlacementW`. With
      `usp10.dll` present the Uniscribe path is unchanged (98 SE, Me, and NT 4
      where something installed it; the last is untested).
- [x] `ScriptGetCMap` has a real fallback: Gecko asks only it about bitmap fonts.
- [x] `ExtTextOutW` and `GetGlyphOutlineW` use our version on NT 4 and older too:
  - NT 4 numbers the glyphs of symbol fonts by character code, not by the
    numbers in the font, so we translate.
  - `ETO_PDY` and `GGO_UNHINTED` are Windows 2000 features.

Results: `compat/test/glyphtest.c` compares pictures, outlines and widths with
GDI's own; it changes nothing on the system. No differences on NT 4 (`pentium2`)
or Me. A page with Latin, Greek, Cyrillic, Hebrew, symbol, bitmap, rotated, canvas
and web fonts looks right on NT 4. Chinese and Thai show boxes there: no fonts.

Not done: `ScriptItemize`/`ScriptBreak` stay stubs, so Thai and similar scripts
have no line breaking inside words without Uniscribe. Printing is untested.

Existing 9x bugs found on the way (not NT 4), now fixed:

- Rotated text (CSS `rotate`) broke drawing of the page area on Me: the refused
  `SetWorldTransform` became a permanent cairo error on the page's surface.
  On 9x, cairo and Skia now draw such text from glyph outlines. Printing it is
  untested.
- On Me, canvas text in the Symbol font showed wrong letters ("abg" as "DEJ").
  Me also has a bitmap Symbol font, which was mistaken for a Type 1 font and
  preferred. Bitmap faces are now skipped on 9x inside a family too.

These fixes and stage 3 were then built together: both text pages (plain and rotated)
and the JavaScript test are right on Me and on NT 4 (`pentium3,+sse2`).

## Stage 5: behaviour that is 9x-only today (done)

Every `GetVersion() & 0x80000000` branch was checked. `LOBYTE(GetVersion()) < 5` now
means "9x or NT before 2000". What NT 4 accepts was measured with
`compat/test/nt4sys.c`.

Changed for NT 4:

| Place | On NT 4 |
|---|---|
| `nsWindow.cpp` transparent windows | Drawn opaque, as on 9x. NT 4 refuses layered windows, so arrow panels were invisible |
| `nsBrowserApp.cpp` DLL preload | Off, as on 9x. Cold start to the first window, 128 MB and a 10 MB/s disk in the VM: 43-57 s without, 125-127 s with |
| `nsLocalFileWin.cpp` "Open Containing Folder" | Asks Explorer, as on 9x |
| `nsWindowsShellService.cpp` default browser | Writes `HKEY_CLASSES_ROOT`, as on 9x. NT 4 has no per-user classes, so it needs an administrator |
| `nsWindowsShellService.cpp` wallpaper | Fill and Fit become Stretch, as on 9x |

Broken on NT 4 without any 9x branch, now fixed:

- **No file dialog appeared** (Open, Save As, upload): NT 4 refuses the Windows 2000
  size of `OPENFILENAME`. `nsFilePicker.cpp` passes the old size there.
- "...", dashes and curly double quotes showed as a bar in menus and the status bar.
  NT 4's bitmap fonts claim characters they don't have; `compat/src/fb/gdi32/cmap.c`
  now recognises the empty ones, and another font is used.
- The first window was not active: the desktop got the keyboard when the splash screen
  closed. `nsWindow.cpp` takes the foreground, but not from another program.

Kept as on newer NT: web fonts and bitmap fonts (the start page of duckduckgo.com
looks right), painting and window updates, JIT memory, timers, message polling, stack
size, file sharing, SQLite (write-ahead log works), ctypes / `OS.File`.

Left alone: the blocklist's 9x exception for outdated plugins. NT 4 has the same
problem (no newer Flash or Reader), but it lowers a warning, so it needs a decision.

Other things checked:

- [x] Message-only windows (`HWND_MESSAGE`) need Windows 2000; NT 4 refuses with error
  1400, so the compositor thread never ran its work and startup hung.
  `message_pump_win.cc` now falls back to a hidden normal window, and
  `WindowsMessageLoop.cpp` also looks for COM's window among top-level ones. Both
  apply only when the message-only version fails. Me rechecked: no change.
- [x] Random numbers come from CryptoAPI on SP6a. It refuses `CRYPT_SILENT`, and the
  retry without it works, so the weak last resort in `random.c` is not reached.
- [x] Sound: an SB16 in the VM refuses float, the 16-bit fallback plays, and the
  recording is not silent.
- [x] Tray icon and menu structures of the Windows 2000 size are accepted.

Me rechecked: arrow panel, single-file Open dialog, default browser, "Open Containing
Folder", text and JavaScript work as before.

Open:

- Links for other programs (`mailto:` and the like) can't work before Windows XP, on 9x
  or NT 4: `nsMIMEInfoWin.cpp` needs `SHParseDisplayName`, which is a failing stub.
  Seen in the code, not tried.
- On 98 SE and Me, a multiple-file dialog does nothing on Enter after two typed names
  (`"A.JPG" "B.JPG"`). On 98 SE the Open button takes them, and selecting in the list
  works. That code is unchanged on 9x; not investigated.
- On 98 SE the folder dialog does not start in the given folder. Not investigated.
- Not tested: printing, real hardware.

## Stage 6: installer and release

Found by running the installed copy without test options:

- **An ordinary start failed on NT 4** (exit code 1, no message). The startup mutex is
  named `Local\...`; that prefix came with Windows 2000 and NT 4 refuses it.
  `nsNativeAppSupportWin.cpp` retries without it. Earlier tests used `-no-remote`,
  which skips this code, so release checks must include a plain start.

Changed in `installer/darkside-w9x.nsi`:

- Shortcuts are for all users on NT. They were made only for whoever installed.
- A normal user gets a message to log on as an administrator or use the zip.
- A warning on NT 4 before SP6. Not tested on such a system.
- Uninstalling gives web links and HTML files back to Internet Explorer if Darkside
  was the default browser. They kept pointing at the deleted program, on 9x too.

`mozconfig` now uses `-march=pentium2`; with `pentium3` the compiler puts SSE
instructions everywhere, which crash on NT 4.

- [x] NT 4, administrator: install, plain start, second start opens a tab in the
      running copy, default browser, uninstall. The profile is kept.
- [x] NT 4, normal user, NTFS, read-only program folder: setup refuses with the
      message; Darkside starts and makes a profile.
- [x] Me: install with Quick Launch, start, text page, default browser, uninstall.
- [x] NT 4: Mail (account wizard), Composer and Chat open. No account or server tried.
- [x] 98 SE (`pentium3,+sse2`): install, plain start, HTTPS pages, default browser, links
      and files opened from Windows, second start, text page with rotated text and web
      fonts, JavaScript, arrow panel, Open, Save, multiple-file and folder dialogs,
      wallpaper, "Open Containing Folder", `OS.File`, Mail, Composer, Chat, Windows
      shutdown with an unsaved page, uninstall. Internet Explorer gets the links back
      and the profile is kept. Ogg Theora video crashes there as on Me (stage 3).
- [ ] 98 SE: two of four setup runs ended in a blue screen (`VXD ENABLE(04) + 000011C2`)
      after everything was installed. Both were started from a batch file that first
      exported registry keys. Setup started normally, or from a plain DOS window, was
      fine, and so was the batch with Notepad instead of setup. Cause unknown.
- [ ] Open: Quick Launch on NT 4. What "Yes" to the default browser question
      does for a normal user on NT 4.
- [ ] The splash screen still says "for Windows 98 and Me" (a picture).

## Order and risk

All stages are done, except for the open points in stages 5 and 6. Each stage has an exit check. Main risks, highest first:

1. Unchecked SSE code in third-party media libraries (stage 3; none left that the
   object scan or the `pentium2` VM shows).
2. The non-SSE2 JavaScript path being little tested.
3. NT 4 GDI differences in text and web fonts on real sites (stages 4 and 5).
4. Build environment differences (stage 0).

Stages 1, 3 and 4 are mostly reusable for Windows 95 and NT 3.51.

## Rebasing and pull requests

Checked on 2026-12-24 with trial merges:

- `MiloComputing/UXP`, branch `darkside`: same commit as our base, no rebase needed.
- `roytam1/UXP`, branch `custom`: 53 commits ahead of our merge base. The NT 4 changes
  add no conflict; Darkside's own commits have one, in `toolkit/modules/ZipUtils.jsm`.

That repository has neither Darkside nor `w9x/`, so only general engine fixes fit there:

| Change | Files | Applies as is |
|---|---|---|
| Startup mutex name | `nsNativeAppSupportWin.cpp` | yes |
| Message-only window fallback | `message_pump_win.cc`, `WindowsMessageLoop.cpp` | yes |
| File dialog size | `nsFilePicker.cpp` | yes |
| New MinGW headers | `DXVA2Manager.cpp` | yes |
| SSE only if the system saves it | `mfbt/OSSavesSSE.h` and its users | all but `SkCpu.cpp` |
| Windows, fonts, "Open Containing Folder" | `nsWindow.cpp`, `nsLocalFileWin.cpp`, cairo, `gfxGDIFontList.cpp` | no, built on Darkside's changes |

Keep these as separate commits, apart from the `w9x/` ones. After every rebase:

1. `me_imports.py --nt4`, `--98se` and without an option: no missing imports.
2. Look for new `cpuid` checks that don't ask `MozOSSavesSSE()`, and for new
   `HWND_MESSAGE` windows and `Local\` or `Global\` object names.
3. Build with `mozconfig` as it is, then a plain start of the installed copy on NT 4.
