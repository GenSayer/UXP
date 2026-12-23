/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

// My Sidebar's News, Weather and Stocks tabs. The data and settings are the
// Start Page's (DarksidePortal.jsm); everything from the network is shown
// with textContent, and links open in the browser window.

var { classes: Cc, interfaces: Ci, utils: Cu } = Components;
Cu.import("resource://gre/modules/Services.jsm");
Cu.import("resource:///modules/DarksidePortal.jsm");

var Panel = {
  box: "news",
  _prefObserver: null,

  init: function () {
    let m = /[?&]box=(\w+)/.exec(location.search);
    if (m && ["news", "weather", "stocks"].indexOf(m[1]) != -1) {
      this.box = m[1];
    }
    document.body.className = "box-" + this.box;
    document.getElementById("editLink").addEventListener("click", e => {
      e.preventDefault();
      this.toggleEdit();
    });
    document.getElementById("cancelLink").addEventListener("click", e => {
      e.preventDefault();
      this.toggleEdit(false);
    });
    document.getElementById("refreshLink").addEventListener("click", e => {
      e.preventDefault();
      this.load(true);
    });
    document.getElementById("saveButton").addEventListener("click", e => {
      e.preventDefault();
      this.save();
    });
    document.getElementById("feed").addEventListener("change", () => this._customVisible());
    document.addEventListener("click", e => this._onLinkClick(e), true);

    // Settings changed here, on the Start Page or in another window
    this._prefObserver = {
      observe: () => {
        clearTimeout(this._prefTimer);
        this._prefTimer = setTimeout(() => this.load(false), 200);
      }
    };
    Services.prefs.addObserver("darkside.portal.", this._prefObserver, false);
    window.addEventListener("unload", () => {
      Services.prefs.removeObserver("darkside.portal.", this._prefObserver);
    });
    this.load(false);
  },

  _str: function (key) {
    return document.getElementById("strings").getAttribute("data-" + key);
  },

  _el: function (tag, cls, text) {
    let e = document.createElement(tag);
    if (cls) {
      e.className = cls;
    }
    if (text != null) {
      e.textContent = text;
    }
    return e;
  },

  _link: function (url, text) {
    let a = this._el("a", null, text);
    if (/^https?:\/\//i.test(url)) {
      a.href = url;
    }
    return a;
  },

  // Open links in the browser window, not in the sidebar
  _onLinkClick: function (e) {
    let a = e.target;
    while (a && a.localName != "a") {
      a = a.parentNode;
    }
    if (!a || !a.href || !/^https?:/i.test(a.href) || e.button == 2) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    let win = window.top;
    if (win && typeof win.openUILink == "function") {
      win.openUILink(a.href, e);
    }
  },

  _status: function (text, title) {
    let c = document.getElementById("content");
    while (c.firstChild) {
      c.removeChild(c.firstChild);
    }
    let s = this._el("div", "status", text);
    if (title) {
      s.title = title;
    }
    c.appendChild(s);
  },

  load: function (fresh) {
    this._status(this._str("loading"));
    let box = this.box;
    DarksidePortal.get(box, fresh).then(data => {
      if (data.error) {
        this._status(this._str("failed"), data.error);
        return;
      }
      let c = document.getElementById("content");
      while (c.firstChild) {
        c.removeChild(c.firstChild);
      }
      this["_" + box](c, data);
      if (data.stale) {
        c.appendChild(this._el("div", "note", this._str("stale")));
      }
      if (data.updated) {
        let t = new Date(data.updated).toLocaleTimeString(undefined,
                  { hour: "numeric", minute: "2-digit" });
        c.appendChild(this._el("div", "note", this._str("updated") + " " + t));
      }
    });
  },

  toggleEdit: function (show) {
    let form = document.getElementById("edit");
    if (show === undefined) {
      show = form.hidden;
    }
    form.hidden = !show;
    if (!show) {
      return;
    }
    let cfg = DarksidePortal.config();
    document.getElementById("location").value = cfg.location || "";
    document.getElementById("units").value = cfg.units;
    document.getElementById("symbols").value = cfg.symbols || "";
    let sel = document.getElementById("feed");
    if (!sel.options.length) {
      for (let f of cfg.feeds) {
        let o = this._el("option", null, f.name);
        o.value = f.id;
        sel.appendChild(o);
      }
      let o = this._el("option", null, this._str("custom"));
      o.value = "custom";
      sel.appendChild(o);
    }
    sel.value = cfg.feed;
    document.getElementById("customURL").value = cfg.customURL || "";
    this._customVisible();
    let first = form.querySelector(".edit-" + this.box + " input, .edit-" + this.box + " select");
    if (first) {
      first.focus();
    }
  },

  _customVisible: function () {
    let custom = document.getElementById("feed").value == "custom";
    document.getElementById("customURL").hidden = !custom;
    document.getElementById("customLabel").hidden = !custom;
  },

  save: function () {
    let v = id => document.getElementById(id).value;
    let values = this.box == "weather" ? { location: v("location"), units: v("units") } :
                 this.box == "stocks" ? { symbols: v("symbols") } :
                 { feed: v("feed"), customURL: v("customURL") };
    if (DarksidePortal.save(this.box, values)) {
      this.toggleEdit(false);
      // the pref observer reloads the panel
    }
  },

  _weather: function (c, w) {
    let deg = "\u00B0" + w.units;
    c.appendChild(this._el("div", "wxPlace", w.place || this._str("auto")));
    let now = this._el("div", "wxNow");
    now.appendChild(this._el("span", "wxTemp", w.temp + deg));
    now.appendChild(this._el("span", "wxDesc", w.desc));
    c.appendChild(now);
    c.appendChild(this._el("div", "wxDetail", this._str("feels") + " " + w.feels + deg));
    c.appendChild(this._el("div", "wxDetail", this._str("humidity") + " " + w.humidity + "%"));
    c.appendChild(this._el("div", "wxDetail", this._str("wind") + " " + w.wind));
    let list = this._el("table", "wxDays");
    for (let day of w.days || []) {
      let tr = this._el("tr");
      let date = new Date(day.date + "T12:00:00");
      let label = isNaN(date) ? day.date :
                  date.toLocaleDateString(undefined, { weekday: "short" });
      tr.appendChild(this._el("td", "wxDay", label));
      tr.appendChild(this._el("td", "wxHiLo", day.hi + "\u00B0/" + day.lo + "\u00B0"));
      let dtr = this._el("tr");
      let desc = this._el("td", "wxDayDesc", day.desc);
      desc.colSpan = 2;
      dtr.appendChild(desc);
      list.appendChild(tr);
      list.appendChild(dtr);
    }
    c.appendChild(list);
    c.appendChild(this._el("div", "source", this._str("wsource") + " " + w.source));
  },

  _stocks: function (c, s) {
    let table = this._el("table", "quotes");
    let fmt = n => n.toLocaleString(undefined, { minimumFractionDigits: 2,
                                                 maximumFractionDigits: 2 });
    for (let q of s.quotes) {
      let tr = this._el("tr");
      let name = this._el("td", "qName");
      name.appendChild(this._link("https://finance.yahoo.com/quote/" +
                                  encodeURIComponent(q.symbol), q.name));
      tr.appendChild(name);
      table.appendChild(tr);
      let tr2 = this._el("tr");
      if (q.missing) {
        let td = this._el("td", "qMissing", this._str("notfound"));
        tr2.appendChild(td);
      } else {
        let up = q.change >= 0;
        let td = this._el("td", "qLine");
        td.appendChild(this._el("span", "qPrice", fmt(q.price) + " "));
        td.appendChild(this._el("span", up ? "qUp" : "qDown",
          (up ? "+" : "\u2212") + Math.abs(q.pct).toFixed(2) + "%"));
        tr2.appendChild(td);
      }
      table.appendChild(tr2);
    }
    c.appendChild(table);
    c.appendChild(this._el("div", "source", this._str("ssource")));
  },

  _news: function (c, n) {
    c.appendChild(this._el("div", "feedName", n.name));
    let ul = this._el("ul", "headlines");
    for (let item of n.items) {
      let li = this._el("li");
      li.appendChild(this._link(item.link, item.title));
      ul.appendChild(li);
    }
    c.appendChild(ul);
  },
};

window.addEventListener("load", () => Panel.init(), false);
