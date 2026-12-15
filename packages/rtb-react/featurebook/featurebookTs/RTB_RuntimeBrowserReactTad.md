# Featurebook > RTB_RuntimeBrowserReactTad.md
Go to [Featurebook > Index](../FEATUREBOOK.md)

## TOC

* [`@Scenario` `feature_BOOT()`](#feature_BOOT)
* [`@Scenario` `feature_SEC_security()`](#feature_SEC_security)

## Scenarios

<a id="feature_BOOT"></a>
<table>
<tr><td> 

`@Scenario` `feature_BOOT()`<br />
</td></tr>
<tr><td>

`RuntimeBrowserReact.runEditorOrMain()` is the entry point of an app. It is designed to minimize
the boilerplate needed by an app.

Convention over configuration: w/o args, imports `./src/Main.tsx` (relative to the page) and runs `main()` of its default
export (e.g. `export default class Main { static main() {...} }`). Can be customized (arg `runMain`).

Editor mode: if the page is opened w/ `?editScreen=<path>`, e.g. `?editScreen=src/MainScreen.tsx`, then
`RuntimeBrowserReact.runEditorOrMain()` doesn't run `Main` at all (the app may not compile while the screen is being edited).
Instead, it loads the module of the screen (the extension is mandatory), takes the export named after the file name, e.g.
`MainScreen`, and renders it as children of `RuntimeBrowserReact.editorComponent` (by default `EditorRuntimePart`, overridable),
itself inside `rootComponent`. Arg `editScreensDir = false` => editor mode disabled.

## Demo

```sh
yarn demo
# click "sample-app-react", then the links of the page (e.g. ?editScreen=src/DemoKeepSource.tsx)
```
</td></tr>
</table>

<a id="feature_SEC_security"></a>
<table>
<tr><td> 

`@Scenario` `feature_SEC_security()`<br />
</td></tr>
<tr><td>

Editor mode: `import(valueFromUrl)` would accept any URL => a link like `?editScreen=https://evil/x.js` or
`?editScreen=data:text/javascript,...` would run foreign code in the app's origin. So the lib builds the URL itself
(page URL + `editScreensDir` + path) and checks that the result is:
* same origin => no `https://evil/...`, `//evil/...`, `data:...`;
* AND under the dir => no `../`, no `/...` (the same origin may serve other apps, e.g. Live Server serves the whole workspace).

The check is done on the parsed URL, which has already normalized `..`, `%2e%2e`, `\` => no need to validate the path itself.
</td></tr>
</table>
