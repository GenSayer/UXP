#!/usr/bin/env python3
"""Build the Darkside website into <site-dir> (static HTML for GitHub Pages)."""
import html
import os
import sys

OUT = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/site"
SITE = "https://milocomputing.github.io/darkside/"
REPO = "https://github.com/MiloComputing/UXP"
VERSION = "35.1.1"
TAG = "darkside-35.1.1"
DATE = "December 29, 2026"
DL = REPO + "/releases/download/" + TAG + "/"
SETUP = "darkside-35.1.1-setup.exe"
ZIP = "darkside-35.1.1.zip"
SETUP_MB = "46.8 MB"
ZIP_MB = "59.7 MB"
SHA_SETUP = "db84dab08be5548621253ef811bfb748345a623bc70077abee0fc6c933bf5e00"
SHA_ZIP = "89abdb3911f2a849e38d9e0037951c98128b450556eb7a472af5a6b53c39c892"

NAV = [
    ("index.html", "Home"),
    ("features.html", "Features"),
    ("screenshots.html", "Screenshots"),
    ("download.html", "Download"),
    ("releases.html", "Release Notes"),
    ("support.html", "Support"),
    ("buttons.html", "Buttons"),
    ("about.html", "About"),
]

NEWS = [
    ("December 29, 2026", "Darkside 35.1.1: now for Windows 95 and NT too",
     "Darkside now runs on Windows 95, Windows NT 3.51 and Windows NT 4.0 as well as on 98 and Me, "
     "thanks to GenSayer. The version number now follows Pale Moon's, so add-ons for Pale Moon 35.1 "
     "install. This release also fixes rotated text and a crash in Ogg Theora video on Windows 98 and Me, "
     "and needs only a Pentium II.",
     "releases.html#r351"),
    ("December 22, 2026", "Darkside 35.0.0 is here",
     "After twenty test builds, the first full release of Darkside is ready for Windows 98 SE "
     "and Windows Me. New in this release: a Start Page with search, weather, stocks and news; "
     "News, Weather and Stocks tabs in My Sidebar; Tools > Switch Profile; an English spelling "
     "dictionary; Mail & Newsgroups help rewritten for Darkside; and bookmarks for the lighter web.",
     "releases.html#r35"),
    ("December 22, 2026", "Test build 20: Darkside runs on Windows 98 SE",
     "Earlier builds would not start on Windows 98 Second Edition. Test build 20 "
     "fixes that, and was tested on 98 SE from installation through Quick Launch, "
     "mail and secure browsing. Smoothed text also no longer clips the tops of letters.",
     "releases.html#test20"),
    ("December 22, 2026", "Test build 19: a customizable My Sidebar",
     "My Sidebar now has a Customize dialog as in Mozilla 1.4, with a new Address "
     "Book tab. The installer offers Quick Launch, and the built-in Help was rewritten "
     "to match Darkside.",
     "releases.html#test19"),
    ("December 18, 2026", "Test builds 15 to 18",
     "A Netscape 7 style Download Manager, a splash screen, the padlock in the status "
     "bar, fixes for text input after standby, and RSS feeds in Mail & Newsgroups.",
     REPO + "/releases"),
]


def page(name, title, body, sidebar_extra=""):
    nav = "".join('<a href="%s"%s>%s</a>' % (h, ' class="here"' if h == name else "", t)
                  for h, t in NAV)
    return """<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 4.01 Transitional//EN" "http://www.w3.org/TR/html4/loose.dtd">
<html lang="en">
<head>
<meta http-equiv="Content-Type" content="text/html; charset=utf-8">
<title>%(title)s</title>
<meta name="description" content="Darkside: a free internet suite for Windows 95, 98, Me and NT, in the style of Netscape 7 and the Mozilla Suite.">
<link rel="stylesheet" type="text/css" href="style.css">
<link rel="icon" href="favicon.ico">
<link rel="alternate" type="application/rss+xml" title="Darkside News" href="news.rss">
</head>
<body>
<div id="page">
<a href="index.html"><img id="masthead" src="images/masthead.png" width="760" height="100" alt="Darkside: internet suite for Windows 95, 98, Me and NT"></a>
<div id="nav">%(nav)s</div>
<div id="columns">
<div id="sidebar">
<a class="dlbox" href="download.html"><img src="images/download.png" width="168" height="50" alt="Download Darkside 35"></a>
<div class="sbox"><h3>Latest Release</h3><div class="in">
<b>Darkside %(version)s</b><br>
<span class="small">%(date)s</span><br>
<a href="releases.html#r35">What's new</a> &middot; <a href="download.html">Download</a>
</div></div>
%(extra)s<div class="sbox"><h3>The Suite</h3><div class="in"><ul>
<li><a href="features.html#navigator">Navigator</a></li>
<li><a href="features.html#mail">Mail &amp; Newsgroups</a></li>
<li><a href="features.html#composer">Composer</a></li>
<li><a href="features.html#addressbook">Address Book</a></li>
<li><a href="features.html#irc">IRC Chat</a></li>
</ul></div></div>
<div class="sbox"><h3>Get Help</h3><div class="in"><ul>
<li><a href="support.html#faq">Frequent questions</a></li>
<li><a href="support.html#issues">Known problems</a></li>
<li><a href="support.html#report">Report a problem</a></li>
</ul></div></div>
<div class="sbox"><h3>Also from Milo Software</h3><div class="in" style="text-align:center">
<a href="../dusk/"><img src="../dusk/buttons/dusk-88x31.gif" width="88" height="31" alt="Dusk Codec Pack"></a><br>
<a href="../dusk/">Dusk Codec Pack</a>: modern video and audio for Windows 98 and Me<br>
<a href="../">Milo Software home</a>
</div></div>
<div class="sbox"><h3>Spread the Word</h3><div class="in" style="text-align:center">
<a href="buttons.html"><img src="buttons/darkside-anim-88x31.gif" width="88" height="31" alt="Darkside"></a><br>
<a href="buttons.html">Add a button to your site</a>
</div></div>
<p class="small" style="margin-right:10px"><img src="images/moon16.png" width="16" height="16" alt="" style="vertical-align:middle"> <a href="news.rss">News feed (RSS)</a></p>
</div>
<div id="main">
%(body)s
</div>
</div>
<div id="footer">
<div class="buttons">
<a href="buttons.html"><img src="buttons/darkside-best-88x31.gif" width="88" height="31" alt="Best viewed with Darkside"></a>
<a href="download.html"><img src="buttons/darkside-88x31.gif" width="88" height="31" alt="Darkside: get it free"></a>
<a href="download.html"><img src="buttons/darkside-win9x-88x31.gif" width="88" height="31" alt="Darkside for Windows 9x and NT"></a>
</div>
&copy; 2026 <a href="../">Milo Software</a>. Darkside is free software under the Mozilla Public License 2.0 and other free licenses (<a href="about.html#credits">credits</a>).<br>
Darkside is an independent project, not affiliated with Netscape, Mozilla, Moonchild Productions or Microsoft.
</div>
</div>
</body>
</html>
""" % {"title": html.escape(title), "nav": nav, "body": body, "version": VERSION,
       "date": DATE, "extra": sidebar_extra}


def news_html(limit=None):
    out = []
    for d, t, text, link in NEWS[:limit]:
        out.append('<div class="newsitem"><div class="newsdate">%s</div><b><a href="%s">%s</a></b><br>%s</div>'
                   % (d, link, html.escape(t), html.escape(text)))
    return "\n".join(out)


INDEX = """
<h1>Welcome to Darkside</h1>
<div class="shot"><a href="screenshots.html"><img src="shots/navigator-t.png" width="200" height="150" alt="Darkside Navigator"></a><br>Navigator on Windows Me</div>
<p class="lead">Darkside is a free internet suite for Windows 95, 98 and Me and Windows NT 3.51 and 4.0. It brings
together a web browser, mail and newsgroups, a web page editor, an address book and IRC
chat, laid out like Netscape 7 and the Mozilla Suite.</p>
<p>Underneath is the UXP engine that Pale Moon uses, so Darkside reads today's web: modern
HTML and CSS, current JavaScript, and secure sites over TLS 1.3. It runs natively on
Windows 9x and NT, without KernelEx or other add-on layers.</p>
<p><a href="download.html"><b>Download Darkside %(version)s</b></a> &middot;
<a href="features.html">See what's in it</a> &middot; <a href="screenshots.html">Screenshots</a></p>
<div class="clear"></div>

<h2>One suite, five components</h2>
<table class="data">
<tr><th>Component</th><th>What it does</th></tr>
<tr><td><a href="features.html#navigator"><b>Navigator</b></a></td><td>Tabbed web browser with My Sidebar, a Personal Toolbar, a Download Manager and pop-up blocking.</td></tr>
<tr class="alt"><td><a href="features.html#mail"><b>Mail &amp; Newsgroups</b></a></td><td>POP3, IMAP and Usenet accounts, filters, junk mail controls and RSS feeds.</td></tr>
<tr><td><a href="features.html#composer"><b>Composer</b></a></td><td>Visual web page editor with source, tags and preview views.</td></tr>
<tr class="alt"><td><a href="features.html#addressbook"><b>Address Book</b></a></td><td>Contacts and mailing lists shared by mail and the browser.</td></tr>
<tr><td><a href="features.html#irc"><b>IRC Chat</b></a></td><td>A full IRC client based on ChatZilla.</td></tr>
</table>

<h2>Darkside News</h2>
%(news)s

<h2>System requirements</h2>
<ul class="plain">
<li>Windows 95 OSR 2, 98 Second Edition, Me, NT 3.51 SP5 or NT 4.0 SP6a (also runs on Windows 2000 and later)</li>
<li>Pentium II or newer processor</li>
<li>128 MB of memory; 256 MB recommended</li>
<li>About 140 MB of disk space</li>
</ul>
""" % {"version": VERSION, "news": news_html()}

FEATURES = """
<h1>Features</h1>
<p class="lead">Darkside keeps the look and habits of the Netscape 7 era suite, and pairs them
with an engine that can still open the modern web.</p>

<h2><a name="navigator">Navigator</a></h2>
<div class="shot"><img src="shots/navigator-t.png" width="200" height="150" alt=""></div>
<ul class="plain">
<li><b>Laid out like Netscape 7:</b> Back and Forward with history menus, separate Reload and Stop, a location bar with a built-in search picker, and grippies that fold any toolbar away.</li>
<li><b>My Sidebar:</b> Search, Bookmarks, History, News, Weather, Stocks and Address Book tabs. Add, remove and reorder them with Customize My Sidebar.</li>
<li><b>Tabs</b> on top of the page, a <b>Download Manager</b> window, and pop-up blocking.</li>
<li><b>A Start Page with the day at a glance:</b> DuckDuckGo search, local weather, stock quotes and news headlines.</li>
<li><b>Spell checking</b> as you type, with an English dictionary included.</li>
<li><b>The padlock and security details</b> in the status bar, and Page Info for every page.</li>
</ul>
<div class="clear"></div>

<h2><a name="mail">Mail &amp; Newsgroups</a></h2>
<div class="shot"><img src="shots/mail-t.png" width="200" height="150" alt=""></div>
<ul class="plain">
<li>POP3, IMAP and SMTP accounts, with SSL.</li>
<li>Newsgroups (NNTP) and RSS or Atom feeds in the same window.</li>
<li>Message filters, junk mail controls, saved searches and a Mail Start Page.</li>
</ul>
<div class="clear"></div>

<h2><a name="composer">Composer</a></h2>
<div class="shot"><img src="shots/composer-t.png" width="200" height="150" alt=""></div>
<ul class="plain">
<li>Edit pages visually, or switch to HTML Tags, Source and Preview views.</li>
<li>Tables, images, links and named anchors from the toolbar.</li>
<li>Publish to a web server over FTP or HTTP.</li>
</ul>
<div class="clear"></div>

<h2><a name="addressbook">Address Book</a></h2>
<p>Personal and collected addresses, mailing lists, and LDAP directories, shared by
Mail &amp; Newsgroups and available as a My Sidebar tab.</p>

<h2><a name="irc">IRC Chat</a></h2>
<div class="shot"><img src="shots/irc-t.png" width="200" height="150" alt=""></div>
<p>A complete IRC client, based on ChatZilla by way of the Ambassador port, with
Mozilla 1.4's icons. Join several networks and channels at once, log conversations and
script your own commands.</p>
<div class="clear"></div>

<h2><a name="themes">Themes</a></h2>
<p>Darkside ships with three themes: <b>Modern</b>, the default, in the blue of
Mozilla's Modern theme; <b>Classic</b>, which follows your Windows colors; and
<b>Strata</b>. Many themes and add-ons for Pale Moon install as well.</p>

<h2><a name="quicklaunch">Quick Launch</a></h2>
<p>Quick Launch keeps Darkside loaded in the background so windows open quickly. Its
icon by the clock opens any component, and it can be turned on during installation or
under Edit &gt; Preferences &gt; Advanced &gt; System.</p>

<h2><a name="engine">Under the hood</a></h2>
<ul class="plain">
<li>The UXP platform (the engine of Pale Moon 35), built for Windows 9x with MinGW.</li>
<li>A compatibility layer that supplies the Windows functions that 95, 98, Me and NT 3.51 and 4.0 lack, so no KernelEx is needed.</li>
<li>TLS 1.3 and an up-to-date certificate list for secure sites.</li>
<li>Bundled fonts for pages that expect them, and careful text drawing on 9x.</li>
</ul>
"""

SHOTS = [
    ("navigator", "Navigator with the bookmarks in My Sidebar"),
    ("startpage", "The Start Page: search, weather, stocks and news"),
    ("mail", "Mail &amp; Newsgroups"),
    ("composer", "Composer"),
    ("irc", "IRC Chat"),
    ("classic", "The Classic theme"),
    ("win95", "Windows 95, where Classic is the default theme"),
]


def shots_html():
    rows = []
    for i in range(0, len(SHOTS), 2):
        cells = []
        for key, cap in SHOTS[i:i + 2]:
            cells.append('<td><a href="shots/%s.png"><img src="shots/%s-t.png" width="200" height="150" alt=""></a><br>%s</td>'
                         % (key, key, cap))
        rows.append("<tr>%s</tr>" % "".join(cells))
    return '<table class="thumbs">%s</table>' % "".join(rows)


SCREENSHOTS = """
<h1>Screenshots</h1>
<p>Darkside running on Windows Me at 800&times;600, and on Windows 95 at 640&times;480. Click a picture to see it full size.</p>
%s
""" % shots_html()

DOWNLOAD = """
<h1>Download Darkside</h1>
<div class="bigdl">
<span class="ver">Darkside %(version)s</span><br>
<span class="meta">Released %(date)s &middot; Windows 95, 98, Me, NT 3.51, NT 4.0 and later &middot; Free</span><br><br>
<a href="%(dl)s%(setup)s">Download the installer</a> <span class="meta">(%(setup)s, %(setupmb)s)</span><br>
<a href="%(dl)s%(zip)s">Download the portable copy</a> <span class="meta">(%(zip)s, %(zipmb)s)</span>
</div>
<p>Darkside %(version)s adds Windows 95 and Windows NT. See the
<a href="releases.html#r351">release notes</a> for what's new.</p>

<h2>Installing</h2>
<ol>
<li>Download <code>%(setup)s</code> and run it.</li>
<li>Choose a folder (normally <code>C:\\Program Files\\Darkside</code>) and whether to turn on Quick Launch.</li>
<li>Darkside starts when setup finishes. The first start sets up your profile and takes a while; the splash screen stays up until the Navigator window appears.</li>
</ol>
<p>Darkside %(version)s installs over 35.0.0 or any test build and keeps your bookmarks, mail and settings.</p>
<p><b>Windows 95 and NT 3.51</b> also need <code>MSVCRT.DLL</code>, which they don't come with. It is part of
Microsoft's Visual C++ 6.0 run-time files (<code>VCREDIST.EXE</code>), and many other programs install it too.
Setup checks for it. <b>On Windows NT</b>, run setup as an administrator; the shortcuts are then made for all
users. Install Service Pack 5 on NT 3.51 and Service Pack 6a on NT 4.0 first.</p>

<h2>Portable copy</h2>
<p>The zip holds the same suite, unpacked. Extract it anywhere, including a removable
drive, and run <code>darkside.exe</code>. Keep <code>unicows.dll</code> next to it.</p>

<h2>Checking your download</h2>
<p>These are the SHA-256 checksums of the files:</p>
<pre>%(shasetup)s  %(setup)s
%(shazip)s  %(zip)s</pre>

<h2>System requirements</h2>
<table class="data">
<tr><th style="width:150px">Item</th><th>Requirement</th></tr>
<tr><td>Windows</td><td>95 OSR 2, 98 Second Edition, Me, NT 3.51 with Service Pack 5 or NT 4.0 with Service Pack 6a. Windows 2000, XP and later also work. Windows 95 before OSR 2, NT 3.51 before Service Pack 5 and the first edition of Windows 98 are untested. NT 3.5 and earlier are not supported.</td></tr>
<tr class="alt"><td>Processor</td><td>Pentium II or newer</td></tr>
<tr><td>Memory</td><td>128 MB minimum, 256 MB recommended</td></tr>
<tr class="alt"><td>Disk space</td><td>About 140 MB</td></tr>
<tr><td>Extras</td><td>Windows 95 and NT 3.51: <code>MSVCRT.DLL</code> from the Visual C++ 6.0 run-time files. Otherwise none. KernelEx is not needed and is best left off for Darkside.</td></tr>
</table>

<h2>Older builds and source code</h2>
<p>Darkside 35.0.0 and the test builds that led up to it are on <a href="%(repo)s/releases">GitHub</a>. The source
code is on <a href="%(repo)s/tree/darkside">GitHub</a>.</p>
""" % {"version": VERSION, "date": DATE, "dl": DL, "setup": SETUP, "zip": ZIP,
       "setupmb": SETUP_MB, "zipmb": ZIP_MB, "shasetup": SHA_SETUP, "shazip": SHA_ZIP,
       "repo": REPO}

RELEASES = """
<h1>Release Notes</h1>
<p>What changed in each Darkside release. Downloads for the current release are on the
<a href="download.html">download page</a>; the test builds are on
<a href="%(repo)s/releases">GitHub</a>.</p>

<h2><a name="r351">Darkside 35.1.1</a> <span class="small">December 29, 2026</span></h2>
<p>Darkside now runs on Windows 95 and Windows NT as well as on 98 and Me. The version number
now follows Pale Moon's, so add-ons made for Pale Moon 35.1 install.</p>
<h3>New</h3>
<ul class="plain">
<li><b>Windows 95 (OSR 2), Windows NT 3.51 (Service Pack 5) and Windows NT 4.0 (Service Pack 6a)</b>, contributed by GenSayer. Windows 95 and NT 3.51 need <code>MSVCRT.DLL</code> from Microsoft's Visual C++ 6.0 run-time files; setup checks for it. On NT, setup and Set as Default Browser need an administrator and apply to all users, and NT 3.51 gets a Program Manager group.</li>
<li><b>The Classic theme is the default on Windows 95 and NT 3.51</b>, where it fits the rest of the system better. Modern stays the default elsewhere.</li>
<li><b>Version 35.1.1</b>, matching Pale Moon, so add-ons that need Pale Moon 35.1 install.</li>
</ul>
<h3>Fixes</h3>
<ul class="plain">
<li><b>Rotated, slanted and mirrored text</b>, on pages and in canvas drawings, showed up as black boxes on Windows 98 and Me.</li>
<li><b>Ogg Theora video</b> could crash Darkside on Windows 98 and Me.</li>
<li>Web fonts on a page no longer scramble other text on Windows 98.</li>
<li>Text lines up with the page on displays set to a non-square DPI.</li>
<li>UXP fixes from roytam1's tree through December 24.</li>
</ul>
<h3>Changes</h3>
<ul class="plain">
<li>Darkside is now compiled for the Pentium II, so it also runs on Pentium II and Celeron processors, which lack SSE. It still uses SSE and SSE2 where the processor and Windows support them.</li>
<li>LICENSE.TXT now includes the GNU General Public License version 2.</li>
</ul>

<h2><a name="r35">Darkside 35.0.0</a> <span class="small">December 22, 2026</span></h2>
<p>The first full release of Darkside, after twenty test builds. It runs natively on
Windows 98 Second Edition and Windows Me, without KernelEx, and installs over any test build.</p>
<h3>New since test build 20</h3>
<ul class="plain">
<li><b>A Start Page</b> with DuckDuckGo search, buttons for every component, local weather, stock quotes, news headlines and Darkside news. Click Edit on a box to choose your city, stocks or news source.</li>
<li><b>News, Weather and Stocks tabs in My Sidebar</b>, as in Netscape 7. They share their settings with the Start Page.</li>
<li><b>Tools &gt; Switch Profile</b> in every Darkside window. It also fixes the same item in Mail &amp; Newsgroups and Composer, which did nothing before.</li>
<li><b>An English (US) spelling dictionary</b>, so spell checking works out of the box and the Spelling preferences list a language.</li>
<li><b>Mail &amp; Newsgroups help written for Darkside</b>: menu names and steps match the real windows, and the import pages list only what Darkside can import.</li>
<li><b>New bookmarks</b>: Lighter Web (FrogFind, 68k.news, Invidious, CNN Lite, NPR Text), Search and Reference, and Retro Computing folders.</li>
<li><b>A Darkside website</b>: the first-run welcome page, Help &gt; Release Notes and the About window now point here instead of the source repository.</li>
</ul>
<h3>Darkside at a glance</h3>
<ul class="plain">
<li>Navigator, Mail &amp; Newsgroups, Composer, Address Book and IRC Chat in one suite, laid out like Netscape 7 and Mozilla 1.4.</li>
<li>Modern, Classic and Strata themes; a customizable My Sidebar; a Download Manager; Quick Launch; a splash screen.</li>
<li>The UXP engine of Pale Moon 35 with TLS 1.3, built for Windows 9x with its own compatibility layer.</li>
</ul>

<h2><a name="test20">Test build 20</a> <span class="small">December 22, 2026</span></h2>
<h3>Windows 98 Second Edition</h3>
<ul class="plain">
<li><b>Darkside now runs on Windows 98 SE.</b> Test build 19 and earlier would not start there: they used five Windows functions that only Windows Me has, and needed DBGHELP.DLL, which Windows 98 doesn't include. Tested in a Windows 98 SE virtual machine: installer, first start, Quick Launch (including starting with Windows), Start menu shortcuts, Mail &amp; Newsgroups, Composer and secure browsing.</li>
</ul>
<h3>Changes</h3>
<ul class="plain">
<li><b>Smoothed text no longer cuts off the tops of some letters</b> (f, digits, accents).</li>
</ul>

<h2><a name="test19">Test build 19</a> <span class="small">December 22, 2026</span></h2>
<h3>New</h3>
<ul class="plain">
<li><b>My Sidebar can be customized</b>, as in Mozilla 1.4: check marks in the Tabs menu hide or show tabs, and Customize My Sidebar adds, removes and reorders them. There is a new Address Book tab.</li>
<li><b>Quick Launch in the installer</b>, and an installer welcome page written for first-time installs.</li>
<li><b>Help that matches Darkside</b>: Preferences pages describe the real panels, the Preferences window has its Help button again, and there is a new Using IRC Chat page.</li>
<li><b>Tools &gt; Password Manager &gt; Log Out</b> locks the master password again.</li>
<li>A <b>Darkside Profile Manager</b> shortcut in the Start menu.</li>
</ul>
<h3>Changes</h3>
<ul class="plain">
<li>File &gt; Exit with Quick Launch on now ends Darkside.</li>
<li>The page icon in the location bar shows a grab cursor, and the security text moved to the padlock.</li>
<li>The grab, zoom and resize cursors work.</li>
<li>Compact download alerts; grippies in the Download Manager, Manage Bookmarks and History windows.</li>
<li>Upstream UXP fixes through December 19.</li>
</ul>

<h2>Known issues</h2>
<ul class="plain">
<li>Heavy sites are slow on hardware of the 9x era.</li>
<li>Support for Windows 95 and NT 3.51 is new and has had little testing. NT 3.5 and earlier are not supported.</li>
<li>On Windows NT 4.0 with a Pentium 4 or newer, scripts run slower than on 98 or Me, because NT 4.0 doesn't support SSE2.</li>
<li>The first edition of Windows 98 is untested.</li>
</ul>
<p>More on the <a href="support.html#issues">support page</a>.</p>
""" % {"repo": REPO}

SUPPORT = """
<h1>Support</h1>
<p>Darkside has a full Help system: press <b>F1</b> or open the <b>Help</b> menu in any
Darkside window. This page covers common questions and how to report a problem.</p>

<h2><a name="faq">Frequent questions</a></h2>
<h3>Windows 95 or NT 3.51 says MSVCRT.DLL is missing</h3>
<p>Those two don't come with it. Install Microsoft's Visual C++ 6.0 run-time files
(<code>VCREDIST.EXE</code>), or copy <code>MSVCRT.DLL</code> version 5.0 or later next to
<code>darkside.exe</code>. The one on the Windows 95 CD is too old.</p>
<h3>Do I need KernelEx?</h3>
<p>No. Darkside brings its own compatibility layer. If KernelEx is installed, leave it
turned off for <code>darkside.exe</code>.</p>
<h3>Why does the first start take so long?</h3>
<p>The first start creates your profile and prepares its caches. Later starts are much
quicker, and Quick Launch makes windows open almost at once.</p>
<h3>Where is my profile?</h3>
<p>On Windows 95, 98 and Me, in <code>C:\\WINDOWS\\Application Data\\Darkside</code>; on Windows NT,
in the Application Data folder of your user profile. Darkside does not
share a profile with Pale Moon or New Moon.</p>
<h3>Can I use Pale Moon themes and add-ons?</h3>
<p>Many work. Get them from <a href="https://addons.palemoon.org/">addons.palemoon.org</a>
or through Tools &gt; Add-ons. Most themes only restyle Navigator.</p>
<h3>How do I change the weather city or the news on the Start Page?</h3>
<p>Click <b>Edit</b> on the box's title bar. Leave the city empty to have it guessed from
your Internet address. <b>Hide</b> removes a box; <b>Show hidden boxes</b> at the bottom
brings it back. The same boxes are available as News, Weather and Stocks tabs in My Sidebar
(press <b>F9</b>), and they share the same settings.</p>
<h3>Which sites work best on an old computer?</h3>
<p>Darkside's bookmarks include a Lighter Web folder: FrogFind, 68k.news, Invidious for
YouTube, CNN Lite, NPR Text and others that stay quick on modest hardware.</p>

<h2><a name="sync">Sync</a></h2>
<p>Darkside has no sync service of its own. The Sync pages in Preferences are left over
from Pale Moon and can't be used without a server you run yourself.</p>

<h2><a name="issues">Known problems</a></h2>
<ul class="plain">
<li>Heavy sites are slow on 9x-era hardware, and with 128 MB of memory much of the time goes to the swap file.</li>
<li>On Windows 98 the hang profiler can only sample the main thread.</li>
<li>Support for Windows 95 and NT 3.51 is new and has had little testing.</li>
<li>On Windows NT 4.0 with a Pentium 4 or newer, scripts run slower than on 98 or Me (NT 4.0 doesn't support SSE2).</li>
</ul>

<h2><a name="report">Reporting a problem</a></h2>
<p>Please check the known problems above and the <a href="releases.html">release notes</a>
first. Then open an issue on <a href="%(repo)s/issues">GitHub</a> with:</p>
<ul class="plain">
<li>your Windows version, processor and memory;</li>
<li>the Darkside build (Help &gt; About Darkside);</li>
<li>what you did, what you expected and what happened;</li>
<li>if Darkside crashed, the file <code>C:\\w9xcrash.txt</code>.</li>
</ul>
<p>Darkside is unofficial. Please don't ask for help with it on the Pale Moon forum.</p>

<h2><a name="community">Community</a></h2>
<p>Windows 9x users gather at <a href="https://msfn.org/board/">MSFN</a> and
<a href="https://www.vogons.org/">VOGONS</a>.</p>
""" % {"repo": REPO}

BUTTONS_LIST = [
    ("darkside-88x31.gif", 88, 31, "Darkside: get it free", "download.html"),
    ("darkside-anim-88x31.gif", 88, 31, "Darkside internet suite", "index.html"),
    ("darkside-best-88x31.gif", 88, 31, "Best viewed with Darkside", "index.html"),
    ("darkside-win9x-88x31.gif", 88, 31, "Darkside for Windows 9x and NT", "download.html"),
    ("darkside-light-88x31.gif", 88, 31, "Darkside internet suite", "index.html"),
    ("darkside-80x15.gif", 80, 15, "Darkside 35", "index.html"),
]


def buttons_html():
    rows = []
    for f, w, h, alt, target in BUTTONS_LIST:
        code = '<a href="%s%s"><img src="%sbuttons/%s" width="%d" height="%d" alt="%s"></a>' % (
            SITE, "" if target == "index.html" else target, SITE, f, w, h, alt)
        rows.append('<tr><td style="width:100px;text-align:center"><img src="buttons/%s" width="%d" height="%d" alt="%s"></td>'
                    '<td><b>%s</b> <span class="small">(%dx%d)</span><br><textarea class="code" readonly>%s</textarea></td></tr>'
                    % (f, w, h, alt, html.escape(alt), w, h, html.escape(code)))
    return '<table class="btnrow">%s</table>' % "".join(rows)


BUTTONS = """
<h1>Spread the Word</h1>
<p>Like Darkside? Put a button on your home page. Copy the HTML under a button and paste
it into your page; the image is served from this site, or save it and host it yourself.</p>
%s
<p class="small">The buttons are free to use on any site that links to Darkside.</p>
""" % buttons_html()

ABOUT = """
<h1>About Darkside</h1>
<p>Darkside began as a way to give Windows 98 and Windows Me a complete, current internet
suite: one that looks and works like the suites those systems grew up with, but can still
open today's web. Since version 35.1.1 it also runs on Windows 95 and Windows NT 3.51 and 4.0.
It is made by <b>Milo Software</b>.</p>
<p>Darkside is free software. It is built from the source code of several open projects,
listed below with thanks.</p>

<h2><a name="credits">Credits and licenses</a></h2>
<ul class="plain">
<li><b>UXP and Pale Moon</b> by Moonchild Productions: the browser engine and Navigator (Mozilla Public License 2.0).</li>
<li><b>roytam1</b>'s UXP builds, and his iceape-uxp and icedove-uxp ports, which Mail &amp; Newsgroups, the Address Book and Composer come from (MPL 2.0). These descend from <b>SeaMonkey</b>.</li>
<li><b>Ambassador</b> by Ascrod, the UXP port of <b>ChatZilla</b>, for IRC Chat (MPL 2.0), with icons from Mozilla 1.4.</li>
<li>The <b>Modern</b> theme is based on Past Modern Revisited by Lootyhoof (MPL 2.0) with images from Mozilla 1.4's Modern theme.</li>
<li>The <b>Classic</b> theme is based on XPFE-Classic for Pale Moon by FranklinDM and contributors (GPL 3) and XPFE-Classic for SeaMonkey by Exalm (MPL 2.0), with images from Mozilla 1.4's Classic theme.</li>
<li>Support for Windows 95 and Windows NT 3.51 and 4.0 by <b>GenSayer</b>.</li>
<li>Parts of the Windows 9x compatibility layer are adapted from <b>KernelEx</b> (GPL 2).</li>
<li>Mozilla 1.4 images are under the MPL 1.1, GPL 2.0 and LGPL 2.1.</li>
</ul>
<p>The full source code is on <a href="%(repo)s/tree/darkside">GitHub</a>.</p>

<h2>Trademarks</h2>
<p>Darkside is an independent project. It is not made, endorsed or supported by Netscape,
the Mozilla Foundation, Moonchild Productions, the SeaMonkey project, roytam1 or Microsoft.
Windows is a trademark of Microsoft Corporation. Other names belong to their owners.</p>

<h2>This website</h2>
<p>The pictures on this site, including the moon, are Darkside's own artwork. The
88&times;31 buttons use the Silkscreen font by Jason Kottke (SIL Open Font License).</p>
""" % {"repo": REPO}

WELCOME_SIDEBAR = ""

WELCOME = """
<h1>Welcome to Darkside</h1>
<p class="lead">Thanks for installing Darkside. Here are a few things to try first.</p>

<h2>Your Start Page</h2>
<p>Press <b>Home</b> or <b>Alt+Home</b> for the Start Page: DuckDuckGo search, your local
weather, stock quotes and news. Click <b>Edit</b> on any box to choose your city, stocks or
news source.</p>

<h2>My Sidebar</h2>
<p>Press <b>F9</b> to open My Sidebar, with Search, Bookmarks, History, News, Weather and
Stocks. Open the <b>Tabs</b> menu at its top to add the Address Book tab or rearrange them.</p>

<h2>Set up mail</h2>
<p>Click the envelope at the bottom left of the window, or press <b>Ctrl+2</b>, to open
Mail &amp; Newsgroups. The Account Wizard walks you through your first account.</p>

<h2>The lighter web</h2>
<p>Old computers do best on simple pages. Look in <b>Bookmarks &gt; Lighter Web</b> for
FrogFind, 68k.news, YouTube through Invidious and more.</p>

<h2>Quick Launch</h2>
<p>To open windows faster, turn on Quick Launch under <b>Edit &gt; Preferences &gt;
Advanced &gt; System</b>. Its icon sits by the clock.</p>

<h2>Help</h2>
<p>Press <b>F1</b> for Darkside Help, or visit the <a href="support.html">support page</a>.
News about Darkside appears on the Start Page and on <a href="index.html">this site</a>.</p>
"""


def rss():
    items = []
    from email.utils import format_datetime
    from datetime import datetime, timezone
    dates = {"December 29, 2026": datetime(2026, 12, 29, 22, 0, tzinfo=timezone.utc),
             "December 22, 2026": datetime(2026, 12, 22, 22, 0, tzinfo=timezone.utc),
             "December 18, 2026": datetime(2026, 12, 18, 14, 0, tzinfo=timezone.utc)}
    for i, (d, t, text, link) in enumerate(NEWS):
        url = link if link.startswith("http") else SITE + link
        dt = dates[d].replace(hour=22 - i)
        items.append("""  <item>
    <title>%s</title>
    <link>%s</link>
    <guid isPermaLink="false">darkside-news-%d</guid>
    <pubDate>%s</pubDate>
    <description>%s</description>
  </item>""" % (html.escape(t), html.escape(url), len(NEWS) - i, format_datetime(dt), html.escape(text)))
    return """<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0">
<channel>
  <title>Darkside News</title>
  <link>%s</link>
  <description>News about Darkside, the internet suite for Windows 95, 98, Me and NT.</description>
  <language>en-us</language>
%s
</channel>
</rss>
""" % (SITE, "\n".join(items))


def main():
    pages = [
        ("index.html", "Darkside: internet suite for Windows 95, 98, Me and NT", INDEX),
        ("features.html", "Features - Darkside", FEATURES),
        ("screenshots.html", "Screenshots - Darkside", SCREENSHOTS),
        ("download.html", "Download - Darkside", DOWNLOAD),
        ("releases.html", "Release Notes - Darkside", RELEASES),
        ("support.html", "Support - Darkside", SUPPORT),
        ("buttons.html", "Buttons - Darkside", BUTTONS),
        ("about.html", "About - Darkside", ABOUT),
        ("welcome.html", "Welcome to Darkside", WELCOME),
    ]
    for name, title, body in pages:
        with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
            f.write(page(name, title, body))
    with open(os.path.join(OUT, "news.rss"), "w", encoding="utf-8") as f:
        f.write(rss())
    with open(os.path.join(OUT, "404.html"), "w", encoding="utf-8") as f:
        f.write(page("", "Page not found - Darkside",
                     '<h1>Page not found</h1><p>That page isn\'t here. Try the <a href="%s">home page</a> '
                     'or the <a href="%sdownload.html">download page</a>.</p>' % (SITE, SITE)))
    open(os.path.join(OUT, ".nojekyll"), "w").close()


if __name__ == "__main__":
    main()
