/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

// Darkside: the Navigator pane works on Navigator's (Pale Moon's) prefs.
// A home page group is one browser.startup.homepage value with the pages
// separated by "|"; the text box shows one page per line.

function Startup()
{
  // The pane's elements read their prefs before this script was loaded.
  document.getElementById("browserStartupHomepage").value = ReadHomePage();
  document.getElementById("newtabPage").value = GetNewTabChoice();
  document.getElementById("newtabPageCustom").hidden = GetNewTabChoice() != 0;
  UpdateHomePageButtons();
}

function GetDefaultHomePage()
{
  try {
    return Services.prefs.getDefaultBranch("")
                   .getComplexValue("browser.startup.homepage",
                                    Components.interfaces.nsIPrefLocalizedString)
                   .data.split("|").join("\n");
  } catch (e) {
    return "about:blank";
  }
}

function ReadHomePage()
{
  var pref = document.getElementById("browser.startup.homepage");
  return (pref.value || "").split("|").join("\n");
}

function WriteHomePage()
{
  var pages = document.getElementById("browserStartupHomepage").value
                      .split("\n").map(page => page.trim())
                      .filter(page => page);
  return pages.join("|") || "about:blank";
}

function SetHomePage(aValue)
{
  var textbox = document.getElementById("browserStartupHomepage");
  textbox.value = aValue;
  document.getElementById("browser.startup.homepage").value = WriteHomePage();
  UpdateHomePageButtons();
}

function GetMostRecentBrowser()
{
  var browserWindow = Services.wm.getMostRecentWindow("navigator:browser");
  return browserWindow && browserWindow.gBrowser;
}

function GetCurrentPage()
{
  var tabbrowser = GetMostRecentBrowser();
  return tabbrowser && tabbrowser.currentURI.spec || "";
}

function GetCurrentGroup()
{
  var tabbrowser = GetMostRecentBrowser();
  if (!tabbrowser)
    return "";
  return tabbrowser.browsers.map(browser => browser.currentURI.spec)
                   .filter(spec => spec != "about:blank").join("\n");
}

function UpdateHomePageButtons()
{
  var current = document.getElementById("browserStartupHomepage").value.trim();
  var page = GetCurrentPage();
  var group = GetCurrentGroup();
  var tabbrowser = GetMostRecentBrowser();

  EnableElementById("browserUseCurrent", page && current != page, false);
  EnableElementById("browserUseCurrentGroup",
                    tabbrowser && tabbrowser.browsers.length > 1 &&
                    current != group, false);
  EnableElementById("browserUseDefault", current != GetDefaultHomePage(), false);
}

function SelectFile()
{
  const nsIFilePicker = Components.interfaces.nsIFilePicker;
  var fp = Components.classes["@mozilla.org/filepicker;1"]
                     .createInstance(nsIFilePicker);
  var title = document.getElementById("bundle_prefutilities")
                      .getString("choosehomepage");
  fp.init(window, title, nsIFilePicker.modeOpen);
  fp.appendFilters(nsIFilePicker.filterAll  | nsIFilePicker.filterText |
                   nsIFilePicker.filterXML  | nsIFilePicker.filterHTML |
                   nsIFilePicker.filterImages);
  if (fp.show() == nsIFilePicker.returnOK)
    SetHomePage(fp.fileURL.spec);
}

// The new tab page: browser.newtab.choice says which page it is, and
// browser.newtab.url is the address Navigator opens.
function GetNewTabChoice()
{
  var url = Services.prefs.getCharPref("browser.newtab.url", "");
  var home = Services.prefs.getDefaultBranch("")
                     .getComplexValue("browser.startup.homepage",
                                      Components.interfaces.nsIPrefLocalizedString)
                     .data;
  if (url == "about:logopage" || url == "about:blank")
    return 1;
  if (url == home)
    return 2;
  if (url == Services.prefs.getCharPref("browser.newtab.myhome", ""))
    return 3;
  if (url == "about:newtab")
    return 4;
  return 0;
}

function WriteNewTabChoice(aMenulist)
{
  var choice = parseInt(aMenulist.value, 10);
  var urlPref = document.getElementById("browser.newtab.url");
  switch (choice) {
    case 1:
      urlPref.value = "about:logopage";
      break;
    case 2:
      urlPref.value = Services.prefs.getDefaultBranch("")
                              .getComplexValue("browser.startup.homepage",
                                               Components.interfaces.nsIPrefLocalizedString)
                              .data.split("|")[0];
      break;
    case 3:
      let home = WriteHomePage().split("|")[0];
      document.getElementById("browser.newtab.myhome").value = home;
      urlPref.value = home;
      break;
    case 4:
      urlPref.value = "about:newtab";
      break;
  }
  return choice;
}
