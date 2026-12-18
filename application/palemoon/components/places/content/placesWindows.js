/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/*
 * Darkside: the Manage Bookmarks and History windows of Netscape 7 and
 * Mozilla 1.4. Both are a places tree (tree.xml), with Pale Moon's places
 * commands, context menu and properties dialogs.
 */

var { classes: Cc, interfaces: Ci, utils: Cu } = Components;
Cu.import("resource://gre/modules/XPCOMUtils.jsm");
Cu.import("resource://gre/modules/Services.jsm");

var PlacesWindow = {
  _kind: null,

  get tree() {
    return document.getElementById("placesTree");
  },

  initBookmarks: function() {
    this._kind = "bookmarks";
    this._showBookmarks();
    this.tree.focus();
  },

  initHistory: function() {
    this._kind = "history";
    this._showHistory("");
    this.tree.focus();
  },

  uninit: function() {
  },

  // All bookmarks: the Bookmarks Menu, the Personal Toolbar and Unsorted
  // Bookmarks, as in the sidebar
  _showBookmarks: function() {
    this.tree.place = "place:queryType=1&folder=" +
                      PlacesUIUtils.allBookmarksFolderId;
  },

  _showHistory: function(aSearch) {
    const NHQO = Ci.nsINavHistoryQueryOptions;
    let query = PlacesUtils.history.getNewQuery();
    let options = PlacesUtils.history.getNewQueryOptions();
    let grouping = document.documentElement.getAttribute("grouping") || "day";

    if (aSearch) {
      // matching pages, most visited first, whatever the grouping
      query.searchTerms = aSearch;
      options.resultType = NHQO.RESULTS_AS_URI;
      options.sortingMode = NHQO.SORT_BY_FRECENCY_DESCENDING;
    } else if (grouping == "site") {
      options.resultType = NHQO.RESULTS_AS_SITE_QUERY;
      options.sortingMode = NHQO.SORT_BY_TITLE_ASCENDING;
    } else if (grouping == "none") {
      options.resultType = NHQO.RESULTS_AS_URI;
      options.sortingMode = NHQO.SORT_BY_DATE_DESCENDING;
    } else {
      options.resultType = NHQO.RESULTS_AS_DATE_QUERY;
    }
    options.includeHidden = !!aSearch;
    this.tree.load([query], options);
  },

  groupBy: function(aGrouping) {
    document.documentElement.setAttribute("grouping", aGrouping);
    document.getElementById("pwSearch").value = "";
    this._showHistory("");
  },

  search: function(aText) {
    if (this._kind == "history") {
      this._showHistory(aText);
      return;
    }
    if (!aText) {
      this._showBookmarks();
    } else {
      this.tree.applyFilter(aText, [PlacesUtils.bookmarksMenuFolderId,
                                    PlacesUtils.unfiledBookmarksFolderId,
                                    PlacesUtils.toolbarFolderId]);
    }
  },

  focusSearch: function() {
    let box = document.getElementById("pwSearch");
    box.focus();
    box.select();
  },

  // View menu: the grouping (History) and a check box for each column
  fillColumnsMenu: function(aPopup) {
    let grouping = document.documentElement.getAttribute("grouping") || "day";
    for (let item of aPopup.querySelectorAll("menuitem[grouping]")) {
      item.setAttribute("checked", item.getAttribute("grouping") == grouping);
    }
    let sep = document.getElementById("pwColumnsSeparator");
    while (sep.nextSibling) {
      sep.nextSibling.remove();
    }
    let columns = this.tree.columns;
    for (let i = 0; i < columns.count; i++) {
      let col = columns.getColumnAt(i).element;
      let item = document.createElement("menuitem");
      item.setAttribute("type", "checkbox");
      item.setAttribute("label", col.getAttribute("label"));
      item.setAttribute("checked", !col.hidden);
      if (col.getAttribute("primary") == "true") {
        item.setAttribute("disabled", "true");
      }
      item.addEventListener("command", () => {
        col.hidden = !col.hidden;
      });
      aPopup.appendChild(item);
    }
  },

  _openSelected: function(aEvent) {
    let node = this.tree.selectedNode;
    if (!node) {
      return;
    }
    if (PlacesUtils.nodeIsURI(node)) {
      PlacesUIUtils.openNodeWithEvent(node, aEvent);
    } else if (PlacesUtils.nodeIsContainer(node)) {
      // Enter opens and closes folders and day or site groups
      let index = this.tree.view.selection.currentIndex;
      this.tree.view.toggleOpenState(index);
    }
  },

  onTreeKeyPress: function(aEvent) {
    if (aEvent.keyCode == KeyEvent.DOM_VK_RETURN) {
      this._openSelected(aEvent);
    }
  },

  onTreeDblClick: function(aEvent) {
    if (aEvent.button != 0 || aEvent.originalTarget.localName != "treechildren") {
      return;
    }
    let node = this.tree.selectedNode;
    if (node && PlacesUtils.nodeIsURI(node)) {
      PlacesUIUtils.openNodeWithEvent(node, aEvent);
    }
  },

  importBookmarks: function() {
    let fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
    fp.init(window, PlacesUIUtils.getString("SelectImport"),
            Ci.nsIFilePicker.modeOpen);
    fp.appendFilters(Ci.nsIFilePicker.filterHTML);
    fp.open(aResult => {
      if (aResult != Ci.nsIFilePicker.returnCancel && fp.fileURL) {
        Cu.import("resource://gre/modules/BookmarkHTMLUtils.jsm");
        BookmarkHTMLUtils.importFromURL(fp.fileURL.spec, false)
                         .then(null, Cu.reportError);
      }
    });
  },

  exportBookmarks: function() {
    let fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
    fp.init(window, PlacesUIUtils.getString("EnterExport"),
            Ci.nsIFilePicker.modeSave);
    fp.appendFilters(Ci.nsIFilePicker.filterHTML);
    fp.defaultString = "bookmarks.html";
    fp.open(aResult => {
      if (aResult != Ci.nsIFilePicker.returnCancel) {
        Cu.import("resource://gre/modules/BookmarkHTMLUtils.jsm");
        BookmarkHTMLUtils.exportToFile(fp.file.path)
                         .then(null, Cu.reportError);
      }
    });
  }
};

// The tree's tooltip (placesOverlay.xul's bhTooltip asks window.top for
// this): a bookmark's or page's title and address, as Navigator shows them
var BookmarksEventHandler = {
  fillInBHTooltip: function(aDocument, aEvent) {
    let treechildren = aDocument.tooltipNode;
    if (!treechildren || treechildren.localName != "treechildren") {
      return false;
    }
    let tree = treechildren.parentNode;
    let cell = tree.treeBoxObject.getCellAt(aEvent.clientX, aEvent.clientY);
    if (cell.row == -1) {
      return false;
    }
    let node = tree.view.nodeForTreeIndex(cell.row);
    let url = PlacesUtils.nodeIsURI(node) ? node.uri : "";
    let cropped = tree.treeBoxObject.isCellCropped(cell.row, cell.col);
    if (!url && !cropped) {
      return false;
    }
    let titleText = aDocument.getElementById("bhtTitleText");
    titleText.hidden = !node.title || node.title == url;
    titleText.textContent = node.title;
    let urlText = aDocument.getElementById("bhtUrlText");
    urlText.hidden = !url;
    urlText.value = url;
    return true;
  }
};
