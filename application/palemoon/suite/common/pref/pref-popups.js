/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

function Startup()
{
  SetButtons();
}

function SetButtons()
{
  var blocking = document.getElementById("dom.disable_open_during_load").value;
  EnableElementById("displayPopupsNotification", blocking, false);
}
