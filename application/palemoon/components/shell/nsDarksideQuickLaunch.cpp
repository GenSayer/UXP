/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/*
 * Darkside: the Quick Launch icon in the Windows notification area, as in
 * Netscape 7 and Mozilla 1.4. A hidden window receives the icon's mouse
 * messages; its right-click menu is an ordinary Windows menu. What the
 * items do is up to the observers of "darkside-quicklaunch" (QuickLaunch.jsm).
 *
 * ANSI Win32 calls and the original NOTIFYICONDATA size only, so the icon
 * works on Windows 95/98/Me as well as on NT.
 */

#include "nsDarksideQuickLaunch.h"
#include <shellapi.h>
#include "nsCOMPtr.h"
#include "nsIObserverService.h"
#include "nsServiceManagerUtils.h"
#include "nsThreadUtils.h"

#define DS_QL_WINDOW_CLASS "DarksideQuickLaunchWindow"
#define DS_QL_CALLBACK (WM_USER + 0x51)
#define DS_QL_ICON_ID 1
#define DS_QL_FIRST_COMMAND 100
// the icon resource of darkside.exe
#define DS_QL_APPICON 1

static UINT sTaskbarCreated = 0;

NS_IMPL_ISUPPORTS(nsDarksideQuickLaunch, nsIDarksideQuickLaunch)

nsDarksideQuickLaunch::nsDarksideQuickLaunch()
  : mWnd(nullptr)
  , mIcon(nullptr)
  , mShown(false)
{
}

nsDarksideQuickLaunch::~nsDarksideQuickLaunch()
{
  HideIcon();
  if (mWnd) {
    ::DestroyWindow(mWnd);
  }
  if (mIcon) {
    ::DestroyIcon(mIcon);
  }
}

// Wide text to the ANSI code page, for the 9x shell
static void
ToAnsi(const nsAString& aText, char* aBuffer, int aSize)
{
  aBuffer[0] = '\0';
  if (aText.IsEmpty()) {
    return;
  }
  int len = ::WideCharToMultiByte(CP_ACP, 0, (LPCWSTR)aText.BeginReading(),
                                  aText.Length(), aBuffer, aSize - 1,
                                  nullptr, nullptr);
  aBuffer[len > 0 ? len : 0] = '\0';
}

bool
nsDarksideQuickLaunch::EnsureWindow()
{
  if (mWnd) {
    return true;
  }
  HINSTANCE inst = ::GetModuleHandleA(nullptr);
  WNDCLASSA wc;
  memset(&wc, 0, sizeof(wc));
  wc.lpfnWndProc = WindowProc;
  wc.hInstance = inst;
  wc.lpszClassName = DS_QL_WINDOW_CLASS;
  ::RegisterClassA(&wc); // fails harmlessly if already registered

  mWnd = ::CreateWindowA(DS_QL_WINDOW_CLASS, "Darkside Quick Launch",
                         WS_POPUP, 0, 0, 0, 0, nullptr, nullptr, inst,
                         nullptr);
  if (!mWnd) {
    return false;
  }
  ::SetWindowLongPtrA(mWnd, GWLP_USERDATA, (LONG_PTR)this);
  if (!sTaskbarCreated) {
    sTaskbarCreated = ::RegisterWindowMessageA("TaskbarCreated");
  }
  if (!mIcon) {
    // the size Windows gives every small icon, so it lines up with the
    // others by the clock (16x16 unless the display settings change it)
    int cx = ::GetSystemMetrics(SM_CXSMICON);
    int cy = ::GetSystemMetrics(SM_CYSMICON);
    mIcon = (HICON)::LoadImageA(inst, MAKEINTRESOURCEA(DS_QL_APPICON),
                                IMAGE_ICON, cx > 0 ? cx : 16,
                                cy > 0 ? cy : 16, LR_DEFAULTCOLOR);
  }
  return true;
}

bool
nsDarksideQuickLaunch::AddIcon()
{
  NOTIFYICONDATAA nid;
  memset(&nid, 0, sizeof(nid));
  // the Windows 95 size: newer fields would make 9x refuse the call
  nid.cbSize = NOTIFYICONDATAA_V1_SIZE;
  nid.hWnd = mWnd;
  nid.uID = DS_QL_ICON_ID;
  nid.uFlags = NIF_ICON | NIF_MESSAGE | NIF_TIP;
  nid.uCallbackMessage = DS_QL_CALLBACK;
  nid.hIcon = mIcon;
  ToAnsi(mTooltip, nid.szTip, 64);
  if (mShown) {
    return ::Shell_NotifyIconA(NIM_MODIFY, &nid) ||
           ::Shell_NotifyIconA(NIM_ADD, &nid);
  }
  return ::Shell_NotifyIconA(NIM_ADD, &nid);
}

NS_IMETHODIMP
nsDarksideQuickLaunch::ShowIcon(const nsAString& aTooltip,
                                const nsAString& aMenu)
{
  if (!EnsureWindow()) {
    return NS_ERROR_FAILURE;
  }
  mTooltip = aTooltip;
  mIds.Clear();
  mLabels.Clear();

  // "id=label" lines, "-" for a separator
  const char16_t* p = aMenu.BeginReading();
  const char16_t* end = aMenu.EndReading();
  while (p < end) {
    const char16_t* lineEnd = p;
    while (lineEnd < end && *lineEnd != '\n') {
      lineEnd++;
    }
    const char16_t* last = lineEnd;
    if (last > p && *(last - 1) == '\r') {
      last--;
    }
    if (last - p == 1 && *p == '-') {
      mIds.AppendElement(nsString());
      mLabels.AppendElement(nsString());
    } else {
      const char16_t* eq = p;
      while (eq < last && *eq != '=') {
        eq++;
      }
      if (eq > p && eq < last) {
        mIds.AppendElement(nsString(p, eq - p));
        mLabels.AppendElement(nsString(eq + 1, last - eq - 1));
      }
    }
    p = lineEnd + 1;
  }

  if (!AddIcon()) {
    return NS_ERROR_FAILURE;
  }
  mShown = true;
  return NS_OK;
}

NS_IMETHODIMP
nsDarksideQuickLaunch::HideIcon()
{
  if (!mShown || !mWnd) {
    return NS_OK;
  }
  NOTIFYICONDATAA nid;
  memset(&nid, 0, sizeof(nid));
  nid.cbSize = NOTIFYICONDATAA_V1_SIZE;
  nid.hWnd = mWnd;
  nid.uID = DS_QL_ICON_ID;
  ::Shell_NotifyIconA(NIM_DELETE, &nid);
  mShown = false;
  return NS_OK;
}

NS_IMETHODIMP
nsDarksideQuickLaunch::GetIconShown(bool* aShown)
{
  *aShown = mShown;
  return NS_OK;
}

void
nsDarksideQuickLaunch::ShowMenu()
{
  HMENU menu = ::CreatePopupMenu();
  if (!menu) {
    return;
  }
  bool first = true;
  for (uint32_t i = 0; i < mIds.Length(); i++) {
    if (mIds[i].IsEmpty()) {
      ::AppendMenuA(menu, MF_SEPARATOR, 0, nullptr);
      continue;
    }
    char label[256];
    ToAnsi(mLabels[i], label, sizeof(label));
    ::AppendMenuA(menu, MF_STRING, DS_QL_FIRST_COMMAND + i, label);
    if (first) {
      ::SetMenuDefaultItem(menu, DS_QL_FIRST_COMMAND + i, FALSE);
      first = false;
    }
  }

  POINT pt;
  ::GetCursorPos(&pt);
  // Without these two the menu would not close when clicked away from
  // (Microsoft Knowledge Base Q135788)
  ::SetForegroundWindow(mWnd);
  UINT cmd = ::TrackPopupMenu(menu, TPM_RETURNCMD | TPM_RIGHTBUTTON |
                                    TPM_NONOTIFY,
                              pt.x, pt.y, 0, mWnd, nullptr);
  ::PostMessageA(mWnd, WM_NULL, 0, 0);
  ::DestroyMenu(menu);

  if (cmd >= DS_QL_FIRST_COMMAND &&
      cmd - DS_QL_FIRST_COMMAND < mIds.Length()) {
    Notify(mIds[cmd - DS_QL_FIRST_COMMAND]);
  }
}

namespace {
class QuickLaunchNotifier : public mozilla::Runnable
{
public:
  explicit QuickLaunchNotifier(const nsAString& aId) : mId(aId) {}
  NS_IMETHOD Run() override
  {
    nsCOMPtr<nsIObserverService> obs =
      do_GetService("@mozilla.org/observer-service;1");
    if (obs) {
      obs->NotifyObservers(nullptr, "darkside-quicklaunch", mId.get());
    }
    return NS_OK;
  }
private:
  nsString mId;
};
} // namespace

void
nsDarksideQuickLaunch::Notify(const nsAString& aId)
{
  // after the menu's message loop has finished
  nsCOMPtr<nsIRunnable> event = new QuickLaunchNotifier(aId);
  NS_DispatchToMainThread(event);
}

LRESULT CALLBACK
nsDarksideQuickLaunch::WindowProc(HWND aWnd, UINT aMsg, WPARAM aWParam,
                                  LPARAM aLParam)
{
  nsDarksideQuickLaunch* self =
    (nsDarksideQuickLaunch*)::GetWindowLongPtrA(aWnd, GWLP_USERDATA);
  if (self) {
    if (aMsg == DS_QL_CALLBACK && aWParam == DS_QL_ICON_ID) {
      switch (aLParam) {
        case WM_LBUTTONDBLCLK:
          self->Notify(NS_LITERAL_STRING("default"));
          return 0;
        case WM_RBUTTONUP:
          self->ShowMenu();
          return 0;
      }
    } else if (sTaskbarCreated && aMsg == sTaskbarCreated && self->mShown) {
      // Explorer restarted: put the icon back
      self->mShown = false;
      self->mShown = self->AddIcon();
      return 0;
    }
  }
  return ::DefWindowProcA(aWnd, aMsg, aWParam, aLParam);
}
