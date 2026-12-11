# Featurebook > ESW_EsbuildWasmTad.md
Go to [Featurebook > Index](../FEATUREBOOK.md)

## TOC

* [`@Scenario` `feature_M_main()`](#feature_M_main)
* [`@Scenario` `feature_CDN_providers()`](#feature_CDN_providers)
* [`@Scenario` `feature_UBC_use_in_browser_with_cache()`](#feature_UBC_use_in_browser_with_cache)

## Scenarios

<a id="feature_M_main"></a>
<table>
<tr><td> 

`@Scenario` `feature_M_main()`<br />
</td></tr>
<tr><td>

Uses `esbuild-wasm` to bundle dependencies, from an input `package.json`.
The bundle is organized per separate files, for compatibility w/ import map.
Works in `node`, for testing purposes. The prod mode will be in browser.
Crawling files is done via "fetch from web"; not via "look in folder created by npm install";
this is to be compatible w/ browser.

We "invented" the following in `package.json`:

```json
    "vendorBundle": {
        "extraSpecifiers": ["react/jsx-runtime", "react-dom/client"]
    }
```

Intented to be used in an import map such as:

```json
"react-dom": "./vendor-bundle-esmsh/react-dom.js",
"react-dom/client": "./vendor-bundle-esmsh/react-dom/client.js"
```

We need this for code that does e.g.:

```ts
import { createRoot } from 'react-dom/client'
```

## Demo

```sh
yarn bundle-vendor-demo
yarn demo
# Go to indexBundleNodeEsmsh.html
```
</td></tr>
</table>

<a id="feature_CDN_providers"></a>
<table>
<tr><td> 

`@Scenario` `feature_CDN_providers()`<br />
</td></tr>
<tr><td>

The CDN specific part is isolated in a `CdnProvider`. Implemented: esm.sh (default), jsDelivr (its `+esm` endpoint).
One CDN per bundle: mixing them would bundle e.g. React twice.

## Demo

```sh
yarn bundle-vendor-demo
yarn demo
# Go to indexBundleNodeJsDelivr.html
```
</td></tr>
</table>

<a id="feature_UBC_use_in_browser_with_cache"></a>
<table>
<tr><td> 

`@Scenario` `feature_UBC_use_in_browser_with_cache()`<br />
</td></tr>
<tr><td>

Intended to be used as first thing that happens in `index.html` (after SW install if needed). Takes as input a path
to `package.json`. First time: makes bundle and stores in cache. Next time: use bundle from cache. As key: a hash
of input data (stuff from `package.json` & others).

During bundling, displays some UI w/ number of downloaded files.

Generates dynamically the corresponding import map. NOTE:
* Chrome allows flexible rewrite of the import map.
* Firefox doesn't. After the first ever module loaded => no more possible to update.
* Hence we adapt our code to FF. We have 2 steps. 1/ bundle if needed; and if yes => store in local storage the import map; reload. 2/ a "normal"/non module script loads this file and writes it in the DOM.

And then gives control to the page/app.

A query string of type `?rebundle` invalidates cache and forces bundle.

## Demo

```sh
yarn demo
# Go to indexBundleInBrowserAndCache.html
```
</td></tr>
</table>
