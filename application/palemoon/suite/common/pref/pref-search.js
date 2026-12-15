/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

// Darkside: the default engine is Navigator's search service engine. It
// changes when the Preferences window is closed with OK.

function Startup()
{
  FillEngineList();
  window.addEventListener("dialogaccept", SaveDefaultEngine, false);
}

function FillEngineList()
{
  var menulist = document.getElementById("defaultEngine");
  menulist.removeAllItems();
  Services.search.init(function() {
    var current = Services.search.currentEngine;
    for (let engine of Services.search.getVisibleEngines()) {
      let item = menulist.appendItem(engine.name, engine.name);
      item.setAttribute("class", "menuitem-iconic");
      if (engine.iconURI)
        item.setAttribute("image", engine.iconURI.spec);
      if (current && engine.name == current.name)
        menulist.selectedItem = item;
    }
  });
}

function SaveDefaultEngine()
{
  var name = document.getElementById("defaultEngine").value;
  var engine = name && Services.search.getEngineByName(name);
  if (engine && engine != Services.search.currentEngine)
    Services.search.currentEngine = engine;
}

function OpenEngineManager()
{
  var win = Services.wm.getMostRecentWindow("Browser:SearchManager");
  if (win) {
    win.focus();
    return;
  }
  openDialog("chrome://browser/content/search/engineManager.xul",
             "_blank", "chrome,dialog,modal,centerscreen,resizable");
  FillEngineList();
}
