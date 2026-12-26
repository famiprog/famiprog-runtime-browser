# Featurebook > ERP_EditorRuntimePartTad.md
Go to [Featurebook > Index](../FEATUREBOOK.md)

## TOC

* [`@Scenario` `feature_LC_load_component()`](#feature_LC_load_component)
* [`@Scenario` `feature_M_main()`](#feature_M_main)
* [`@Scenario` `feature_ERR_errors_displayed()`](#feature_ERR_errors_displayed)

## Scenarios

<a id="feature_LC_load_component"></a>
<table>
<tr><td> 

`@Scenario` `feature_LC_load_component()`<br />
</td></tr>
<tr><td>

Looks at query string to load the component.

E.g. `?editScreenFile=src/MainScreen.tsx&editScreenComp=MyComp`

Loads that file and that exported comp which can be:
* a React component/function
* a React component/class
* a subclass of `RadComponent` (the class, not an instance), e.g. `MyScreen1Ui` from `MyScreen1.ui.tsx`. It's instantiated; the JSX
  that its constructor gives to `wrapJsxTree()` is shown, w/o being wrapped. Hence:
  * a `data-compName` w/o field in the class (at normal run: an error) doesn't prevent the editing;
  * the handlers of the screen don't work in the editor.
</td></tr>
</table>

<a id="feature_M_main"></a>
<table>
<tr><td> 

`@Scenario` `feature_M_main()`<br />
</td></tr>
<tr><td>

The editor iterates over the first level of children. It works at `ReactElement` level,
i.e. it calls the original function, and enriches the elements, to activate move/resize behavior.

Select / move / resize uses a plugin architecture (for the case we'll want to switch the underlying lib or write our own logic).
Current impl uses `react-moveable` & `react-selecto`.

The spec of the features (the modes, select / move / resize, the illegal elements, the move / resize window...): in the UI editor of
the VS Code extension (`famiprog-vscode2`, `UI_UiEditorTad`), centered on the messages exchanged w/ the host (`feature_M_...()`).
The tests below: the runtime side, w/ a fake host (a test page).
</td></tr>
</table>

<a id="feature_ERR_errors_displayed"></a>
<table>
<tr><td> 

`@Scenario` `feature_ERR_errors_displayed()`<br />
</td></tr>
<tr><td>

Errors (path outside the dir, missing extension, module w/ compile errors, missing export...) don't crash the page:
they are displayed (message + stack, in red) in place of the screen, by `RuntimeBrowserReact.runEditorOrMain()` (=> `editorComponent`
is not rendered, and the host gets no `ready`), and logged in the console.
Idem for errors while rendering the component (e.g. `Button is not defined`, because not imported); but these are displayed inside
`editorComponent` (=> still mounted; the mode reported: unknown).
</td></tr>
</table>
