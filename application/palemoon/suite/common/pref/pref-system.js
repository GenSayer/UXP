/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

function GetShellService()
{
  try {
    return Components.classes["@mozilla.org/browser/shell-service;1"]
                     .getService(Components.interfaces.nsIShellService);
  } catch (e) {
    return null;
  }
}

function Startup()
{
  UpdateDefaultBrowser();
}

function UpdateDefaultBrowser()
{
  var shell = GetShellService();
  var isDefault = shell && shell.isDefaultBrowser(false, true);
  document.getElementById("defaultBrowserNo").hidden = isDefault;
  document.getElementById("defaultBrowserYes").hidden = !isDefault;
  var button = document.getElementById("setDefaultBrowser");
  button.disabled = !shell || isDefault ||
    document.getElementById("pref.general.disable_button.default_browser").value;
}

function SetDefaultBrowser()
{
  var shell = GetShellService();
  if (!shell)
    return;
  try {
    shell.setDefaultBrowser(true, false);
  } catch (e) {
    Components.utils.reportError(e);
  }
  UpdateDefaultBrowser();
}
