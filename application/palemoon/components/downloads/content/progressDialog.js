/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/*
 * Darkside: the download progress window of Netscape 7 and Mozilla 1.4.
 * Uses DownloadText from downloadManager.js.
 */

const PREF_KEEP_OPEN = "browser.download.progressDnldDialog.keepAlive";

var gDownload = null;

var ProgressWindow = {
  _list: null,
  _timer: null,
  _endTime: 0,

  init: function() {
    let args = window.arguments && window.arguments[0];
    if (args && args.wrappedJSObject)
      args = args.wrappedJSObject;
    gDownload = args && args.download;
    if (!gDownload) {
      window.close();
      return;
    }

    document.getElementById("dlpSaving").value =
      gDownload.target.path || DownloadText.fileName(gDownload);
    document.getElementById("dlpSaving").setAttribute("tooltiptext",
      gDownload.target.path || "");
    document.getElementById("dlpFrom").value = gDownload.source.url;
    document.getElementById("dlpFrom").setAttribute("tooltiptext",
      gDownload.source.url);
    document.getElementById("dlpKeepOpen").checked =
      Services.prefs.getBoolPref(PREF_KEEP_OPEN, false);

    // A finished download opened from the Download Manager stays open
    this._wasDone = gDownload.stopped;

    Downloads.getList(Downloads.PUBLIC).then(list => {
      this._list = list;
      return list.addView(this);
    }).catch(Cu.reportError);

    this.update();
    // the elapsed time keeps counting between progress events
    this._timer = setInterval(() => this.update(), 1000);
    window.sizeToContent();
  },

  uninit: function() {
    if (this._timer)
      clearInterval(this._timer);
    if (this._list)
      this._list.removeView(this);
  },

  // Downloads list view
  onDownloadAdded: function() {},
  onDownloadChanged: function(aDownload) {
    if (aDownload != gDownload)
      return;
    if (aDownload.stopped && !this._endTime)
      this._endTime = Date.now();
    else if (!aDownload.stopped)
      this._endTime = 0;
    this.update();
    if (aDownload.succeeded && !this._wasDone &&
        !document.getElementById("dlpKeepOpen").checked) {
      window.close();
    }
  },
  onDownloadRemoved: function(aDownload) {
    if (aDownload == gDownload)
      window.close();
  },

  update: function() {
    let d = gDownload;
    let state = DownloadText.state(d);
    let name = DownloadText.fileName(d);
    let percent = Math.floor(DownloadText.percent(d));

    let status;
    if (state == "running" && d.speed) {
      status = DownloadText.str("transferredAtSpeed",
                                [DownloadText.transferred(d),
                                 DownloadText.speed(d)]);
    } else if (state == "running" || state == "finished") {
      status = DownloadText.transferred(d) || DownloadText.status(d);
    } else {
      status = DownloadText.status(d);
      let size = DownloadText.transferred(d);
      if (size)
        status += " (" + size + ")";
    }
    document.getElementById("dlpStatus").value = status;
    document.getElementById("dlpTimeLeft").value =
      state == "finished" ? DownloadText.str("timeDone") : DownloadText.timeLeft(d);
    document.getElementById("dlpElapsed").value =
      DownloadText.elapsed(d, this._endTime);

    let meter = document.getElementById("dlpProgressMeter");
    if (state == "running" && !d.hasProgress) {
      meter.mode = "undetermined";
    } else {
      meter.mode = "determined";
      meter.value = percent;
    }
    document.getElementById("dlpPercent").value =
      (state == "running" && !d.hasProgress) ? "" : percent + "%";

    let title;
    switch (state) {
      case "finished": title = DownloadText.str("titleDone", [name]); break;
      case "paused":   title = DownloadText.str("titlePaused", [name]); break;
      case "canceled": title = DownloadText.str("titleCanceled", [name]); break;
      case "failed":
      case "blocked":  title = DownloadText.str("titleFailed", [name]); break;
      default:         title = DownloadText.str("titleProgress", [percent, name]);
    }
    document.title = title;

    // Buttons: Pause/Resume and Cancel while it runs; Open, Show File and
    // Close when it is done; Close when it was canceled or failed
    let pause = document.getElementById("dlpPauseResume");
    let running = state == "running" || state == "paused";
    pause.hidden = !running;
    pause.disabled = state == "running" && !d.hasPartialData;
    let which = state == "paused" ? "resume" : "pause";
    pause.label = pause.getAttribute(which + "label");
    pause.accessKey = pause.getAttribute(which + "accesskey");
    document.getElementById("dlpCancel").hidden = !running;
    document.getElementById("dlpOpen").hidden = state != "finished";
    document.getElementById("dlpShow").hidden = state != "finished";
    document.getElementById("dlpClose").hidden = running;
  },

  keepOpenChanged: function(aChecked) {
    Services.prefs.setBoolPref(PREF_KEEP_OPEN, aChecked);
  },

  pauseResume: function() {
    if (gDownload.stopped)
      gDownload.start().catch(() => {});
    else if (gDownload.hasPartialData)
      gDownload.cancel().catch(() => {});
  },

  cancel: function() {
    DownloadText.cancel(gDownload);
    window.close();
  },

  openFile: function() {
    DownloadText.open(gDownload, window);
    window.close();
  },

  showFile: function() {
    DownloadText.show(gDownload);
  },

  showManager: function() {
    let opener = Services.wm.getMostRecentWindow("navigator:browser");
    if (opener) {
      DownloadsCommon.openDownloadManager(opener);
    } else {
      Services.ww.openWindow(null,
        "chrome://browser/content/downloads/downloadManager.xul",
        "Download:Manager", "chrome,dialog=no,resizable,centerscreen", null);
    }
  }
};
