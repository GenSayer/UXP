/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

Components.utils.import("resource://gre/modules/AddonManager.jsm");

// Darkside Modern and Classic first, in Netscape 7's order, then the rest
const kBuiltInThemes = ["modern@darkside", "classic@darkside"];

// Pictures of the themes that come with Darkside, all taken the same way:
// Navigator's toolbars at the same size
const kStrataID = "{972ce4c6-7e08-4474-a285-3208198ce6fd}";
const kPreviews = {
  "modern@darkside": "chrome://communicator/content/pref/theme-modern.png",
  "classic@darkside": "chrome://communicator/content/pref/theme-classic.png",
  [kStrataID]: "chrome://communicator/content/pref/theme-strata.png"
};

var gThemes = [];

function Startup()
{
  FillThemeList();
  window.addEventListener("dialogaccept", ApplyTheme, false);
}

function FillThemeList()
{
  AddonManager.getAddonsByTypes(["theme"], function(aThemes) {
    var rank = t => (kBuiltInThemes.indexOf(t.id) + 1) || kBuiltInThemes.length + 1;
    aThemes.sort((a, b) => (rank(a) - rank(b)) || a.name.localeCompare(b.name));
    gThemes = aThemes;

    var list = document.getElementById("themeList");
    while (list.lastChild)
      list.lastChild.remove();
    var selected = null;
    for (let theme of aThemes) {
      let item = list.appendItem(theme.name, theme.id);
      // the theme in use after a restart is the one not user-disabled
      if (!theme.userDisabled)
        selected = item;
    }
    if (selected) {
      list.selectedItem = selected;
      list.ensureElementIsVisible(selected);
    }
    ShowThemeDetails();
  });
}

function GetSelectedTheme()
{
  var item = document.getElementById("themeList").selectedItem;
  return item && gThemes.find(theme => theme.id == item.value);
}

function ShowThemeDetails()
{
  var theme = GetSelectedTheme();
  var preview = document.getElementById("themePreview");
  var screenshot = theme && theme.screenshots && theme.screenshots[0];
  // a preview picture, never the add-on's icon: icons are drawn at all
  // sorts of sizes and look like nothing of the theme
  preview.src = theme && (kPreviews[theme.id] ||
                          (screenshot && screenshot.url)) || "";
  preview.hidden = !preview.src;
  document.getElementById("themeNoPreview").hidden = !theme || !!preview.src;
  document.getElementById("themeName").value = theme ? theme.name : "";
  var bundle = document.getElementById("bundle_prefutilities");
  var creator = theme && theme.creator ? theme.creator.name : "";
  document.getElementById("themeCreator").textContent =
    creator && bundle ? bundle.getFormattedString("themeCreator", [creator])
                      : creator;
  document.getElementById("themeDescription").textContent =
    theme && theme.description || "";
  document.getElementById("themeRestartNote").hidden =
    !theme || !theme.userDisabled;
  document.getElementById("uninstallTheme").disabled =
    !theme || kBuiltInThemes.indexOf(theme.id) != -1 ||
    !(theme.permissions & AddonManager.PERM_CAN_UNINSTALL);
}

function UninstallTheme()
{
  var theme = GetSelectedTheme();
  if (!theme)
    return;
  if (!theme.userDisabled) {
    // fall back to Darkside Modern
    let modern = gThemes.find(t => t.id == kBuiltInThemes[0]);
    if (modern)
      modern.userDisabled = false;
  }
  theme.uninstall();
  FillThemeList();
}

function ApplyTheme()
{
  var theme = GetSelectedTheme();
  if (!theme || !theme.userDisabled)
    return;
  theme.userDisabled = false;
  if (!(theme.pendingOperations & AddonManager.PENDING_ENABLE))
    return; // applied at once

  var pane = document.getElementById("themes_pane");
  var ps = Services.prompt;
  var flags = ps.BUTTON_POS_0 * ps.BUTTON_TITLE_IS_STRING +
              ps.BUTTON_POS_1 * ps.BUTTON_TITLE_IS_STRING +
              ps.BUTTON_POS_0_DEFAULT;
  var button = ps.confirmEx(window, pane.getAttribute("restarttitle"),
                            pane.getAttribute("restarttext"), flags,
                            pane.getAttribute("restartnow"),
                            pane.getAttribute("restartlater"),
                            null, null, {});
  if (button != 0)
    return;
  var cancel = Components.classes["@mozilla.org/supports-PRBool;1"]
                         .createInstance(Components.interfaces.nsISupportsPRBool);
  Services.obs.notifyObservers(cancel, "quit-application-requested", "restart");
  if (!cancel.data)
    Services.startup.quit(Components.interfaces.nsIAppStartup.eAttemptQuit |
                          Components.interfaces.nsIAppStartup.eRestart);
}
