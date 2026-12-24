; Installer for Darkside, the internet suite for Windows 9x and NT 4.0.
; ANSI NSIS (Unicode installers don't run on Windows 9x).
;   makensis -DSRCDIR=<packaged darkside dir> -DVERSION=<x.y.z> -DOUTFILE=<exe> darkside-w9x.nsi

Unicode false
SetCompressor /SOLID lzma
SetCompressorDictSize 8
RequestExecutionLevel admin

!ifndef SRCDIR
  !error "define SRCDIR"
!endif
!ifndef VERSION
  !define VERSION "0"
!endif
!ifndef OUTFILE
  !define OUTFILE "darkside-setup.exe"
!endif

!define APPNAME "Darkside"
!define EXE "darkside.exe"
!define REGKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Darkside"
; Quick Launch: Darkside starts with Windows from here (DarksideQuickLaunch.jsm
; writes and reads the same value)
!define RUNKEY "Software\Microsoft\Windows\CurrentVersion\Run"
!define RUNVALUE "Darkside Quick Launch"
; the window class of a running Darkside (its remoting name + MessageWindow)
!define MSGWINDOW "darksideMessageWindow"

!include "MUI2.nsh"
!include "nsDialogs.nsh"
!include "LogicLib.nsh"
!include "WinVer.nsh"

Var QuickLaunchBox
Var QuickLaunchOn

Name "${APPNAME}"
OutFile "${OUTFILE}"
InstallDir "$PROGRAMFILES\${APPNAME}"
InstallDirRegKey HKLM "${REGKEY}" "InstallLocation"
BrandingText "${APPNAME} ${VERSION}"

VIProductVersion "1.0.0.0"
VIAddVersionKey "ProductName" "${APPNAME}"
VIAddVersionKey "FileDescription" "${APPNAME} Setup"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Mozilla Public License 2.0"

!define MUI_ICON "${SRCDIR}\setup.ico"
!define MUI_UNICON "${SRCDIR}\setup.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${SRCDIR}\setup-side.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "${SRCDIR}\setup-side.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "${SRCDIR}\setup-header.bmp"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TEXT "This will install ${APPNAME} ${VERSION}, an internet suite for Windows 98, Windows Me and Windows NT 4.0: a web browser, mail and newsgroups, a web page editor, an address book and IRC chat.$\r$\n$\r$\nClick Next to continue."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Start ${APPNAME}"
!define MUI_FINISHPAGE_SHOWREADME "$INSTDIR\README-W9X.TXT"
!define MUI_FINISHPAGE_SHOWREADME_NOTCHECKED

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_LICENSE "${SRCDIR}\LICENSE.TXT"
!insertmacro MUI_PAGE_DIRECTORY
Page custom QuickLaunchPage QuickLaunchPageLeave
!define MUI_PAGE_CUSTOMFUNCTION_PRE CheckNotRunning
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

; Windows 9x has no private fonts, so Darkside registers its bundled fonts
; system-wide (AddFontResource), which keeps the files open until they are
; removed. Drop every registration of a font file before replacing or
; deleting it.
!macro UnloadFontFn PREFIX
Function ${PREFIX}UnloadFonts
  StrCpy $R1 0
  loop:
    System::Call 'gdi32::RemoveFontResourceA(t "$INSTDIR\fonts\TwemojiMozilla.ttf") i .R0'
    IntCmp $R0 0 done
    IntOp $R1 $R1 + 1
    IntCmp $R1 64 done loop done
  done:
FunctionEnd
!macroend
!insertmacro UnloadFontFn ""
!insertmacro UnloadFontFn "un."

;; Quick Launch, as in the Netscape 7 and Mozilla 1.4 installers: the
;; choice is shown on every install, set as it is now
Function .onInit
  ; NT: the program folder, HKEY_LOCAL_MACHINE and the shortcuts for all users
  ; need rights. Without them setup would seem to work and leave no way to
  ; uninstall. On 9x everyone counts as an administrator.
  UserInfo::GetAccountType
  Pop $0
  ${If} $0 != "Admin"
  ${AndIf} $0 != "Power"
    MessageBox MB_OK|MB_ICONSTOP "To install ${APPNAME}, log on as an administrator.$\r$\n$\r$\nWithout an administrator you can use the zip instead: unzip it into a folder of your own and run ${EXE}." /SD IDOK
    SetErrorLevel 5
    Quit
  ${EndIf}
  ${If} ${IsWinNT4}
  ${AndIf} ${AtMostServicePack} 5
    MessageBox MB_YESNO|MB_ICONEXCLAMATION "${APPNAME} was made for Windows NT 4.0 with Service Pack 6a, and this computer has an older one. It may not start.$\r$\n$\r$\nInstall anyway?" /SD IDYES IDYES +2
    Quit
  ${EndIf}

  StrCpy $QuickLaunchOn ${BST_UNCHECKED}
  ReadRegStr $0 HKCU "${RUNKEY}" "${RUNVALUE}"
  ${If} $0 != ""
    StrCpy $QuickLaunchOn ${BST_CHECKED}
  ${EndIf}
FunctionEnd

Function QuickLaunchPage
  !insertmacro MUI_HEADER_TEXT "Quick Launch" "Make ${APPNAME} start faster."
  nsDialogs::Create 1018
  Pop $0
  ${If} $0 == error
    Abort
  ${EndIf}
  ${NSD_CreateLabel} 0 0 100% 60u "With Quick Launch, ${APPNAME} starts with Windows and stays in memory when you close its windows, so they open much faster. An icon by the clock opens Navigator, Mail && Newsgroups, Composer, the Address Book or IRC Chat.$\r$\n$\r$\nQuick Launch uses some memory all the time. You can turn it on or off later in Preferences, under Advanced, System."
  Pop $0
  ${NSD_CreateCheckbox} 0 70u 100% 12u "&Keep ${APPNAME} in memory to improve startup performance"
  Pop $QuickLaunchBox
  ${NSD_SetState} $QuickLaunchBox $QuickLaunchOn
  nsDialogs::Show
FunctionEnd

Function QuickLaunchPageLeave
  ${NSD_GetState} $QuickLaunchBox $QuickLaunchOn
FunctionEnd

;; A running Darkside keeps its files open. With Quick Launch it can be
;; running with no window, so say where to find it.
Function CheckNotRunning
  check:
    FindWindow $0 "${MSGWINDOW}"
    ${If} $0 <> 0
      MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "${APPNAME} is running. Close all of its windows first.$\r$\n$\r$\nIf Quick Launch is on, also right-click the ${APPNAME} icon by the clock and choose Exit ${APPNAME}.$\r$\n$\r$\nThen click Retry." IDRETRY check
      Quit
    ${EndIf}
FunctionEnd

Section "Install"
  SetOutPath "$INSTDIR"
  ; replace an earlier install cleanly; keep profiles (they live elsewhere)
  RMDir /r "$INSTDIR\browser"
  RMDir /r "$INSTDIR\defaults"
  Call UnloadFonts
  File /r "${SRCDIR}\*.*"
  Delete "$INSTDIR\setup.ico"
  Delete "$INSTDIR\setup-side.bmp"
  Delete "$INSTDIR\setup-header.bmp"

  WriteUninstaller "$INSTDIR\uninstall.exe"

  ; shortcuts for all users on NT (no difference on 9x). Setup used to make
  ; them only for whoever installed: remove those first.
  Delete "$DESKTOP\${APPNAME}.lnk"
  RMDir /r "$SMPROGRAMS\${APPNAME}"
  SetShellVarContext all
  CreateDirectory "$SMPROGRAMS\${APPNAME}"
  CreateShortCut "$SMPROGRAMS\${APPNAME}\${APPNAME}.lnk" "$INSTDIR\${EXE}"
  CreateShortCut "$SMPROGRAMS\${APPNAME}\${APPNAME} Mail & Newsgroups.lnk" "$INSTDIR\${EXE}" "-mail"
  CreateShortCut "$SMPROGRAMS\${APPNAME}\${APPNAME} Composer.lnk" "$INSTDIR\${EXE}" "-edit"
  CreateShortCut "$SMPROGRAMS\${APPNAME}\${APPNAME} IRC Chat.lnk" "$INSTDIR\${EXE}" "-chat"
  CreateShortCut "$SMPROGRAMS\${APPNAME}\${APPNAME} (Safe Mode).lnk" "$INSTDIR\${EXE}" "-safe-mode"
  ; as Netscape 7 had under Utilities: the only way to the profiles on 9x
  CreateShortCut "$SMPROGRAMS\${APPNAME}\${APPNAME} Profile Manager.lnk" "$INSTDIR\${EXE}" "-profilemanager"
  CreateShortCut "$SMPROGRAMS\${APPNAME}\Uninstall ${APPNAME}.lnk" "$INSTDIR\uninstall.exe"
  CreateShortCut "$DESKTOP\${APPNAME}.lnk" "$INSTDIR\${EXE}"

  WriteRegStr HKLM "${REGKEY}" "DisplayName" "${APPNAME} ${VERSION}"
  WriteRegStr HKLM "${REGKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "${REGKEY}" "DisplayIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKLM "${REGKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${REGKEY}" "UninstallString" '"$INSTDIR\uninstall.exe"'
  WriteRegStr HKLM "${REGKEY}" "Publisher" "The Darkside project"
  WriteRegStr HKLM "${REGKEY}" "URLInfoAbout" "https://milocomputing.github.io/darkside/"
  WriteRegDWORD HKLM "${REGKEY}" "NoModify" 1
  WriteRegDWORD HKLM "${REGKEY}" "NoRepair" 1

  ; Quick Launch: Darkside reads this value at startup and sets its
  ; preference to match
  ${If} $QuickLaunchOn == ${BST_CHECKED}
    WriteRegStr HKCU "${RUNKEY}" "${RUNVALUE}" '"$INSTDIR\${EXE}" -turbo'
  ${Else}
    DeleteRegValue HKCU "${RUNKEY}" "${RUNVALUE}"
  ${EndIf}
SectionEnd

; Setting Darkside as the default browser before Windows 2000 writes these for
; all users (nsWindowsShellService.cpp). Undo what still points here, or web
; links would start a program that is gone. Internet Explorer gets them.
!macro RestoreProtocol PROTO
  ReadRegStr $0 HKCR "${PROTO}\shell\open\command" ""
  StrLen $1 '"$INSTDIR\${EXE}"'
  StrCpy $0 $0 $1
  ${If} $0 == '"$INSTDIR\${EXE}"'
    ${If} $R2 != ""
      WriteRegStr HKCR "${PROTO}\shell\open\command" "" '"$R2" "%1"'
      WriteRegStr HKCR "${PROTO}\DefaultIcon" "" "$R2,0"
    ${Else}
      DeleteRegKey HKCR "${PROTO}\shell"
      DeleteRegKey HKCR "${PROTO}\DefaultIcon"
    ${EndIf}
  ${EndIf}
!macroend
!macro RestoreExt EXT
  ReadRegStr $0 HKCR "${EXT}" ""
  ${If} $0 == "DarksideHTML"
    ReadRegStr $1 HKCR "htmlfile\shell\open\command" ""
    ${If} $1 != ""
      WriteRegStr HKCR "${EXT}" "" "htmlfile"
    ${Else}
      DeleteRegValue HKCR "${EXT}" ""
    ${EndIf}
  ${EndIf}
!macroend

Function un.RestoreDefaultBrowser
  ReadRegStr $R2 HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\IEXPLORE.EXE" ""
  ${IfNot} ${FileExists} "$R2"
    StrCpy $R2 "$PROGRAMFILES\Plus!\Microsoft Internet\iexplore.exe"
    ${IfNot} ${FileExists} "$R2"
      StrCpy $R2 ""
    ${EndIf}
  ${EndIf}
  !insertmacro RestoreProtocol "http"
  !insertmacro RestoreProtocol "https"
  !insertmacro RestoreProtocol "ftp"
  !insertmacro RestoreExt ".htm"
  !insertmacro RestoreExt ".html"
  !insertmacro RestoreExt ".shtml"
  !insertmacro RestoreExt ".xht"
  !insertmacro RestoreExt ".xhtml"
  DeleteRegKey HKCR "DarksideHTML"
  DeleteRegKey HKCR "DarksideURL"
  ReadRegStr $0 HKLM "Software\Clients\StartMenuInternet" ""
  ${If} $0 == "DARKSIDE.EXE"
    DeleteRegValue HKLM "Software\Clients\StartMenuInternet" ""
  ${EndIf}
  DeleteRegKey HKLM "Software\Clients\StartMenuInternet\DARKSIDE.EXE"
FunctionEnd

Function un.onInit
  UserInfo::GetAccountType
  Pop $0
  ${If} $0 != "Admin"
  ${AndIf} $0 != "Power"
    MessageBox MB_OK|MB_ICONSTOP "To remove ${APPNAME}, log on as an administrator." /SD IDOK
    Abort
  ${EndIf}
  FindWindow $0 "${MSGWINDOW}"
  ${If} $0 <> 0
    MessageBox MB_OK|MB_ICONEXCLAMATION "${APPNAME} is running. Close all of its windows, and if Quick Launch is on, right-click the ${APPNAME} icon by the clock and choose Exit ${APPNAME}. Then run the uninstaller again." /SD IDOK
    Abort
  ${EndIf}
FunctionEnd

Section "Uninstall"
  ; only remove the folder if it really holds Darkside
  Call un.UnloadFonts
  Call un.RestoreDefaultBrowser
  IfFileExists "$INSTDIR\${EXE}" 0 +2
    RMDir /r "$INSTDIR"
  Delete "$DESKTOP\${APPNAME}.lnk"
  RMDir /r "$SMPROGRAMS\${APPNAME}"
  SetShellVarContext all
  Delete "$DESKTOP\${APPNAME}.lnk"
  RMDir /r "$SMPROGRAMS\${APPNAME}"
  DeleteRegValue HKCU "${RUNKEY}" "${RUNVALUE}"
  DeleteRegKey HKLM "${REGKEY}"
SectionEnd
