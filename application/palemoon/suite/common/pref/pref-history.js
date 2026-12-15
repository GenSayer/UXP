/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

function Startup()
{
  var globalHistButton = document.getElementById("browserClearHistory");
  var globalHistory = Components.classes["@mozilla.org/browser/nav-history-service;1"]
                                .getService(Components.interfaces.nsINavHistoryService);
  if (!globalHistory.hasHistoryEntries)
    globalHistButton.disabled = true;
}

function prefClearGlobalHistory(aButton)
{
  Components.utils.import("resource://gre/modules/PlacesUtils.jsm");
  PlacesUtils.history.clear();
  aButton.disabled = true;
}
