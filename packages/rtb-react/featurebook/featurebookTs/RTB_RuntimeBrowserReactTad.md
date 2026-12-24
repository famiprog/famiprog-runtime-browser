# Featurebook > RTB_RuntimeBrowserReactTad.md
Go to [Featurebook > Index](../FEATUREBOOK.md)

## TOC

* [`@Scenario` `feature_BOOT()`](#feature_BOOT)
* [`@Scenario` `feature_PD_property_descriptors()`](#feature_PD_property_descriptors)
* [`@Scenario` `feature_SEC_security()`](#feature_SEC_security)
* [`@Scenario` `class_RC_RadComponent()`](#class_RC_RadComponent)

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

Editor mode: if the page is opened w/ `?editScreenFile=...` (cf. `(ERP/LC)`), then
`RuntimeBrowserReact.runEditorOrMain()` doesn't run `Main` at all (the app may not compile while the screen is being edited).
Uses `RuntimeBrowserReact.editorComponent` (by default `EditorRuntimePart`, overridable).
Arg `editScreensDir = false` => editor mode disabled.

Template mode: if `?templateId=button.Button_Basic`, then that registered template component is rendered. This is meant for the
`(UI_ADD)`. Templates are registered w/ `RuntimeBrowserReact.addTemplateCategory()` / `addTemplate()` (e.g. by rtb-mantine). `Main` is not
run either. Unknown template => an error, listing the available ones. The template is centered in the page; in an iframe, the page posts
its source (cf. `@keepSource`) to the host (`RuntimeTemplateSource`, cf. `runtimeToHostProtocol.ts`).

## Demo

```sh
yarn demo
# click "sample-app-react", then the links of the page (e.g. ?editScreenFile=src/DemoKeepSource.tsx&editScreenComp=DemoKeepSource,
# ?templateId=button.Button_Basic)
```
</td></tr>
</table>

<a id="feature_PD_property_descriptors"></a>
<table>
<tr><td> 

`@Scenario` `feature_PD_property_descriptors()`<br />
</td></tr>
<tr><td>

Cf. `RuntimeBrowserReact.addComponentDescriptor(componentDescriptor)`.
</td></tr>
</table>

<a id="feature_SEC_security"></a>
<table>
<tr><td> 

`@Scenario` `feature_SEC_security()`<br />
</td></tr>
<tr><td>

Editor mode: `import(valueFromUrl)` would accept any URL => a link like `?editScreenFile=https://evil/x.js` or
`?editScreenFile=data:text/javascript,...` would run foreign code in the app's origin. So the lib builds the URL itself
(page URL + `editScreensDir` + path) and checks that the result is:
* same origin => no `https://evil/...`, `//evil/...`, `data:...`;
* AND under the dir => no `../`, no `/...` (the same origin may serve other apps, e.g. Live Server serves the whole workspace).

The check is done on the parsed URL, which has already normalized `..`, `%2e%2e`, `\` => no need to validate the path itself.
</td></tr>
</table>

<a id="class_RC_RadComponent"></a>
<table>
<tr><td> 

`@Scenario` `class_RC_RadComponent()`<br />
</td></tr>
<tr><td>

Cf. {@link RadComponent}
</td></tr>
</table>
