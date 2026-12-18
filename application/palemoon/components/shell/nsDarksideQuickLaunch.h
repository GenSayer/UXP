/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

#ifndef nsDarksideQuickLaunch_h
#define nsDarksideQuickLaunch_h

#include <windows.h>
#include "nscore.h"
#include "nsStringAPI.h"
#include "nsTArray.h"
#include "nsIDarksideQuickLaunch.h"

class nsDarksideQuickLaunch final : public nsIDarksideQuickLaunch
{
public:
  NS_DECL_ISUPPORTS
  NS_DECL_NSIDARKSIDEQUICKLAUNCH

  nsDarksideQuickLaunch();

private:
  ~nsDarksideQuickLaunch();

  static LRESULT CALLBACK WindowProc(HWND aWnd, UINT aMsg, WPARAM aWParam,
                                     LPARAM aLParam);
  bool EnsureWindow();
  bool AddIcon();
  void ShowMenu();
  void Notify(const nsAString& aId);

  HWND mWnd;
  HICON mIcon;
  bool mShown;
  nsString mTooltip;
  nsTArray<nsString> mIds;
  nsTArray<nsString> mLabels;
};

#define NS_DARKSIDEQUICKLAUNCH_CID \
{ 0xc054bdee, 0x11fa, 0x4287, { 0xb4, 0xd0, 0x57, 0x50, 0x12, 0xf2, 0x61, 0xa8 } }

#define NS_DARKSIDEQUICKLAUNCH_CONTRACTID "@darkside/quicklaunch;1"

#endif
