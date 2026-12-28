#filter substitution
#filter emptyLines
#include ../../shared/pref/preferences.inc
#include ../../shared/pref/uaoverrides.inc

// ===| Darkside |=============================================================
// Later entries override the shared Pale Moon defaults included above.

#define DS_HOME https://milocomputing.github.io/darkside/

pref("startup.homepage_welcome_url", "@DS_HOME@welcome.html");
pref("startup.homepage_override_url", "");
pref("app.vendorURL", "@DS_HOME@");
pref("app.releaseNotesURL", "@DS_HOME@releases.html");
pref("app.support.baseURL", "@DS_HOME@support.html#");
pref("browser.feedback.url", "@DS_HOME@support.html#report");

// Pages Pale Moon sends users to for explanations
pref("browser.geolocation.warning.infoURL", "https://developer.mozilla.org/docs/Web/API/Geolocation_API");
pref("browser.mixedcontent.warning.infoURL", "https://developer.mozilla.org/docs/Web/Security/Mixed_content");
pref("browser.push.warning.infoURL", "https://developer.mozilla.org/docs/Web/API/Push_API");

// Pale Moon Sync is Moonchild's service; no default server for Darkside
pref("services.sync.serverURL", "");
pref("services.sync.jpake.serverURL", "");
pref("services.sync.termsURL", "");
pref("services.sync.privacyURL", "");
pref("services.sync.statusURL", "");
pref("services.sync.syncKeyHelpURL", "");
pref("services.sync.outdated.url", "");

// Updates disabled (no update server)
pref("app.update.enabled", false);
pref("app.update.url", "");

// Version reported to sites in the user agent
pref("general.useragent.app_version", "@MOZ_APP_VERSION@");

// New profiles start with the bundled Modern theme (modern@darkside).
// Safe mode and "Restore default" still use the built-in Strata theme.
pref("extensions.initialSkin", "darkside-modern");
// Windows 95 and NT 3.51 start with the Classic theme, which fits their
// look better.
pref("extensions.initialSkin.oldWindows", "darkside-classic");

// Performance on Windows 9x-era machines:
// - videos start only when you press play (news and video sites autoplay
//   clips that take most of the CPU of a Pentium II/III while a page loads)
pref("media.autoplay.enabled", false);
// - animations and requestAnimationFrame at 30 frames a second instead of
//   60; halves the work for pages that animate constantly (loading
//   placeholders, carousels)
pref("layout.frame_rate", 30);

// Netscape keeps "Document: Done" in the status bar until the next load
pref("status4evar.status.timeout", 0);

// Netscape 7's location bar had only the page icon and the address: no site
// name or padlock next to the icon (the padlock is in the status bar)
pref("browser.identity.ssl_domain_display", 0);
