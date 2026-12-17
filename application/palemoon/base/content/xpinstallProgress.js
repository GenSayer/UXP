/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Darkside: see xpinstallProgress.xul. window.arguments[0] is
 * { installs: [AddonInstall] }. The window closes by itself when the
 * downloads are over; the Software Installation dialog follows. */

var { classes: Cc, interfaces: Ci, utils: Cu } = Components;
Cu.import("resource://gre/modules/Services.jsm");
Cu.import("resource://gre/modules/AddonManager.jsm");
Cu.import("resource://gre/modules/DownloadUtils.jsm");

var XPInstallProgress = {
  _rows: new Map(),

  init: function() {
    let args = window.arguments[0].wrappedJSObject || window.arguments[0];
    this.installs = args.installs.filter(i => this._downloading(i));
    this.bundle = Services.strings.createBundle(
      "chrome://browser/locale/notificationDialog.properties");
    document.title = this.bundle.GetStringFromName("title.softwareInstall");

    let box = document.getElementById("installs");
    for (let install of this.installs) {
      let row = document.createElement("vbox");
      let label = document.createElement("label");
      label.setAttribute("crop", "end");
      label.setAttribute("value",
        this.bundle.formatStringFromName("downloading", [this._name(install)], 1));
      let meter = document.createElement("progressmeter");
      meter.setAttribute("mode", "undetermined");
      let status = document.createElement("label");
      status.setAttribute("value", " ");
      row.appendChild(label);
      row.appendChild(meter);
      row.appendChild(status);
      box.appendChild(row);
      this._rows.set(install, { meter: meter, status: status });
      install.addListener(this);
      this._show(install);
    }
    window.sizeToContent();
    this._checkDone();
  },

  uninit: function() {
    for (let install of this.installs || [])
      install.removeListener(this);
  },

  // The name isn't known until the download is over: use the file's name
  _name: function(aInstall) {
    if (aInstall.name)
      return aInstall.name;
    try {
      let url = aInstall.sourceURI.QueryInterface(Ci.nsIURL);
      if (/\.xpi$/i.test(url.fileName))
        return decodeURIComponent(url.fileName);
      return url.host;
    } catch (e) {
      return aInstall.sourceURI.spec;
    }
  },

  _downloading: function(aInstall) {
    return aInstall.state == AddonManager.STATE_AVAILABLE ||
           aInstall.state == AddonManager.STATE_DOWNLOADING;
  },

  _show: function(aInstall) {
    let row = this._rows.get(aInstall);
    if (!row)
      return;
    if (aInstall.maxProgress > 0) {
      row.meter.setAttribute("mode", "determined");
      row.meter.setAttribute("value",
        Math.round(100 * aInstall.progress / aInstall.maxProgress));
      row.status.setAttribute("value",
        DownloadUtils.getTransferTotal(aInstall.progress, aInstall.maxProgress));
    } else if (aInstall.progress > 0) {
      row.status.setAttribute("value",
        DownloadUtils.getTransferTotal(aInstall.progress, -1));
    }
  },

  _checkDone: function() {
    if (!this.installs.some(i => this._downloading(i)))
      window.close();
  },

  onDownloadProgress: function(aInstall) {
    this._show(aInstall);
  },
  onDownloadEnded: function(aInstall) {
    this._checkDone();
  },
  onDownloadCancelled: function(aInstall) {
    this._checkDone();
  },
  onDownloadFailed: function(aInstall) {
    this._checkDone();
  },
  onInstallCancelled: function(aInstall) {
    this._checkDone();
  },

  cancel: function() {
    for (let install of this.installs) {
      if (this._downloading(install)) {
        try {
          install.cancel();
        } catch (e) {
          Cu.reportError(e);
        }
      }
    }
    return true;
  }
};
