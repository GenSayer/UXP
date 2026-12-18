/* -*- Mode: Java; tab-width: 2; indent-tabs-mode: nil; c-basic-offset: 2 -*- */
/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

// The content of this file is loaded into the scope of the
// prefwindow and will be available to all prefpanes!

function OnLoad()
{
  // Make sure that the preferences window fits the screen.
  let dialog    = document.documentElement;
  let curHeight = dialog.scrollHeight;
  let curWidth  = dialog.scrollWidth;

  // Leave some space for desktop toolbar and window decoration.
  let maxHeight = window.screen.availHeight - 48;
  let maxWidth  = window.screen.availWidth  - 24;

  // Trigger overflow situation within 40px for bug 868495 expansions.
  let setHeight = curHeight > maxHeight - 40 ? maxHeight : curHeight;
  let setWidth  = curWidth  > maxWidth ? maxWidth : curWidth;

  if (setHeight == curHeight && setWidth == curWidth)
    dialog.setAttribute("overflow", "visible");

  window.innerHeight = setHeight;
  window.innerWidth  = setWidth;
}

function EnableElementById(aElementId, aEnable, aFocus)
{
  EnableElement(document.getElementById(aElementId), aEnable, aFocus);
}

function EnableElement(aElement, aEnable, aFocus)
{
  let pref = document.getElementById(aElement.getAttribute("preference"));
  let enabled = aEnable && !pref.locked;

  aElement.disabled = !enabled;

  if (enabled && aFocus)
    aElement.focus();
}

function WriteSoundField(aField, aValue)
{
  var file = GetFileFromString(aValue);
  if (file)
  {
    aField.file = file;
    aField.label = (/Mac/.test(navigator.platform)) ? file.leafName : file.path;
  }
}

function SelectSound(aSoundUrlPref)
{
  const nsIFilePicker = Components.interfaces.nsIFilePicker;
  var fp = Components.classes["@mozilla.org/filepicker;1"]
                     .createInstance(nsIFilePicker);
  var prefutilitiesBundle = document.getElementById("bundle_prefutilities");
  fp.init(window, prefutilitiesBundle.getString("choosesound"),
          nsIFilePicker.modeOpen);

  var file = GetFileFromString(aSoundUrlPref.value);
  if (file && file.parent && file.parent.exists())
    fp.displayDirectory = file.parent;

  var filterExts = "*.wav; *.wave";
  // On Mac, allow AIFF and CAF files too.
  if (/Mac/.test(navigator.platform))
    filterExts += "; *.aif; *.aiff; *.caf";
  fp.appendFilter(prefutilitiesBundle.getString("SoundFiles"), filterExts);
  fp.appendFilters(nsIFilePicker.filterAll);

  if (fp.show() == nsIFilePicker.returnOK)
    aSoundUrlPref.value = fp.fileURL.spec;
}

function PlaySound(aValue, aMail)
{
  const nsISound = Components.interfaces.nsISound;
  var sound = Components.classes["@mozilla.org/sound;1"]
                        .createInstance(nsISound);

  if (aValue)
    sound.play(Services.io.newURI(aValue, null, null));
  else if (aMail && !/Mac/.test(navigator.platform))
    sound.playEventSound(nsISound.EVENT_NEW_MAIL_RECEIVED);
  else
    sound.beep();
}

// Darkside: the managers the panes open. SeaMonkey's Data Manager is not
// part of Darkside, so cookies, passwords and site permissions use the
// Navigator's (Pale Moon's) dialogs.
var DarksidePrefs = {
  // [block, session, allow] buttons, then title and intro strings
  PERMISSIONS: {
    "cookie":      [true,  true,  true,  "cookiepermissionstitle",
                    "cookiepermissionstext"],
    "image":       [true,  false, true,  "imagepermissionstitle",
                    "imagepermissionstext"],
    "popup":       [false, false, true,  "popuppermissionstitle",
                    "popuppermissionstext"],
    "install":     [false, false, true,  "addons_permissions_title",
                    "addonspermissionstext"],
    "offline-app": [false, false, false, "offlinepermissionstitle",
                    "offlinepermissionstext"],
    "login-saving": [true, false, false, "savedLoginsExceptions_title",
                     "savedLoginsExceptions_desc"]
  },

  _getString: function(aName) {
    try {
      return document.getElementById("bundlePreferences").getString(aName);
    } catch (e) {
      return document.getElementById("bundle_prefutilities").getString(aName);
    }
  },

  openPermissions: function(aType) {
    var spec = this.PERMISSIONS[aType];
    var params = {
      blockVisible: spec[0],
      sessionVisible: spec[1],
      allowVisible: spec[2],
      prefilledHost: "",
      permissionType: aType,
      windowTitle: this._getString(spec[3]),
      introText: this._getString(spec[4])
    };
    if (aType == "offline-app")
      params.manageCapability = Components.interfaces.nsIPermissionManager.DENY_ACTION;
    if (aType == "login-saving")
      params.hideStatusColumn = true;
    document.documentElement.openWindow("Browser:Permissions",
                                        "chrome://browser/content/preferences/permissions.xul",
                                        "resizable", params);
  },

  openCookies: function() {
    document.documentElement.openWindow("Browser:Cookies",
                                        "chrome://browser/content/preferences/cookies.xul",
                                        "resizable", null);
  },

  openPasswords: function() {
    document.documentElement.openWindow("Toolkit:PasswordManager",
                                        "chrome://passwordmgr/content/passwordManager.xul",
                                        "resizable", null);
  },

  // Opens the address in a pref (formatted, as with %LOCALE%) in a
  // Navigator tab, or a new Navigator window when there is none.
  openURLPref: function(aPrefName) {
    var url = Services.urlFormatter.formatURLPref(aPrefName);
    var win = Services.wm.getMostRecentWindow("navigator:browser");
    if (win) {
      win.openUILinkIn(url, "tab");
      win.focus();
    } else {
      openDialog("chrome://browser/content/browser.xul", "_blank",
                 "chrome,all,dialog=no", url);
    }
  },

  openAddons: function(aView) {
    var win = Services.wm.getMostRecentWindow("navigator:browser");
    if (win) {
      win.BrowserOpenAddonsMgr(aView);
      win.focus();
    } else {
      openDialog("chrome://browser/content/browser.xul", "_blank",
                 "chrome,all,dialog=no", "about:addons");
    }
  },

  // Shows a pane by id, for a window that is already open.
  selectPane: function(aPaneID) {
    var pane = aPaneID && document.getElementById(aPaneID);
    if (!pane || pane.localName != "prefpane")
      return;
    var prefwindow = document.documentElement;
    prefwindow.showPane(pane);
    prefwindow.syncTreeWithPane(pane, true);
  }
};
