/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/*
 * Darkside: Quick Launch, as in Netscape 7 and Mozilla 1.4. With
 * browser.turbo.enabled (Preferences > Advanced > System), Darkside keeps
 * running after its last window closes, shows an icon in the Windows
 * notification area, and starts with Windows (darkside.exe -turbo, without
 * a window), so its windows open at once. The icon's menu opens the parts
 * of the suite, turns Quick Launch off or exits.
 *
 * As in Mozilla 1.4, the setting belongs to Windows rather than to a
 * profile: it is the "Darkside Quick Launch" value under HKCU\...\Run,
 * which the installer also sets. At startup the preference is set to
 * match it; changing the preference writes or removes it.
 */

this.EXPORTED_SYMBOLS = ["DarksideQuickLaunch"];

const { classes: Cc, interfaces: Ci, utils: Cu } = Components;

Cu.import("resource://gre/modules/Services.jsm");
Cu.import("resource://gre/modules/AppConstants.jsm");

const PREF = "browser.turbo.enabled";
const RUN_KEY = "Software\\Microsoft\\Windows\\CurrentVersion\\Run";
const RUN_VALUE = "Darkside Quick Launch";
const FEATURES = "chrome,extrachrome,menubar,resizable,scrollbars,status,toolbar,dialog=no";

this.DarksideQuickLaunch = {
  _initialized: false,
  // whether we are keeping Darkside alive with no windows
  _holding: false,

  get _tray() {
    try {
      return Cc["@darkside/quicklaunch;1"].getService(Ci.nsIDarksideQuickLaunch);
    } catch (ex) {
      return null;
    }
  },

  get enabled() {
    return Services.prefs.getBoolPref(PREF, false);
  },

  init: function() {
    if (this._initialized || AppConstants.platform != "win") {
      return;
    }
    this._initialized = true;
    Services.prefs.addObserver(PREF, this, false);
    Services.obs.addObserver(this, "darkside-quicklaunch", false);
    Services.obs.addObserver(this, "quit-application-granted", false);
    let registered = this._isRunAtStartup();
    if (registered != this.enabled) {
      // calls _update through the observer
      Services.prefs.setBoolPref(PREF, registered);
    } else {
      this._update();
    }
  },

  // Started by Windows with -turbo: stay up with no window, if Quick Launch
  // is still on. Returns false when it isn't, and Darkside should quit.
  startTurbo: function() {
    this.init();
    return this.enabled;
  },

  _update: function() {
    let enabled = this.enabled;
    if (enabled && !this._holding) {
      Services.startup.enterLastWindowClosingSurvivalArea();
      this._holding = true;
      this._showIcon();
    } else if (!enabled && this._holding) {
      this._release();
      // nothing open any more: Quick Launch was what kept Darkside running
      if (!Services.wm.getMostRecentWindow(null)) {
        Services.startup.quit(Ci.nsIAppStartup.eAttemptQuit);
      }
    }
    this._setRunAtStartup(enabled);
  },

  _release: function() {
    if (this._holding) {
      this._holding = false;
      Services.startup.exitLastWindowClosingSurvivalArea();
    }
    let tray = this._tray;
    if (tray) {
      tray.hideIcon();
    }
  },

  _showIcon: function() {
    let tray = this._tray;
    if (!tray) {
      return;
    }
    let bundle = Services.strings.createBundle(
      "chrome://browser/locale/darksideQuickLaunch.properties");
    let s = name => bundle.GetStringFromName(name);
    let menu = [
      "navigator=" + s("navigator"),
      "mail=" + s("mail"),
      "composer=" + s("composer"),
      "addressbook=" + s("addressbook"),
      "irc=" + s("irc"),
      "-",
      "disable=" + s("disable"),
      "exit=" + s("exit")
    ];
    try {
      tray.showIcon(s("tooltip"), menu.join("\n"));
    } catch (ex) {
      Cu.reportError(ex);
    }
  },

  _isRunAtStartup: function() {
    try {
      let key = Cc["@mozilla.org/windows-registry-key;1"]
                  .createInstance(Ci.nsIWindowsRegKey);
      key.open(Ci.nsIWindowsRegKey.ROOT_KEY_CURRENT_USER, RUN_KEY,
               Ci.nsIWindowsRegKey.ACCESS_READ);
      let found = key.hasValue(RUN_VALUE);
      key.close();
      return found;
    } catch (ex) {
      return false;
    }
  },

  // HKCU\...\Run: start Darkside with Windows while Quick Launch is on
  _setRunAtStartup: function(aOn) {
    try {
      let key = Cc["@mozilla.org/windows-registry-key;1"]
                  .createInstance(Ci.nsIWindowsRegKey);
      key.create(Ci.nsIWindowsRegKey.ROOT_KEY_CURRENT_USER, RUN_KEY,
                 Ci.nsIWindowsRegKey.ACCESS_READ | Ci.nsIWindowsRegKey.ACCESS_WRITE);
      if (aOn) {
        let exe = Services.dirsvc.get("XREExeF", Ci.nsIFile).path;
        let value = "\"" + exe + "\" -turbo";
        if (!key.hasValue(RUN_VALUE) || key.readStringValue(RUN_VALUE) != value) {
          key.writeStringValue(RUN_VALUE, value);
        }
      } else if (key.hasValue(RUN_VALUE)) {
        key.removeValue(RUN_VALUE);
      }
      key.close();
    } catch (ex) {
      Cu.reportError(ex);
    }
  },

  _open: function(aType, aURL, aArg) {
    let win = Services.wm.getMostRecentWindow(aType);
    if (win) {
      win.focus();
      return;
    }
    let arg = null;
    if (aArg) {
      arg = Cc["@mozilla.org/supports-string;1"]
              .createInstance(Ci.nsISupportsString);
      arg.data = aArg;
    }
    Services.ww.openWindow(null, aURL, "_blank", FEATURES, arg);
  },

  _openNavigator: function() {
    let home = "about:blank";
    try {
      home = Services.prefs.getComplexValue("browser.startup.homepage",
                                            Ci.nsIPrefLocalizedString).data;
    } catch (ex) {
      home = Services.prefs.getCharPref("browser.startup.homepage", "about:blank");
    }
    home = home.split("|")[0];
    Services.ww.openWindow(null, "chrome://browser/content/browser.xul",
                           "_blank", "chrome,all,dialog=no",
                           (() => {
                             let s = Cc["@mozilla.org/supports-string;1"]
                                       .createInstance(Ci.nsISupportsString);
                             s.data = home;
                             return s;
                           })());
  },

  _command: function(aId) {
    switch (aId) {
      case "default":
      case "navigator":
        this._openNavigator();
        break;
      case "mail":
        this._open("mail:3pane", "chrome://messenger/content/messenger.xul");
        break;
      case "composer":
        this._open("composer:html", "chrome://editor/content", "about:blank");
        break;
      case "addressbook":
        this._open("mail:addressbook",
                   "chrome://messenger/content/addressbook/addressbook.xul");
        break;
      case "irc":
        this._open("irc:ambassador", "chrome://ambassador/content/ambassador.xul");
        break;
      case "disable":
        Services.prefs.setBoolPref(PREF, false);
        break;
      case "exit":
        Services.startup.quit(Ci.nsIAppStartup.eAttemptQuit);
        break;
    }
  },

  observe: function(aSubject, aTopic, aData) {
    switch (aTopic) {
      case "nsPref:changed":
        this._update();
        break;
      case "darkside-quicklaunch":
        this._command(aData);
        break;
      case "quit-application-granted":
        // Darkside is quitting (Exit, here or in a window): stop holding it
        // up, or it would keep running once its windows have closed, and
        // remove the icon. The setting and the Run entry stay.
        this._release();
        break;
    }
  }
};
