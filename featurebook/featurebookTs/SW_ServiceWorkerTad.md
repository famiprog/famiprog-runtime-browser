# Featurebook > SW_ServiceWorkerTad.md
Go to [Featurebook > Index](../FEATUREBOOK.md)

## TOC

* [`@Scenario` `feature_BOOT()`](#feature_BOOT)
* [`@Scenario` `feature_TR_transpile_TS_and_TSX()`](#feature_TR_transpile_TS_and_TSX)

## Scenarios

<a id="feature_BOOT"></a>
<table>
<tr><td> 

`@Scenario` `feature_BOOT()`<br />
</td></tr>
<tr><td>

At boot, verifies if SW is installed. If not: install, reload page and continue.
There is a mechanism to detect stale SW and recover.

## Stale SW: what happens and how we recover

<details>

Stale SW = the page is controlled by an old version of the SW (e.g. the code of the lib changed, the browser still runs
the version installed at a previous visit). Symptoms: features of the new version are missing, e.g. "The service worker
doesn't serve .../vendor-bundle-browser/__meta.json (HTTP 404); an old SW version may be active".

**Detection: done by the browser.** At each navigation (and at `register()`), the browser downloads `sw.js` and its
imports (e.g. `serviceWorker.js` of this lib), and compares them byte by byte w/ the installed version. Different
=> it installs the new version, in the background. But the current page is already served by the old version.
We register w/ `updateViaCache: "none"` => the imports are also checked w/o the HTTP cache (by default only `sw.js`
is; e.g. w/ `max-age=3600`, a change in `serviceWorker.js` could be seen only 1h later).

**Takeover: by us.** By default, the new version only gets "installed / waiting to activate": it waits until no tab
uses the old version. A reload is not enough (during a reload, the old page still exists => the tab never stops
using the old version). Hence `run()` (`serviceWorker.js`) calls `skipWaiting()` (activate at once) and
`clients.claim()` (control the open pages). So the apps' `sw.js` don't need to do this; they only call `run()`.

**Reload: by us.** After the takeover, the open page is a mix: loaded by the old version, the next requests go to the
new one. Hence, on `controllerchange`, the boot (`serviceWorkerBoot.js`) reloads the page once: everything is
served by the new version. Not on the 1st install (no previous controller): the boot already reloads in this case.

**Fallback**: `bootWithVendorBundle()` checks that the SW serves the vendor dir; if not (e.g. the check came before the
takeover) => 1 reload. If it still doesn't => the error above (e.g. the old version, still waiting: its tabs must be
closed, or DevTools > Application > Service workers > "skipWaiting" / "Unregister").

We didn't implement a version handshake (the page asks the SW for its version, and replaces it if old): the browser
already detects the change; and the page that asks is already served by the old version, so a reload would still be
needed.
</details>

## Demo

```sh
yarn demo
# the default page (index.html)
```
</td></tr>
</table>

<a id="feature_TR_transpile_TS_and_TSX"></a>
<table>
<tr><td> 

`@Scenario` `feature_TR_transpile_TS_and_TSX()`<br />
</td></tr>
<tr><td>

Fetch of files of type `*.ts` and `*.tsx` is intercepted. The original TS(X) content is transpiled. 
Hence the browser can run the corresponding code.

## Demo

```sh
yarn demo
# the default page (index.html)
```
</td></tr>
</table>
