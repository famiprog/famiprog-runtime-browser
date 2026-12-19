# Featurebook > ERP_EditorRuntimePartTad.md
Go to [Featurebook > Index](../FEATUREBOOK.md)

## TOC

* [`@Scenario` `feature_LC_load_component()`](#feature_LC_load_component)
* [`@Scenario` `feature_M_main()`](#feature_M_main)
* [`@Scenario` `feature_MRH_move_resize_handles()`](#feature_MRH_move_resize_handles)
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
* 🟠 TODO a `RadComponent`
</td></tr>
</table>

<a id="feature_M_main"></a>
<table>
<tr><td> 

`@Scenario` `feature_M_main()`<br />
</td></tr>
<tr><td>

The main feature of the editor is to provide RAD like (e.g. Delphi) dev experience. The editor

`EditorRuntimePart` is a React class component. Maybe others will want
to override stuff, or maybe a certain UI lib needs additional logic. The editor doesn't make assumption on the
underlying lib (e.g. `mantine`, `Ant Design`, etc.).

Select / move / resize is a plugin, for the case we'll want to switch the underlying lib or write our own logic.
The editor only knows the contract `MoveResizeLayerProps`; the implementation is set in `EditorRuntimePart.moveResizeLayer`.
The default one, `MoveableSelectoLayer`, uses `react-moveable` & `react-selecto`. At the end of a move / resize, the plugin
reports the new boxes to the editor (`onLayoutEnd()`).

The editor iterates over the first level of children. For React: it works at `ReactElement` level,
i.e. it calls the original function, and enriches the elements.
</td></tr>
</table>

<a id="feature_MRH_move_resize_handles"></a>
<table>
<tr><td> 

`@Scenario` `feature_MRH_move_resize_handles()`<br />
</td></tr>
<tr><td>

The elements (first level children) can be selected:
* click => select one; shift + click => add to / remove from the selection;
* drag on an empty zone => selection rectangle (marquee).

The selection has handles:
* drag => move;
* 8 handles (corners and edges) => resize.

While moving / resizing: snap to the grid (shown in the background) and to guidelines.

Result: absolute positioning, i.e. `position: absolute` + `left`, `top`, `width`, `height` (px).
</td></tr>
</table>

<a id="feature_ERR_errors_displayed"></a>
<table>
<tr><td> 

`@Scenario` `feature_ERR_errors_displayed()`<br />
</td></tr>
<tr><td>

Errors (path outside the dir, missing extension, module w/ compile errors, missing export...) don't crash the page:
they are displayed (message + stack, in red) inside `editorComponent`, in place of the screen.
Idem for errors while rendering the component (e.g. `Button is not defined`, because not imported).
</td></tr>
</table>
