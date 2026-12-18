/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/*
 * Darkside: the Cookie, Image, Popup and Password Manager windows of
 * Netscape 7 and Mozilla 1.4. window.arguments[0] is the manager:
 * "cookie", "image", "popup" or "password".
 */

Components.utils.import("resource://gre/modules/Services.jsm");

var ManagerWindow = {
  get bundle() {
    delete this.bundle;
    return this.bundle = Services.strings.createBundle(
      "chrome://browser/locale/darksideManagers.properties");
  },

  // the tabs of each manager: a page, and for site permissions its type
  TABS: {
    cookie: [
      { label: "cookieStoredTab",
        src: "chrome://browser/content/preferences/cookies.xul" },
      { label: "cookieSitesTab", permission: "cookie", text: "cookieSitesText",
        block: true, session: true, allow: true }
    ],
    image: [
      { label: "imageSitesTab", permission: "image", text: "imageSitesText",
        block: true, session: false, allow: true }
    ],
    popup: [
      { label: "popupSitesTab", permission: "popup", text: "popupSitesText",
        block: false, session: false, allow: true }
    ],
    password: [
      { label: "passwordSavedTab",
        src: "chrome://passwordmgr/content/passwordManager.xul" },
      { label: "passwordNeverTab", permission: "login-saving",
        text: "passwordNeverText", block: false, session: false, allow: false,
        hideStatus: true }
    ]
  },

  init: function() {
    let arg = window.arguments && window.arguments[0];
    if (arg instanceof Components.interfaces.nsISupportsString) {
      arg = arg.data;
    }
    let kind = this.TABS[arg] ? arg : "cookie";
    this.kind = kind;
    document.documentElement.setAttribute("managerkind", kind);
    document.title = this.bundle.GetStringFromName(kind + "Title");

    let tabs = document.getElementById("managerTabs");
    let panels = document.getElementById("managerPanels");
    for (let spec of this.TABS[kind]) {
      let tab = document.createElement("tab");
      tab.setAttribute("label", this.bundle.GetStringFromName(spec.label));
      tabs.appendChild(tab);

      let frame = document.createElement("iframe");
      frame.setAttribute("flex", "1");
      if (spec.permission) {
        frame.permissionParams = {
          blockVisible: spec.block,
          sessionVisible: spec.session,
          allowVisible: spec.allow,
          prefilledHost: "",
          permissionType: spec.permission,
          windowTitle: document.title,
          introText: this.bundle.GetStringFromName(spec.text),
          hideStatusColumn: !!spec.hideStatus
        };
        frame.setAttribute("src", "chrome://browser/content/preferences/permissions.xul");
      } else {
        frame.setAttribute("src", spec.src);
      }
      frame.addEventListener("load", () => this._tidyFrame(frame), true);
      let panel = document.createElement("tabpanel");
      panel.setAttribute("orient", "vertical");
      panel.appendChild(frame);
      panels.appendChild(panel);
    }
    tabs.selectedIndex = 0;
  },

  // The pages were made as windows of their own: their Close, Cancel and
  // Save Changes buttons belong to this window's OK and Cancel here
  _tidyFrame: function(aFrame) {
    let doc = aFrame.contentDocument;
    if (!doc || !doc.documentElement) {
      return;
    }
    for (let button of doc.querySelectorAll("button[icon='close'], #btnApplyChanges, resizer")) {
      button.hidden = true;
    }
  },

  accept: function() {
    for (let frame of document.querySelectorAll("iframe")) {
      let win = frame.contentWindow;
      if (win && win.gPermissionManager && frame.permissionParams) {
        try {
          win.gPermissionManager.onApplyChanges();
        } catch (ex) {
          Components.utils.reportError(ex);
        }
      }
    }
    window.close();
  }
};
