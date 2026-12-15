/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

// Darkside: Navigator's sanitizer (privacy.clearOnShutdown.* and the
// Clear Recent History dialog), which does the actual clearing.

function Startup()
{
  UpdateShutdownItems();
}

function UpdateShutdownItems()
{
  var enabled = document.getElementById("privacy.sanitize.sanitizeOnShutdown").value;
  var boxes = document.getElementById("shutdownItems")
                      .getElementsByTagName("checkbox");
  for (let box of boxes)
    EnableElement(box, enabled, false);
}

// "Browsing & Download History" covers both, as in Navigator's dialog.
function SyncDownloads(aValue)
{
  document.getElementById("privacy.clearOnShutdown.downloads").value = aValue;
}

function clearPrivateDataNow()
{
  Components.classes["@mozilla.org/browser/browserglue;1"]
            .getService(Components.interfaces.nsIBrowserGlue)
            .sanitize(window);
}
