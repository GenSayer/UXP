/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

// Keeps the lowest version at or below the highest one.
function CheckRange(aMenulist, aIsMin)
{
  var value = parseInt(aMenulist.value, 10);
  var other = document.getElementById(aIsMin ? "tlsMax" : "tlsMin");
  var otherValue = parseInt(other.value, 10);
  if (aIsMin ? value > otherValue : value < otherValue) {
    other.value = value;
    document.getElementById(aIsMin ? "security.tls.version.max"
                                   : "security.tls.version.min").value = value;
  }
  return value;
}
