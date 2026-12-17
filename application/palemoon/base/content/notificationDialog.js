/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Darkside: see notificationDialog.xul. window.arguments[0] is
 *   { title, message, icon ("question" | "message" | "alert"),
 *     buttons: [{ label, accessKey, disabled }], defaultButton,
 *     checkbox: { label, checked, checkedState, uncheckedState },
 *     delay (ms before the buttons work, as the balloon had) }
 * and gets back { result: index of the button, or -1 when closed,
 *                 checkboxChecked }. */

var NotificationDialog = {
  get args() {
    return window.arguments[0].wrappedJSObject || window.arguments[0];
  },

  init: function() {
    let args = this.args;
    args.result = -1;
    document.title = args.title || "";
    document.getElementById("notificationIcon")
            .className = "spaced " + (args.icon || "message") + "-icon";
    document.getElementById("notificationMessage").textContent = args.message || "";

    let checkbox = document.getElementById("notificationCheckbox");
    if (args.checkbox && args.checkbox.label) {
      checkbox.hidden = false;
      checkbox.label = args.checkbox.label;
      checkbox.checked = !!args.checkbox.checked;
    }

    let box = document.getElementById("notificationButtons");
    let buttons = [];
    (args.buttons || []).forEach(function(b, i) {
      let button = document.createElement("button");
      button.setAttribute("label", b.label);
      if (b.accessKey)
        button.setAttribute("accesskey", b.accessKey);
      button.addEventListener("command", function() {
        NotificationDialog.choose(i);
      }, false);
      if (i == (args.defaultButton || 0))
        button.setAttribute("default", "true");
      box.appendChild(button);
      buttons.push(button);
    });
    this._buttons = buttons;
    this._update();

    // Like the balloon, ignore clicks for a moment so that a click meant for
    // the page can't answer the question.
    if (args.delay) {
      buttons.forEach(b => b.disabled = true);
      setTimeout(() => this._update(), args.delay);
    }

    window.sizeToContent();
    if (buttons.length)
      buttons[args.defaultButton || 0].focus();
  },

  _update: function() {
    let args = this.args;
    let checkbox = document.getElementById("notificationCheckbox");
    let state = null;
    if (args.checkbox && args.checkbox.label)
      state = checkbox.checked ? args.checkbox.checkedState : args.checkbox.uncheckedState;
    let warning = document.getElementById("notificationWarning");
    warning.hidden = !(state && state.warningLabel);
    if (state && state.warningLabel)
      warning.textContent = state.warningLabel;
    (this._buttons || []).forEach(function(b, i) {
      b.disabled = !!(args.buttons[i].disabled ||
                      (i == 0 && state && state.disableMainAction));
    });
  },

  onCheckbox: function() {
    this._update();
  },

  choose: function(aIndex) {
    let args = this.args;
    args.result = aIndex;
    args.checkboxChecked = document.getElementById("notificationCheckbox").checked;
    window.close();
  },

  cancel: function() {
    let args = this.args;
    args.result = -1;
    args.checkboxChecked = document.getElementById("notificationCheckbox").checked;
    return true;
  }
};
