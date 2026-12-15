/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

Components.utils.import("resource://gre/modules/LoginHelper.jsm");

function Startup()
{
  UpdatePasswordButtons();
}

function UpdatePasswordButtons()
{
  var hasPassword = LoginHelper.isMasterPasswordSet();
  document.getElementById("removePasswordButton").disabled = !hasPassword;
  document.getElementById("resetPasswordButton").disabled = !hasPassword;
}

function ChangePassword()
{
  document.documentElement.openSubDialog("chrome://mozapps/content/preferences/changemp.xul",
                                         "", null);
  UpdatePasswordButtons();
}

function RemovePassword()
{
  var secmodDB = Components.classes["@mozilla.org/security/pkcs11moduledb;1"]
                           .getService(Components.interfaces.nsIPKCS11ModuleDB);
  if (secmodDB.isFIPSEnabled) {
    var bundle = document.getElementById("bundlePreferences");
    Services.prompt.alert(window,
                          bundle.getString("pw_change_failed_title"),
                          bundle.getString("pw_change2empty_in_fips_mode"));
  } else {
    document.documentElement.openSubDialog("chrome://mozapps/content/preferences/removemp.xul",
                                           "", null);
  }
  UpdatePasswordButtons();
}

function ResetPassword()
{
  openDialog("chrome://pippki/content/resetpassword.xul", "",
             "chrome,centerscreen,modal");
  UpdatePasswordButtons();
}
