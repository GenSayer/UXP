/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/*
 * Data for the portal boxes on the Darkside Start Page (about:home):
 * weather, stock quotes, news headlines and Darkside news.
 *
 * about:home is an unprivileged page, so the fetching happens here, in
 * chrome, where cross-site requests are allowed. Results go to the page as
 * JSON in attributes on its root element ("portal-weather" and so on), and
 * aboutHome.js draws them with textContent only. Results are cached for a
 * while so opening the Start Page again doesn't fetch everything again.
 */

this.EXPORTED_SYMBOLS = ["DarksidePortal"];

const { classes: Cc, interfaces: Ci, utils: Cu } = Components;

Cu.import("resource://gre/modules/Services.jsm");
Cu.importGlobalProperties(["XMLHttpRequest"]);

const PREF = "darkside.portal.";
const TIMEOUT_MS = 25000;
const NEWS_COUNT = 8;
const DARKSIDE_NEWS_COUNT = 3;

const TTL = {
  weather: 30 * 60 * 1000,
  stocks: 5 * 60 * 1000,
  news: 20 * 60 * 1000,
  darkside: 6 * 60 * 60 * 1000,
};

// Ready-made news feeds offered on the page; "custom" uses news.customURL.
const FEEDS = {
  npr: { name: "NPR News", url: "https://feeds.npr.org/1001/rss.xml" },
  bbc: { name: "BBC News", url: "https://feeds.bbci.co.uk/news/rss.xml" },
  google: { name: "Google News", url: "https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en" },
  hn: { name: "Hacker News", url: "https://news.ycombinator.com/rss" },
};

const INDEX_NAMES = {
  "^DJI": "Dow Jones",
  "^GSPC": "S&P 500",
  "^IXIC": "Nasdaq",
  "^RUT": "Russell 2000",
  "^FTSE": "FTSE 100",
  "^N225": "Nikkei 225",
};

// Open-Meteo weather codes, used when wttr.in can't be reached.
const WMO = {
  0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast",
  45: "Fog", 48: "Freezing fog", 51: "Light drizzle", 53: "Drizzle",
  55: "Heavy drizzle", 56: "Freezing drizzle", 57: "Freezing drizzle",
  61: "Light rain", 63: "Rain", 65: "Heavy rain", 66: "Freezing rain",
  67: "Freezing rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow",
  77: "Snow grains", 80: "Rain showers", 81: "Rain showers",
  82: "Heavy showers", 85: "Snow showers", 86: "Snow showers",
  95: "Thunderstorm", 96: "Thunderstorm, hail", 99: "Thunderstorm, hail",
};

function getPref(name, def) {
  try {
    switch (typeof def) {
      case "boolean": return Services.prefs.getBoolPref(PREF + name);
      case "number": return Services.prefs.getIntPref(PREF + name);
      default:
        return Services.prefs.getComplexValue(PREF + name,
                                              Ci.nsISupportsString).data;
    }
  } catch (e) {
    return def;
  }
}

function setStringPref(name, value) {
  let s = Cc["@mozilla.org/supports-string;1"].createInstance(Ci.nsISupportsString);
  s.data = value;
  Services.prefs.setComplexValue(PREF + name, Ci.nsISupportsString, s);
}

function safeURL(url) {
  return (typeof url == "string" && /^https?:\/\//i.test(url)) ? url : "";
}

// Yahoo Finance turns away browser user agents that lack its cookies
// (HTTP 429), so the portal identifies itself plainly. No cookies are sent.
const PLAIN_UA = "Mozilla/5.0 (compatible; Darkside/35.0)";

// Darkside's site-specific user agent overrides would replace a header set
// on the request, so ask the override service itself for this one.
var gPlainURLs = new Set();
try {
  Cu.import("resource://gre/modules/UserAgentOverrides.jsm").UserAgentOverrides
    .addComplexOverride(function (aChannel) {
      return gPlainURLs.has(aChannel.URI.spec) ? PLAIN_UA : null;
    });
} catch (e) {
  Cu.reportError(e);
}

function fetchURL(url, wantXML, plain) {
  return new Promise(function (resolve, reject) {
    let xhr = new XMLHttpRequest();
    xhr.open("GET", url, true);
    xhr.timeout = TIMEOUT_MS;
    if (plain) {
      gPlainURLs.add(url);
      xhr.addEventListener("loadend", function () { gPlainURLs.delete(url); });
      try {
        xhr.channel.loadFlags |= Ci.nsIRequest.LOAD_ANONYMOUS;
      } catch (e) {}
    }
    if (!wantXML) {
      xhr.responseType = "text";
    }
    xhr.onload = function () {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error("HTTP " + xhr.status));
        return;
      }
      if (wantXML) {
        if (!xhr.responseXML) {
          reject(new Error("not XML"));
          return;
        }
        resolve(xhr.responseXML);
      } else {
        resolve(xhr.responseText);
      }
    };
    xhr.onerror = function () { reject(new Error("network error")); };
    xhr.ontimeout = function () { reject(new Error("timed out")); };
    xhr.send(null);
  });
}

function fetchJSON(url, plain) {
  return fetchURL(url, false, plain).then(JSON.parse);
}

function config() {
  let feed = getPref("news.feed", "npr");
  let feedURL = feed == "custom" ? getPref("news.customURL", "")
                                 : (FEEDS[feed] || FEEDS.npr).url;
  return {
    location: getPref("weather.location", "").trim(),
    units: getPref("weather.units", "F") == "C" ? "C" : "F",
    symbols: getPref("stocks.symbols", "^DJI,^GSPC,^IXIC"),
    feed: FEEDS[feed] || feed == "custom" ? feed : "npr",
    feedURL: feedURL,
    customURL: getPref("news.customURL", ""),
    darksideURL: getPref("darksideNewsURL",
                         "https://milocomputing.github.io/darkside/news.rss"),
    hidden: getPref("hidden", ""),
    enabled: getPref("enabled", true),
  };
}

/* === weather === */

function wttrWeather(cfg) {
  let place = encodeURIComponent(cfg.location).replace(/%20/g, "+");
  return fetchJSON("https://wttr.in/" + place + "?format=j1").then(function (d) {
    let cur = d.current_condition[0];
    let area = d.nearest_area && d.nearest_area[0];
    let F = cfg.units == "F";
    let name = "";
    if (area) {
      name = area.areaName[0].value;
      let region = area.region && area.region[0].value;
      if (region && region != name) {
        name += ", " + region;
      }
    }
    let days = (d.weather || []).slice(0, 3).map(function (w) {
      let noon = w.hourly && (w.hourly[4] || w.hourly[0]);
      return {
        date: w.date,
        hi: F ? w.maxtempF : w.maxtempC,
        lo: F ? w.mintempF : w.mintempC,
        desc: noon ? noon.weatherDesc[0].value.trim() : "",
      };
    });
    return {
      // wttr.in names the nearest weather station's town; show the place
      // the user asked for when there is one
      place: cfg.location || name,
      temp: F ? cur.temp_F : cur.temp_C,
      feels: F ? cur.FeelsLikeF : cur.FeelsLikeC,
      desc: cur.weatherDesc[0].value.trim(),
      humidity: cur.humidity,
      wind: (F ? cur.windspeedMiles + " mph " : cur.windspeedKmph + " km/h ") +
            cur.winddir16Point,
      units: cfg.units,
      days: days,
      source: "wttr.in",
    };
  });
}

function openMeteoWeather(cfg) {
  if (!cfg.location) {
    return Promise.reject(new Error("no location"));
  }
  let F = cfg.units == "F";
  return fetchJSON("https://geocoding-api.open-meteo.com/v1/search?count=1&name=" +
                   encodeURIComponent(cfg.location)).then(function (g) {
    let p = g.results && g.results[0];
    if (!p) {
      throw new Error("place not found");
    }
    let url = "https://api.open-meteo.com/v1/forecast?latitude=" + p.latitude +
              "&longitude=" + p.longitude +
              "&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m" +
              "&daily=weather_code,temperature_2m_max,temperature_2m_min" +
              "&timezone=auto&forecast_days=3" +
              (F ? "&temperature_unit=fahrenheit&wind_speed_unit=mph" : "");
    return fetchJSON(url).then(function (d) {
      let c = d.current;
      let days = d.daily.time.map(function (t, i) {
        return {
          date: t,
          hi: Math.round(d.daily.temperature_2m_max[i]),
          lo: Math.round(d.daily.temperature_2m_min[i]),
          desc: WMO[d.daily.weather_code[i]] || "",
        };
      });
      return {
        place: p.name + (p.admin1 && p.admin1 != p.name ? ", " + p.admin1 : ""),
        temp: Math.round(c.temperature_2m),
        feels: Math.round(c.apparent_temperature),
        desc: WMO[c.weather_code] || "",
        humidity: c.relative_humidity_2m,
        wind: Math.round(c.wind_speed_10m) + (F ? " mph" : " km/h"),
        units: cfg.units,
        days: days,
        source: "Open-Meteo",
      };
    });
  });
}

function getWeather(cfg) {
  return wttrWeather(cfg).catch(function () { return openMeteoWeather(cfg); });
}

/* === stocks === */

function getStocks(cfg) {
  let syms = cfg.symbols.split(/[\s,]+/).map(s => s.trim().toUpperCase())
                        .filter(s => /^[\^A-Z0-9.=\-]{1,12}$/.test(s)).slice(0, 10);
  if (!syms.length) {
    return Promise.resolve({ quotes: [] });
  }
  let url = "https://query1.finance.yahoo.com/v7/finance/spark?range=1d&interval=1d&symbols=" +
            syms.map(encodeURIComponent).join(",");
  return fetchJSON(url, true).then(function (d) {
    let bySym = {};
    for (let r of d.spark.result || []) {
      let m = r.response && r.response[0] && r.response[0].meta;
      if (m && typeof m.regularMarketPrice == "number") {
        bySym[r.symbol] = m;
      }
    }
    let quotes = syms.map(function (s) {
      let m = bySym[s];
      if (!m) {
        return { symbol: s, name: INDEX_NAMES[s] || s, missing: true };
      }
      let prev = m.chartPreviousClose || m.previousClose || m.regularMarketPrice;
      let change = m.regularMarketPrice - prev;
      return {
        symbol: s,
        name: INDEX_NAMES[s] || m.shortName || s,
        price: m.regularMarketPrice,
        change: change,
        pct: prev ? change / prev * 100 : 0,
      };
    });
    return { quotes: quotes };
  });
}

/* === news === */

function lighterLink(url) {
  // NPR stories have a text-only edition that suits old computers
  let m = /^https?:\/\/(?:www\.)?npr\.org\/.*\/((?:nx|g)-s1-\d+)(?:\/|$)/.exec(url);
  if (m) {
    return "https://text.npr.org/" + m[1];
  }
  return url;
}

function parseFeed(doc, count) {
  let items = [];
  let root = doc.documentElement;
  let title = "";
  let link = "";
  let text = (el, name) => {
    let c = el.getElementsByTagName(name)[0];
    return c ? c.textContent.trim() : "";
  };
  let entries = root.getElementsByTagName("item");
  if (entries.length) {
    let ch = root.getElementsByTagName("channel")[0];
    if (ch) {
      title = text(ch, "title");
      link = text(ch, "link");
    }
    for (let i = 0; i < entries.length && items.length < count; i++) {
      let t = text(entries[i], "title");
      let l = safeURL(text(entries[i], "link"));
      if (t && l) {
        items.push({ title: t, link: lighterLink(l) });
      }
    }
  } else {
    // Atom
    title = text(root, "title");
    entries = root.getElementsByTagName("entry");
    for (let i = 0; i < entries.length && items.length < count; i++) {
      let t = text(entries[i], "title");
      let ln = entries[i].getElementsByTagName("link")[0];
      let l = safeURL(ln ? ln.getAttribute("href") : "");
      if (t && l) {
        items.push({ title: t, link: l });
      }
    }
  }
  return { title: title, link: safeURL(link), items: items };
}

function getNews(cfg) {
  if (!safeURL(cfg.feedURL)) {
    return Promise.reject(new Error("no feed"));
  }
  return fetchURL(cfg.feedURL, true).then(function (doc) {
    let r = parseFeed(doc, NEWS_COUNT);
    r.name = cfg.feed == "custom" ? (r.title || "News") : FEEDS[cfg.feed].name;
    return r;
  });
}

function getDarksideNews(cfg) {
  return fetchURL(cfg.darksideURL, true).then(doc => parseFeed(doc, DARKSIDE_NEWS_COUNT));
}

/* === plumbing === */

const SOURCES = {
  weather: { get: getWeather, key: c => c.location + "|" + c.units },
  stocks: { get: getStocks, key: c => c.symbols },
  news: { get: getNews, key: c => c.feedURL },
  darkside: { get: getDarksideNews, key: c => c.darksideURL },
};

var gCache = {};
var gPending = {};

function load(name, cfg) {
  let src = SOURCES[name];
  let key = src.key(cfg);
  let c = gCache[name];
  if (c && c.key == key && Date.now() - c.time < TTL[name]) {
    return Promise.resolve(c.data);
  }
  if (gPending[name] && gPending[name].key == key) {
    return gPending[name].promise;
  }
  let promise = src.get(cfg).then(function (data) {
    data.updated = Date.now();
    gCache[name] = { key: key, time: Date.now(), data: data };
    delete gPending[name];
    return data;
  }, function (e) {
    delete gPending[name];
    Cu.reportError("Darkside Start Page: couldn't load " + name + ": " + e);
    // Keep showing what we had, marked as old, rather than nothing
    if (c && c.key == key) {
      let data = JSON.parse(JSON.stringify(c.data));
      data.stale = true;
      return data;
    }
    return { error: String(e && e.message || e) };
  });
  gPending[name] = { key: key, promise: promise };
  return promise;
}

// Start Pages that are open follow settings changed elsewhere (My Sidebar,
// another window). One pref observer per page, removed when it unloads.
var gWatched = new WeakMap();

function watch(doc) {
  let win = doc.defaultView;
  if (!win || gWatched.has(doc)) {
    return;
  }
  let timer = null;
  let observer = {
    observe: function () {
      if (timer) {
        return;
      }
      timer = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer);
      timer.initWithCallback(function () {
        timer = null;
        try {
          if (doc.defaultView && doc.documentURI.toLowerCase() == "about:home") {
            DarksidePortal.fill(doc);
          }
        } catch (e) {}
      }, 300, Ci.nsITimer.TYPE_ONE_SHOT);
    }
  };
  gWatched.set(doc, observer);
  Services.prefs.addObserver(PREF, observer, false);
  win.addEventListener("unload", function () {
    Services.prefs.removeObserver(PREF, observer);
    if (timer) {
      timer.cancel();
    }
  }, false);
}

this.DarksidePortal = {
  FEEDS: FEEDS,

  // Fill the portal boxes of an about:home document.
  fill: function (doc) {
    watch(doc);
    let cfg = config();
    let root = doc.documentElement;
    root.setAttribute("portal-config", JSON.stringify({
      enabled: cfg.enabled,
      location: cfg.location,
      units: cfg.units,
      symbols: cfg.symbols,
      feed: cfg.feed,
      customURL: cfg.customURL,
      hidden: cfg.hidden,
      feeds: Object.keys(FEEDS).map(k => ({ id: k, name: FEEDS[k].name })),
    }));
    if (!cfg.enabled) {
      return;
    }
    let hidden = cfg.hidden.split(",");
    for (let name of Object.keys(SOURCES)) {
      if (hidden.indexOf(name) != -1) {
        continue;
      }
      root.setAttribute("portal-" + name, JSON.stringify({ loading: true }));
      load(name, cfg).then(function (data) {
        // The page may have been closed or navigated meanwhile
        try {
          if (doc.defaultView && doc.documentURI.toLowerCase() == "about:home") {
            root.setAttribute("portal-" + name, JSON.stringify(data));
          }
        } catch (e) {}
      });
    }
  },

  // Current settings, for the Start Page and the My Sidebar panels.
  config: function () {
    let cfg = config();
    cfg.feeds = Object.keys(FEEDS).map(k => ({ id: k, name: FEEDS[k].name }));
    return cfg;
  },

  // Data for one box ("weather", "stocks", "news" or "darkside"): a promise
  // of the same object the Start Page receives. aFresh skips the cache.
  get: function (aName, aFresh) {
    if (aFresh) {
      delete gCache[aName];
    }
    return load(aName, config());
  },

  // Save settings for a box. aValues: weather {location, units}, stocks
  // {symbols}, news {feed, customURL}. Returns false if they were refused.
  save: function (aName, aValues) {
    switch (aName) {
      case "weather":
        setStringPref("weather.location", String(aValues.location || "").trim().slice(0, 100));
        setStringPref("weather.units", aValues.units == "C" ? "C" : "F");
        break;
      case "stocks":
        setStringPref("stocks.symbols", String(aValues.symbols || "").slice(0, 200));
        break;
      case "news": {
        let feed = aValues.feed;
        if (feed == "custom") {
          let url = safeURL(String(aValues.customURL || "").trim());
          if (!url) {
            return false;
          }
          setStringPref("news.customURL", url);
        } else if (!FEEDS[feed]) {
          feed = "npr";
        }
        setStringPref("news.feed", feed);
        break;
      }
      default:
        return false;
    }
    delete gCache[aName];
    return true;
  },

  // A portal button was pressed on about:home. Returns true if handled.
  handleCommand: function (id, doc) {
    let val = elId => {
      let el = doc.getElementById(elId);
      return el ? String(el.value || "") : "";
    };
    let hidden = getPref("hidden", "").split(",").filter(Boolean);
    let setHidden = function (name, hide) {
      hidden = hidden.filter(h => h != name);
      if (hide) {
        hidden.push(name);
      }
      setStringPref("hidden", hidden.join(","));
    };
    switch (id) {
      case "portalSaveWeather":
        this.save("weather", { location: val("portalLocation"), units: val("portalUnits") });
        break;
      case "portalSaveStocks":
        this.save("stocks", { symbols: val("portalSymbols") });
        break;
      case "portalSaveNews":
        if (!this.save("news", { feed: val("portalFeed"), customURL: val("portalCustomURL") })) {
          return true;
        }
        break;
      case "portalHideWeather": setHidden("weather", true); break;
      case "portalHideStocks": setHidden("stocks", true); break;
      case "portalHideNews": setHidden("news", true); break;
      case "portalHideDarkside": setHidden("darkside", true); break;
      case "portalShowAll":
        setStringPref("hidden", "");
        break;
      case "portalRefresh":
        gCache = {};
        this.fill(doc);
        return true;
      default:
        return false;
    }
    // Saved settings refill the page through watch(); fill now as well in
    // case nothing changed, so the edit form still closes.
    this.fill(doc);
    return true;
  },
};
