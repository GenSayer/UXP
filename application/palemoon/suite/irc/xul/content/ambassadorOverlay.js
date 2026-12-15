/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

function toIRC() 
{
    toOpenWindowByType("irc:ambassador", "chrome://ambassador/content/ambassador.xul");
}

// Darkside: IRC Chat is Ctrl+3, so it comes after Mail & Newsgroups in the
// component bar and the Window menu, as in Navigator. Overlays are applied
// in an order where insertafter can't always find the Mail items yet, so put
// them in place once the window has loaded.
window.addEventListener("load", function darksidePlaceIRC() {
    window.removeEventListener("load", darksidePlaceIRC, false);
    function placeAfter(aId, aAfterIds) {
        var node = document.getElementById(aId);
        if (!node)
            return;
        for (var i = 0; i < aAfterIds.length; i++) {
            var after = document.getElementById(aAfterIds[i]);
            if (after && after.parentNode == node.parentNode) {
                after.parentNode.insertBefore(node, after.nextSibling);
                return;
            }
        }
    }
    placeAfter("mini-irc", ["mini-mail", "mini-nav"]);
    placeAfter("tasksMenuIRC", ["tasksMenuMail", "tasksMenuNavigator"]);
}, false);
