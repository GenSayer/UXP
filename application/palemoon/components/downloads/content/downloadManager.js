/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/*
 * Darkside: the Download Manager window of Netscape 7 and Mozilla 1.4,
 * built on the Downloads API (Downloads.jsm). One tree row per download,
 * newest first. Rows are redrawn at most twice a second, which keeps the
 * window cheap on Windows 9x machines while files come in.
 */

var { classes: Cc, interfaces: Ci, utils: Cu } = Components;

Cu.import("resource://gre/modules/XPCOMUtils.jsm");
Cu.import("resource://gre/modules/Services.jsm");

XPCOMUtils.defineLazyModuleGetter(this, "Downloads",
                                  "resource://gre/modules/Downloads.jsm");
XPCOMUtils.defineLazyModuleGetter(this, "DownloadUtils",
                                  "resource://gre/modules/DownloadUtils.jsm");
XPCOMUtils.defineLazyModuleGetter(this, "DownloadsCommon",
                                  "resource:///modules/DownloadsCommon.jsm");
XPCOMUtils.defineLazyModuleGetter(this, "FileUtils",
                                  "resource://gre/modules/FileUtils.jsm");
XPCOMUtils.defineLazyModuleGetter(this, "OS",
                                  "resource://gre/modules/osfile.jsm");

/**
 * Text shared by the Download Manager and the progress window.
 */
var DownloadText = {
  get bundle() {
    delete this.bundle;
    return this.bundle = Services.strings.createBundle(
      "chrome://browser/locale/downloads/downloadManager.properties");
  },

  str: function(aName, aArgs) {
    if (aArgs)
      return this.bundle.formatStringFromName(aName, aArgs, aArgs.length);
    return this.bundle.GetStringFromName(aName);
  },

  fileName: function(aDownload) {
    if (aDownload.target && aDownload.target.path)
      return OS.Path.basename(aDownload.target.path);
    try {
      let url = Services.io.newURI(aDownload.source.url, null, null)
                           .QueryInterface(Ci.nsIURL);
      return decodeURIComponent(url.fileName) || aDownload.source.url;
    } catch (ex) {
      return aDownload.source.url;
    }
  },

  // "running", "paused", "finished", "canceled", "failed", "blocked"
  state: function(aDownload) {
    if (aDownload.succeeded)
      return "finished";
    if (aDownload.error)
      return aDownload.error.becauseBlocked ? "blocked" : "failed";
    if (aDownload.canceled)
      return aDownload.hasPartialData ? "paused" : "canceled";
    if (!aDownload.stopped)
      return "running";
    return "canceled";
  },

  status: function(aDownload) {
    switch (this.state(aDownload)) {
      case "running":
        return aDownload.currentBytes ? this.str("statusDownloading")
                                      : this.str("statusStarting");
      case "paused":   return this.str("statusPaused");
      case "finished": return this.str("statusFinished");
      case "blocked":  return this.str("statusBlocked");
      case "failed":   return this.str("statusFailed");
    }
    return this.str("statusCanceled");
  },

  speed: function(aDownload) {
    if (aDownload.stopped || !aDownload.speed)
      return "";
    let [num, units] = DownloadUtils.convertByteUnits(aDownload.speed);
    return this.str("speedPerSecond", [num, units]);
  },

  transferred: function(aDownload) {
    if (aDownload.succeeded) {
      let size = aDownload.target.size || aDownload.totalBytes;
      if (!size)
        return "";
      let [num, units] = DownloadUtils.convertByteUnits(size);
      return num + " " + units;
    }
    if (!aDownload.currentBytes && aDownload.stopped)
      return "";
    return DownloadUtils.getTransferTotal(aDownload.currentBytes,
                                          aDownload.hasProgress ?
                                            aDownload.totalBytes : -1);
  },

  timeLeft: function(aDownload) {
    if (this.state(aDownload) != "running")
      return "";
    if (!aDownload.hasProgress || !aDownload.speed)
      return this.str("timeUnknown");
    let seconds = (aDownload.totalBytes - aDownload.currentBytes) /
                  aDownload.speed;
    return DownloadUtils.getTimeLeft(seconds)[0];
  },

  // h:mm:ss, as in Mozilla 1.4
  clock: function(aMs) {
    let secs = Math.max(0, Math.floor(aMs / 1000));
    let h = Math.floor(secs / 3600);
    let m = Math.floor(secs / 60) % 60;
    let s = secs % 60;
    return (h ? h + ":" + (m < 10 ? "0" : "") : "") + m + ":" +
           (s < 10 ? "0" : "") + s;
  },

  elapsed: function(aDownload, aEndTime) {
    if (!aDownload.startTime)
      return "";
    let start = aDownload.startTime.getTime();
    let end = aDownload.stopped ? (aEndTime || aDownload.endTime || start)
                                : Date.now();
    return this.clock(end - start);
  },

  percent: function(aDownload) {
    if (aDownload.succeeded)
      return 100;
    return aDownload.hasProgress ? aDownload.progress : 0;
  },

  iconURL: function(aDownload) {
    let name = this.fileName(aDownload);
    let dot = name.lastIndexOf(".");
    let ext = dot > 0 ? name.substr(dot) : "";
    return "moz-icon://" + (ext || "file") + "?size=16";
  },

  open: function(aDownload, aWindow) {
    if (!aDownload.succeeded)
      return;
    let file = new FileUtils.File(aDownload.target.path);
    DownloadsCommon.openDownloadedFile(file, null, aWindow);
  },

  show: function(aDownload) {
    let file = new FileUtils.File(aDownload.target.path);
    DownloadsCommon.showDownloadedFile(file);
  },

  cancel: function(aDownload) {
    aDownload.cancel().catch(() => {});
    aDownload.removePartialData().catch(Cu.reportError);
  },

  openInNavigator: function(aURL) {
    let win = Services.wm.getMostRecentWindow("navigator:browser");
    if (win) {
      win.openUILinkIn(aURL, "tab");
      win.focus();
    } else {
      window.openDialog("chrome://browser/content/browser.xul", "_blank",
                        "chrome,all,dialog=no", aURL);
    }
  },

  // The progress window of a download, or a new one
  openProgressWindow: function(aDownload, aParent) {
    let windows = Services.wm.getEnumerator("Download:Progress");
    while (windows.hasMoreElements()) {
      let win = windows.getNext();
      if (win.gDownload == aDownload) {
        win.focus();
        return;
      }
    }
    let args = { wrappedJSObject: { download: aDownload } };
    Services.ww.openWindow(aParent || null,
      "chrome://browser/content/downloads/progressDialog.xul", "_blank",
      "chrome,titlebar,centerscreen,minimizable,dialog=no", args);
  }
};

/**
 * The tree's view: one row per download.
 */
function DownloadTreeView() {
  this._rows = [];
  this._endTimes = new WeakMap();
}

DownloadTreeView.prototype = {
  QueryInterface: XPCOMUtils.generateQI([Ci.nsITreeView]),

  // nsITreeView
  get rowCount() { return this._rows.length; },
  selection: null,
  setTree: function(aTree) { this._tree = aTree; },

  getCellText: function(aRow, aCol) {
    let d = this._rows[aRow];
    switch (aCol.id) {
      case "dmName":          return DownloadText.fileName(d);
      case "dmStatus":        return DownloadText.status(d);
      case "dmTimeRemaining": return DownloadText.timeLeft(d);
      case "dmTransferred":   return DownloadText.transferred(d);
      case "dmSpeed":         return DownloadText.speed(d);
      case "dmTimeElapsed":   return DownloadText.elapsed(d, this._endTimes.get(d));
      case "dmSource":        return d.source.url;
      case "dmProgress":      return DownloadText.percent(d) + "%";
    }
    return "";
  },

  getCellValue: function(aRow, aCol) {
    if (aCol.id == "dmProgress")
      return String(DownloadText.percent(this._rows[aRow]));
    return "";
  },

  getProgressMode: function(aRow, aCol) {
    if (aCol.id != "dmProgress")
      return Ci.nsITreeView.PROGRESS_NONE;
    let d = this._rows[aRow];
    let state = DownloadText.state(d);
    if (state == "running" && !d.hasProgress)
      return Ci.nsITreeView.PROGRESS_UNDETERMINED;
    if (state == "running" || state == "paused" || state == "finished")
      return Ci.nsITreeView.PROGRESS_NORMAL;
    return Ci.nsITreeView.PROGRESS_NONE;
  },

  getImageSrc: function(aRow, aCol) {
    if (aCol.id == "dmName")
      return DownloadText.iconURL(this._rows[aRow]);
    return "";
  },

  getRowProperties: function(aRow) {
    return DownloadText.state(this._rows[aRow]);
  },
  getCellProperties: function(aRow, aCol) {
    return aCol.id + " " + DownloadText.state(this._rows[aRow]);
  },
  getColumnProperties: function(aCol) { return ""; },
  isContainer: function() { return false; },
  isContainerOpen: function() { return false; },
  isContainerEmpty: function() { return false; },
  isSeparator: function() { return false; },
  isSorted: function() { return false; },
  canDrop: function() { return false; },
  drop: function() {},
  getParentIndex: function() { return -1; },
  hasNextSibling: function() { return false; },
  getLevel: function() { return 0; },
  toggleOpenState: function() {},
  cycleHeader: function() {},
  selectionChanged: function() {},
  cycleCell: function() {},
  isEditable: function() { return false; },
  isSelectable: function() { return true; },
  setCellValue: function() {},
  setCellText: function() {},
  performAction: function() {},
  performActionOnRow: function() {},
  performActionOnCell: function() {},

  // Downloads list view
  onDownloadAdded: function(aDownload) {
    // newest at the top
    this._rows.unshift(aDownload);
    if (this._tree)
      this._tree.rowCountChanged(0, 1);
    if (this.selection && this.selection.count == 0 && this._rows.length == 1)
      this.selection.select(0);
    DownloadManager.scheduleUpdate();
  },

  onDownloadChanged: function(aDownload) {
    if (aDownload.stopped && !this._endTimes.has(aDownload))
      this._endTimes.set(aDownload, Date.now());
    else if (!aDownload.stopped)
      this._endTimes.delete(aDownload);
    DownloadManager.scheduleUpdate();
  },

  onDownloadRemoved: function(aDownload) {
    let index = this._rows.indexOf(aDownload);
    if (index < 0)
      return;
    this._rows.splice(index, 1);
    if (this._tree)
      this._tree.rowCountChanged(index, -1);
    DownloadManager.scheduleUpdate();
  },

  downloadAt: function(aRow) {
    return this._rows[aRow];
  },

  get downloads() {
    return this._rows;
  },

  invalidate: function() {
    if (this._tree)
      this._tree.invalidate();
  }
};

var DownloadManager = {
  _list: null,
  _view: null,
  _updateTimer: null,

  init: function() {
    this._view = new DownloadTreeView();
    this._tree = document.getElementById("dmTree");
    this._tree.view = this._view;
    Downloads.getList(Downloads.PUBLIC).then(list => {
      this._list = list;
      return list.addView(this._view);
    }).then(() => {
      if (this._view.rowCount && !this._view.selection.count)
        this._view.selection.select(0);
      this.updateCommands();
    }).catch(Cu.reportError);
    this._tree.focus();
  },

  uninit: function() {
    if (this._updateTimer)
      clearTimeout(this._updateTimer);
    if (this._list)
      this._list.removeView(this._view);
  },

  // Redraw the rows, the commands and the title at most twice a second
  scheduleUpdate: function() {
    if (this._updateTimer)
      return;
    this._updateTimer = setTimeout(() => {
      this._updateTimer = null;
      this._view.invalidate();
      this.updateCommands();
      this.updateTitle();
    }, 500);
  },

  updateTitle: function() {
    let active = this._view.downloads.filter(d => !d.stopped);
    if (!active.length) {
      document.title = document.documentElement.getAttribute("statictitle");
      // "Close it when all downloads are finished"
      if (this._hadActive &&
          Services.prefs.getBoolPref("browser.download.manager.closeWhenDone", false) &&
          this._view.downloads.some(d => d.succeeded)) {
        window.close();
      }
      this._hadActive = false;
      return;
    }
    this._hadActive = true;
    let current = 0, total = 0;
    for (let d of active) {
      if (d.hasProgress) {
        current += d.currentBytes;
        total += d.totalBytes;
      }
    }
    let percent = total ? Math.floor(current / total * 100) : 0;
    document.title = DownloadText.str("managerTitleActive",
                                      [percent, active.length]);
  },

  get selectedDownloads() {
    let result = [];
    let selection = this._view.selection;
    if (!selection)
      return result;
    let start = {}, end = {};
    for (let i = 0; i < selection.getRangeCount(); i++) {
      selection.getRangeAt(i, start, end);
      for (let row = start.value; row <= end.value; row++) {
        let d = this._view.downloadAt(row);
        if (d)
          result.push(d);
      }
    }
    return result;
  },

  isEnabled: function(aCommand) {
    let sel = this.selectedDownloads;
    let one = sel.length == 1 ? sel[0] : null;
    switch (aCommand) {
      case "cmd_dm_pause":
        return sel.some(d => !d.stopped && d.hasPartialData);
      case "cmd_dm_resume":
        return sel.some(d => d.stopped && d.canceled && d.hasPartialData);
      case "cmd_dm_cancel":
        return sel.some(d => !d.stopped || (d.canceled && d.hasPartialData));
      case "cmd_dm_retry":
        return sel.some(d => (d.canceled && !d.hasPartialData) ||
                             (d.error && !d.error.becauseBlocked));
      case "cmd_dm_remove":
        return sel.length > 0 && sel.every(d => d.stopped);
      case "cmd_dm_open":
      case "cmd_dm_show":
        return !!one && one.succeeded;
      case "cmd_dm_copyLocation":
      case "cmd_dm_properties":
        return !!one;
      case "cmd_dm_goToPage":
        return !!one && !!(one.source.referrer || one.source.url);
      case "cmd_dm_cleanUp":
        return this._view.downloads.some(d => d.stopped &&
                                              !(d.canceled && d.hasPartialData));
    }
    return false;
  },

  updateCommands: function() {
    for (let id of ["cmd_dm_pause", "cmd_dm_resume", "cmd_dm_cancel",
                    "cmd_dm_retry", "cmd_dm_remove", "cmd_dm_open",
                    "cmd_dm_show", "cmd_dm_copyLocation", "cmd_dm_goToPage",
                    "cmd_dm_properties", "cmd_dm_cleanUp"]) {
      goSetCommandEnabled(id, this.isEnabled(id));
    }
    // Pause and Resume share a place in the context menu, as Retry does
    let pauseItem = document.getElementById("dmContextPause");
    let resumeItem = document.getElementById("dmContextResume");
    let retryItem = document.getElementById("dmContextRetry");
    let canResume = this.isEnabled("cmd_dm_resume");
    let canRetry = this.isEnabled("cmd_dm_retry");
    resumeItem.hidden = !canResume;
    retryItem.hidden = !canRetry;
    pauseItem.hidden = canResume || canRetry;
  },

  doCommand: function(aCommand) {
    if (!this.isEnabled(aCommand))
      return;
    let sel = this.selectedDownloads;
    switch (aCommand) {
      case "cmd_dm_pause":
        for (let d of sel)
          if (!d.stopped && d.hasPartialData)
            d.cancel().catch(() => {});
        break;
      case "cmd_dm_resume":
        for (let d of sel)
          if (d.stopped && d.canceled && d.hasPartialData)
            d.start().catch(() => {});
        break;
      case "cmd_dm_cancel":
        for (let d of sel)
          DownloadText.cancel(d);
        break;
      case "cmd_dm_retry":
        for (let d of sel)
          if ((d.canceled && !d.hasPartialData) || d.error)
            d.start().catch(() => {});
        break;
      case "cmd_dm_remove":
        for (let d of sel)
          DownloadsCommon.removeAndFinalizeDownload(d);
        break;
      case "cmd_dm_open":
        DownloadText.open(sel[0], window);
        break;
      case "cmd_dm_show":
        DownloadText.show(sel[0]);
        break;
      case "cmd_dm_copyLocation":
        Cc["@mozilla.org/widget/clipboardhelper;1"]
          .getService(Ci.nsIClipboardHelper)
          .copyString(sel[0].source.url);
        break;
      case "cmd_dm_goToPage":
        DownloadText.openInNavigator(sel[0].source.referrer ||
                                     sel[0].source.url);
        break;
      case "cmd_dm_properties":
        DownloadText.openProgressWindow(sel[0], window);
        break;
      case "cmd_dm_cleanUp":
        for (let d of this._view.downloads.slice())
          if (d.stopped && !(d.canceled && d.hasPartialData))
            DownloadsCommon.removeAndFinalizeDownload(d);
        break;
    }
    this.scheduleUpdate();
  },

  onDoubleClick: function(aEvent) {
    if (aEvent.button != 0)
      return;
    let row = this._tree.treeBoxObject.getRowAt(aEvent.clientX, aEvent.clientY);
    let d = this._view.downloadAt(row);
    if (!d)
      return;
    if (d.succeeded)
      DownloadText.open(d, window);
    else
      DownloadText.openProgressWindow(d, window);
  }
};
