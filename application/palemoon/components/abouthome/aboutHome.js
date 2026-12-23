/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

#include ../shared/searchenginelogos.js

// This global tracks if the page has been set up before, to prevent double inits
var gInitialized = false;
var gObserver = new MutationObserver(function (mutations) {
  for (let mutation of mutations) {
    let name = mutation.attributeName;
    if (name == "searchEngineURL") {
      setupSearchEngine();
      if (!gInitialized) {
        gInitialized = true;
      }
    } else if (name && name.startsWith("portal-")) {
      Portal.update(name.substr(7));
    }
  }
});

window.addEventListener("pageshow", function () {
  // Delay search engine setup, cause browser.js::BrowserOnAboutPageLoad runs
  // later and may use asynchronous getters.
  window.gObserver.observe(document.documentElement, { attributes: true });
  Portal.init();
  fitToWidth();
  window.addEventListener("resize", fitToWidth);
});

window.addEventListener("pagehide", function() {
  window.gObserver.disconnect();
  window.removeEventListener("resize", fitToWidth);
});

function onSearchSubmit(aEvent)
{
  let searchTerms = document.getElementById("searchText").value;
  let searchURL = document.documentElement.getAttribute("searchEngineURL");

  if (searchURL && searchTerms.length > 0) {
    // Send an event that a search was performed. This was originally
    // added so Firefox Health Report could record that a search from
    // about:home had occurred.
    let engineName = document.documentElement.getAttribute("searchEngineName");
    let event = new CustomEvent("AboutHomeSearchEvent", {detail: engineName});
    document.dispatchEvent(event);

    const SEARCH_TOKEN = "_searchTerms_";
    let searchPostData = document.documentElement.getAttribute("searchEnginePostData");
    if (searchPostData) {
      // Check if a post form already exists. If so, remove it.
      const POST_FORM_NAME = "searchFormPost";
      let form = document.forms[POST_FORM_NAME];
      if (form) {
        form.parentNode.removeChild(form);
      }

      // Create a new post form.
      form = document.body.appendChild(document.createElement("form"));
      form.setAttribute("name", POST_FORM_NAME);
      // Set the URL to submit the form to.
      form.setAttribute("action", searchURL.replace(SEARCH_TOKEN, searchTerms));
      form.setAttribute("method", "post");

      // Create new <input type=hidden> elements for search param.
      searchPostData = searchPostData.split("&");
      for (let postVar of searchPostData) {
        let [name, value] = postVar.split("=");
        if (value == SEARCH_TOKEN) {
          value = searchTerms;
        }
        let input = document.createElement("input");
        input.setAttribute("type", "hidden");
        input.setAttribute("name", name);
        input.setAttribute("value", value);
        form.appendChild(input);
      }
      // Submit the form.
      form.submit();
   } else {
      searchURL = searchURL.replace(SEARCH_TOKEN, encodeURIComponent(searchTerms));
      window.location.href = searchURL;
    }
  }

  aEvent.preventDefault();
}


function setupSearchEngine()
{
  // The "autofocus" attribute doesn't focus the form element
  // immediately when the element is first drawn, so the
  // attribute is also used for styling when the page first loads.
  let searchText = document.getElementById("searchText");
  searchText.addEventListener("blur", function searchText_onBlur() {
    searchText.removeEventListener("blur", searchText_onBlur);
    searchText.removeAttribute("autofocus");
  });
 
  let searchEngineName = document.documentElement.getAttribute("searchEngineName");
  let searchEngineInfo = SEARCH_ENGINES[searchEngineName];
  let logoElt = document.getElementById("searchEngineLogo");

  // Add search engine logo.
  if (searchEngineInfo && searchEngineInfo.image) {
    logoElt.parentNode.hidden = false;
    logoElt.src = searchEngineInfo.image;
    logoElt.alt = searchEngineName;
    searchText.placeholder = "";
  } else {
    logoElt.parentNode.hidden = false;
    logoElt.src = SEARCH_ENGINES['generic'].image;
    searchText.placeholder = searchEngineName;
  }

}

function fitToWidth() {
  if (window.scrollMaxX) {
    document.body.setAttribute("narrow", "true");
  } else if (document.body.hasAttribute("narrow")) {
    document.body.removeAttribute("narrow");
    fitToWidth();
  }
}


/*
 * Portal boxes. browser.js (DarksidePortal.jsm) fetches the data and puts it
 * on the root element as JSON in "portal-config", "portal-weather",
 * "portal-stocks", "portal-news" and "portal-darkside". Everything from the
 * network is inserted with textContent; links must be http or https.
 * Buttons with ids starting "portal" are handled by browser.js.
 */
var Portal = {
  _inited: false,

  init: function () {
    if (!this._inited) {
      this._inited = true;
      for (let a of document.querySelectorAll(".editLink, .cancelLink")) {
        a.addEventListener("click", this._toggleEdit.bind(this));
      }
      document.getElementById("portalFeed").addEventListener("change", function () {
        Portal._customVisible();
      });
    }
    for (let name of ["config", "weather", "stocks", "news", "darkside"]) {
      this.update(name);
    }
  },

  _str: function (key) {
    return document.getElementById("strings").getAttribute("data-" + key);
  },

  _data: function (name) {
    let raw = document.documentElement.getAttribute("portal-" + name);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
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

  _clear: function (body) {
    while (body.firstChild) {
      body.removeChild(body.firstChild);
    }
  },

  _status: function (body, text) {
    this._clear(body);
    body.appendChild(this._el("div", "status", text));
  },

  _toggleEdit: function (aEvent) {
    aEvent.preventDefault();
    let box = document.getElementById("box-" + aEvent.target.getAttribute("data-box"));
    let edit = box.querySelector(".boxEdit");
    edit.hidden = !edit.hidden;
    if (!edit.hidden) {
      let input = edit.querySelector("input, select");
      if (input) {
        input.focus();
      }
    }
  },

  _customVisible: function () {
    let custom = document.getElementById("portalFeed").value == "custom";
    let input = document.getElementById("portalCustomURL");
    input.hidden = !custom;
    input.previousElementSibling.hidden = !custom;
  },

  update: function (name) {
    let d = this._data(name);
    if (!d) {
      return;
    }
    if (name == "config") {
      this._config(d);
      return;
    }
    let body = document.getElementById(name);
    if (!body) {
      return;
    }
    // A save just happened: close the form
    let edit = document.getElementById("box-" + name).querySelector(".boxEdit");
    if (edit && d.loading) {
      edit.hidden = true;
    }
    if (d.loading) {
      this._status(body, this._str("loading"));
      return;
    }
    if (d.error) {
      this._status(body, this._str("failed"));
      body.firstChild.title = d.error;
      return;
    }
    this._clear(body);
    this["_" + name](body, d);
    if (d.stale) {
      body.appendChild(this._el("div", "note", this._str("stale")));
    }
  },

  _config: function (c) {
    let portal = document.getElementById("portal");
    portal.hidden = !c.enabled;
    let hidden = (c.hidden || "").split(",");
    let any = false;
    for (let name of ["weather", "stocks", "news", "darkside"]) {
      let off = hidden.indexOf(name) != -1;
      document.getElementById("box-" + name).hidden = off;
      any = any || off;
    }
    document.getElementById("portalShowAll").hidden = !any || !c.enabled;
    document.getElementById("portalRefresh").hidden = !c.enabled;

    document.getElementById("portalLocation").value = c.location || "";
    document.getElementById("portalUnits").value = c.units;
    document.getElementById("portalSymbols").value = c.symbols || "";
    let sel = document.getElementById("portalFeed");
    if (!sel.options.length) {
      for (let f of c.feeds) {
        let o = this._el("option", null, f.name);
        o.value = f.id;
        sel.appendChild(o);
      }
      let o = this._el("option", null, this._str("custom"));
      o.value = "custom";
      sel.appendChild(o);
    }
    sel.value = c.feed;
    document.getElementById("portalCustomURL").value = c.customURL || "";
    this._customVisible();
  },

  _weather: function (body, w) {
    let deg = "\u00B0" + w.units;
    let now = this._el("div", "wxNow");
    now.appendChild(this._el("span", "wxTemp", w.temp + deg));
    let side = this._el("span", "wxSide");
    side.appendChild(this._el("div", "wxDesc", w.desc));
    side.appendChild(this._el("div", "wxPlace", w.place));
    now.appendChild(side);
    body.appendChild(now);

    body.appendChild(this._el("div", "wxDetail",
      this._str("feels") + " " + w.feels + deg + " \u00B7 " +
      this._str("humidity") + " " + w.humidity + "% \u00B7 " +
      this._str("wind") + " " + w.wind));

    let table = this._el("table", "wxDays");
    let row = this._el("tr");
    for (let day of w.days || []) {
      let td = this._el("td");
      let date = new Date(day.date + "T12:00:00");
      let label = isNaN(date) ? day.date :
                  date.toLocaleDateString(undefined, { weekday: "short" });
      td.appendChild(this._el("div", "wxDay", label));
      td.appendChild(this._el("div", "wxHiLo", day.hi + "\u00B0 / " + day.lo + "\u00B0"));
      td.appendChild(this._el("div", "wxDayDesc", day.desc));
      row.appendChild(td);
    }
    table.appendChild(row);
    body.appendChild(table);
    body.appendChild(this._el("div", "source", this._str("wsource") + " " + w.source));
  },

  _stocks: function (body, s) {
    let table = this._el("table", "quotes");
    for (let q of s.quotes) {
      let tr = this._el("tr");
      let name = this._el("td", "qName");
      name.appendChild(this._link("https://finance.yahoo.com/quote/" +
                                  encodeURIComponent(q.symbol), q.name));
      tr.appendChild(name);
      if (q.missing) {
        let td = this._el("td", "qMissing", this._str("notfound"));
        td.colSpan = 2;
        tr.appendChild(td);
      } else {
        let fmt = n => n.toLocaleString(undefined, { minimumFractionDigits: 2,
                                                     maximumFractionDigits: 2 });
        tr.appendChild(this._el("td", "qPrice", fmt(q.price)));
        let up = q.change >= 0;
        tr.appendChild(this._el("td", up ? "qUp" : "qDown",
          (up ? "+" : "\u2212") + fmt(Math.abs(q.change)) +
          " (" + (up ? "+" : "\u2212") + Math.abs(q.pct).toFixed(2) + "%)"));
      }
      table.appendChild(tr);
    }
    body.appendChild(table);
    body.appendChild(this._el("div", "source", this._str("ssource")));
  },

  _headlines: function (body, n) {
    let ul = this._el("ul", "headlines");
    for (let item of n.items) {
      let li = this._el("li");
      li.appendChild(this._link(item.link, item.title));
      ul.appendChild(li);
    }
    body.appendChild(ul);
  },

  _news: function (body, n) {
    document.getElementById("newsName").textContent = n.name || this._str("newstitle");
    this._headlines(body, n);
  },

  _darkside: function (body, n) {
    this._headlines(body, n);
  },
};
