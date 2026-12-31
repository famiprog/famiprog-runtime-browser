import type { test_feature_BOOT_stale_SW, test_feature_CF_custom_format, test_feature_CF_MOD_custom_format_moddable, test_feature_KS_keep_source, test_feature_TR_transpile_TS_and_TSX } from "../../test/SW_ServiceWorker.test";
import { Scenario, testedBy } from "@famiprog/dummy-tad-annotations";

export class SW_ServiceWorkerTad {

    /**
     * At boot, verifies if SW is installed. If not: install, reload page and continue.
     * There is a mechanism to detect stale SW and recover.
     *
     * ## Stale SW: what happens and how we recover
     *
     * <details>
     * 
     * Stale SW = the page is controlled by an old version of the SW (e.g. the code of the lib changed, the browser still runs
     * the version installed at a previous visit). Symptoms: features of the new version are missing, e.g. "The service worker
     * doesn't serve .../vendor-bundle-browser/__meta.json (HTTP 404); an old SW version may be active".
     *
     * **Detection: done by the browser.** At each navigation (and at `register()`), the browser downloads `sw.js` and its
     * imports (e.g. `serviceWorker.js` of this lib), and compares them byte by byte w/ the installed version. Different
     * => it installs the new version, in the background. But the current page is already served by the old version.
     * We register w/ `updateViaCache: "none"` => the imports are also checked w/o the HTTP cache (by default only `sw.js`
     * is; e.g. w/ `max-age=3600`, a change in `serviceWorker.js` could be seen only 1h later).
     *
     * **Takeover: by us.** By default, the new version only gets "installed / waiting to activate": it waits until no tab
     * uses the old version. A reload is not enough (during a reload, the old page still exists => the tab never stops
     * using the old version). Hence `run()` (`serviceWorker.js`) calls `skipWaiting()` (activate at once) and
     * `clients.claim()` (control the open pages). So the apps' `sw.js` don't need to do this; they only call `run()`.
     *
     * **Reload: by us.** After the takeover, the open page is a mix: loaded by the old version, the next requests go to the
     * new one. Hence, on `controllerchange`, the boot (`serviceWorkerBoot.js`) reloads the page once: everything is
     * served by the new version. Not on the 1st install (no previous controller): the boot already reloads in this case.
     *
     * **Fallback**: `bootWithVendorBundle()` checks that the SW serves the vendor dir; if not (e.g. the check came before the
     * takeover) => 1 reload. If it still doesn't => the error above (e.g. the old version, still waiting: its tabs must be
     * closed, or DevTools > Application > Service workers > "skipWaiting" / "Unregister").
     *
     * We didn't implement a version handshake (the page asks the SW for its version, and replaces it if old): the browser
     * already detects the change; and the page that asks is already served by the old version, so a reload would still be
     * needed.
     * </details>
     * 
     * ## Demo *(for this and for all features from this file)*
     * 
     * ```sh
     * yarn demo
     * # the default page (index.html)
     * ```
     */
    @Scenario
    feature_BOOT() {
        // playwright: 1st visit => 1 reload; later visit => no reload. Not tested: an existing `/preview/sw.js` (VS Code preview)
        testedBy<typeof test_feature_TR_transpile_TS_and_TSX>();
        testedBy<typeof test_feature_BOOT_stale_SW>();
    }

    /**
     * Fetch of files of type `*.ts` and `*.tsx` is intercepted. The original TS(X) content is transpiled. 
     * Hence the browser can run the corresponding code.
     */
    @Scenario
    feature_TR_transpile_TS_and_TSX() {
        testedBy<typeof test_feature_TR_transpile_TS_and_TSX>();
    }

    /**
     * A request such as `...?format=moddable` can be intercepted by custom logic.
     * 
     * E.g.: 
     * 
     * ```ts
     * addCustomInterceptionForFormat("moddable", (request, url, swc) => {
     *   // may use the swc lib that is given as param
     *   // to transpile w/ other params
     *   // and/or do other stuff
     *   // returns a Response
     * });
     * ```
     */
    @Scenario
    feature_CF_custom_format() {
        testedBy<typeof test_feature_CF_custom_format>();
    }

    /**
     * `fetch("some.ts?format=moddable")` => `{ original, code, map }`, or `{ original, error }` for a syntax error. 
     * 
     * For files that are compiled for Moddable SDK to run on IoT devices.
     * Hence, other transpilation config: modern JS (`esnext`), w/ source map, and w/o
     * the additional `console.log`s. Also for `.tsx`; and for `.js`, to find its syntax errors.
     * 
     * W/ `POST`: transpiles the text sent by the page, instead of a file from the server. E.g. for a file from a local folder, chosen by the user.
     * 
     * In theory this is not a concern of this lib. The apps of type "moddable" should customize cf. `(CF)`. But for this,
     * they'd need to do it at SW level `sw.js`, which would complicate the generation mechanic. 
     */
    @Scenario
    feature_CF_MOD_custom_format_moddable() {
        testedBy<typeof test_feature_CF_MOD_custom_format_moddable>();
    }

    /**
     * Use a comment on top of a top-level function / class (or method of a top level class), e.g.:
     * 
     * ```ts
     * import ...;
     * 
     * // @keepSource
     * function myFunction() { ... }
     * 
     * // @keepSource
     * const myArrow = () => { ... };
     * 
     * // class level => keeps source of the class; not methods!
     * // @keepSource
     * class MyClass {
     *  myMethod() { ... }
     * }
     * 
     * class MyOtherClass {
     * 
     * /**
     *   * Multiline comment also possible. This keeps the individual method.
     *   * Class level & method level can be used together.
     *   *
     *   * @keepSource
     *   *\/ 
     *  myMethod() { ... }
     * }
     * ```
     * 
     * Or use a directive, e.g. `someFile.ts` => all its top-level functions / classes / their methods individually:
     * ```ts
     * "@keepSource"
     * 
     * function myFunction() { ... }
     * ...
     * 
     * ```
     * 
     * Methods: `sourceOf(MyClass.prototype.myMethod)`, `sourceOf(MyClass.myStaticMethod)`. Not supported: the constructor
     * (`sourceOf(MyClass)`: the whole class), getters / setters, `#private` methods, arrow function properties
     * (`m = () => ...`: created per instance), TS overload signatures (only the implementation).
     * 
     * Via the above, the transpilation adds to those functions (nop for unmarked functions/files): the source code & other stuff. Use w/:
     * `sourceOf(fn)` => `{ url, line, text, imports }`. E.g. to show the code of an example next to its rendering.
     * 
     * `imports`: all the import statements of the file (not only those used by `fn`); 1 string per file, shared by all
     * its marked functions.
     * 
     * `fn.toString()` can't: it returns the transpiled code.
     */
    @Scenario
    feature_KS_keep_source() {
        testedBy<typeof test_feature_KS_keep_source>();
    }
}
