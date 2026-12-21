import { Scenario, testedBy } from "@famiprog/dummy-tad-annotations";
import type { test_feature_ERR_missing_comp, test_feature_ERR_render_error, test_feature_LC_demo_links, test_feature_M_host_selection, test_feature_MODE, test_feature_MRH_illegal, test_feature_MRH_moveable, test_feature_MRW_absolute_wo_size, test_feature_MRW_protocol } from "../../test/ERP_EditorRuntimePart.test";
import type { test_loadEditScreen_comp_required } from "../../test/editScreen.test";

export class ERP_EditorRuntimePartTad {

    /**
     * Looks at query string to load the component.
     * 
     * E.g. `?editScreenFile=src/MainScreen.tsx&editScreenComp=MyComp`
     * 
     * Loads that file and that exported comp which can be:
     * * a React component/function
     * * a React component/class
     * * 🟠 TODO a `RadComponent`
     */
    @Scenario
    feature_LC_load_component() {
        testedBy<typeof test_feature_LC_demo_links>();
        testedBy<typeof test_loadEditScreen_comp_required>();
    }

    /**
     * `EditorRuntimePart` is a React class component. Maybe others will want
     * to override stuff, or maybe a certain UI lib needs additional logic. The editor doesn't make assumption on the
     * underlying lib (e.g. `mantine`, `Ant Design`, etc.).
     * 
     * There is a symbiosis between this (runtime part) and `(UI)`: the VS Code extension part. Specs marked w/ 🎛️, are such symbiotic features:
     * the source and data come from here, and it is processed/executed in the extension (web view and/or host).
     * The parent/webview uses `@famiprog/rtb-react/runtimeToHostProtocol` (not `@famiprog/rtb-react`:
     * that one brings the whole lib (React, moveable, `.tsx`)). The parent/webview then forwards to parent-parent/host.
     * 
     * 🎛️There is a new line in the header where we display stuff coming from here. We need that in the webview because
     * it has UI lib (mantine), so it can display nice components. This doesn't have any UI (just plain/ugly HTML).
     * 
     * Hence the page shows only the screen (and the errors, cf. `(ERP/ERR)`): no title. The parent is responsible for showing UI stuff. 
     * Opened directly in the browser (no parent): only the screen.
     */
    @Scenario
    feature_M_main() {
        testedBy<typeof test_feature_M_host_selection>();
    }

    /**
     * There are 2 modes:
     * * **Preview**. Use case: pretty much any React component. E.g. split screen: user edits the source file (left),
     * and he/she sees the results (right). 
     * * **RAD Editor**. Use case: provide RAD like (e.g. Delphi) dev experience. This is more opinionated. More in `(ERP/MRE)`.
     * 
     * 🎛️ 2 badges: `Preview`, `RAD Editor` and an `i` w/ info. The current mode is shown. Even if we could have compacted,
     * we want to make it clear to the user: "we have RAD features". If hidden behind an "i" w/ bla bla: discoverability is 👎.
     * 
     * 🎛️ The page sends its mode to the parent: once loaded, then at each change (e.g. the screen's code edited => the root gains / loses
     * `position: "relative"`). Mode not known yet (e.g. page loading, or a page w/o runtime part): the badges are both disabled.
     */
    @Scenario
    feature_MODE() {
        testedBy<typeof test_feature_MODE>();
    }

    /**
     * `RAD Editor` mode is active if the root is an "absolute parent": its `ReactElement` has `style={{ position: "relative", ... }}` (other keys allowed). See `(OUT/UI_M)`.
     * 
     * The editor iterates over the first level of children. It works at `ReactElement` level,
     * i.e. it calls the original function, and enriches the elements, to activate move/resize behavior.
     * 
     * Select / move / resize uses a plugin architecture (for the case we'll want to switch the underlying lib or write our own logic).
     * Current impl uses `react-moveable` & `react-selecto`.
     */
    @Scenario
    feature_MRE_mode_RAD_editor() {
    }

    /**
     * The elements (first level children) can be selected:
     * * click => select one; shift + click => add to / remove from the selection;
     * * drag on an empty zone => selection rectangle (marquee).
     * 
     * The id/name of an element = its `data-compName` prop (read on the `ReactElement`, it doesn't need to reach the DOM). It's the link w/ the
     * source / the Outline (selection, both directions). We couldn't use the `/0/1...` syntax of `(OUT)`. It's different how the tree is seen at
     * design time (by `(OUT)`) and at runtime (by this). Complex and fragile to try to match.
     * 
     * An element in an "illegal" state (no name, or duplicate name) can't be selected; the user is told why.
     *
     * <details>
     *
     * * "illegal" = no name (no `data-compName` w/ a string) or duplicate name (several elements w/ the same `data-compName`). I.e. duplicates
     * are forbidden: a name identifies exactly one element.
     * * Click (or shift + click) on an illegal element => 🎛️a modal, w/ the reason (no name / duplicate name, and how many elements share
     * it). Its glass blocks the clicks inside the page. The element doesn't get handles; the current selection stays as is.
     * * Marquee => the illegal elements are skipped (silently).
     * * Selection from the host (e.g. the Outline) => the illegal elements are skipped. The Outline marks them red (cf. `(OUT/UI_M)`).
     * * The runtime reports the click attempts to the parent (a message of the runtime ↔ host protocol). The parent shows the modal (the
     * runtime page shows no UI of its own), w/ a React component, over the iframe. 🟠TODO the component will be richer later, w/ actions.
     * </details>
     *
     * The selection has handles:
     * * drag => move;
     * * 8 handles (corners and edges) => resize.
     *
     * While moving / resizing: snap to the grid (shown in the background) and to guidelines.
     *
     * Result: absolute positioning, i.e. `position: absolute` + `left`, `top`, `width`, `height` (px).
     */
    @Scenario
    feature_MRH_move_resize_handles() {
        testedBy<typeof test_feature_MRH_moveable>();
        testedBy<typeof test_feature_MRH_illegal>();
    }

    /**
     * 🎛️A drag (that moves or resizes the selection) ends => a small moveable window appears.
     * * Placement: close to the cursor, at the right of the selection's bounding box. We use a Mantine component that knows to 
     * reposition itself to be fully in the screen.
     * 
     * Single selection:
     * 1. `X`, `Y`, `W`, `H` (px), editable (`NumberInput`: typing, or up/down in a field). A changed value is highlighted;
     * 2. next to each: the delta from before the drag; idem cf. above: `NumberInput`; editable; highlight;
     *
     * Multiple selection: the fields cf. 1/ are disabled. The window says how many components. Delta inputs are usable. 
     * 
     * Even w/ window open, the system behaves live before, accepting mouse or keyboard interaction. It's not w/ a "modal" effect. 
     * If dragging (again) then close the window. It will display again on drop. Maybe the user wants to drop at the place of the window.
     * 
     * <details>
     * 
     * While open:
     * * another drag of the same selection => cumulated in the same window (deltas from before the 1st drag);
     * * the selection changes (incl. a drag of something else) => implicit `Accept`;
     * * the page reloads (e.g. the screen's code changed) => implicit `Reject` (nothing to restore).
     * </details>
     * 
     * Multiple selection, a delta typed => applied to all. A delta that differs between the components (e.g. a group resize) => the field
     * is empty ("mixed").
     *
     * Typing / nudging don't snap to the grid (only the mouse does).
     *
     * ## Keyboard
     * 
     * If the focus is in one of the input boxed: we don't do anything. The `NumberInputs` have logic that
     * listen to the keyboard up/down to increase/decrease.
     * 
     * Else, we listen to the keyboard. Arrow keys => nudge the operation: move => `X` / `Y`;
     * resize => `W` / `H`. 1px; Shift + arrow => 10px. The action of the keys depend on what operation was
     * initially done w/ the mouse:
     * * move: arrows move
     * * resize: arrows resize
     * * if resize from an anchor from N => vertical axis = move + resize (the effect: resize upward)
     * * if resize from an anchor from W => horizontal axis = move + resize
     * * that means that if the anchor N + W (top/left) is used, both directions have move + resize
     * 
     * Each change is shown live in the page (the component moves / resizes as the user types).
     * 
     * NOTE: the focus might be: inside the iframe: hence listeners in the iframe. Or on the window/webview: hence listeners
     * there also
     * 
     * ## Buttons
     *
     * * `Accept` (or Enter) => 
     *   * the new boxes are written in the file (the `style` of each component)
     *   * save (=> the screen reloads cf. Live Server; not our code; a flicker will happen).
     * * `Reject` (or Esc) => the components go back where they were before the drag. Nothing written.
     *
     * Write to file by the extension, via `TsDocument` (cf. `(OUT/RTU)`); all the components in one edit (=> one undo).
     * After our edit, the line should look like this:
     * 
     * ```tsx
     *  <Button data-compName="myButton" style={{ position: "absolute", left: 20, top: 120, width: 120, height: 40 }}
     *      otherProp="...">My Button
     * ```
     * 
     * I.e. on first line: only tag name, `data-compName`, `style`. Everything else (including content), on next line.
     * Inside `style`, "our props" are the first.
     * 
     * ## Purpose
     * 
     * * fine tuning: typing in the fields, up/down in a field (cf. Mantine's `NumberInput`), or arrows;
     * * cancel a miss-click: click to select, but a micro drag happens. I observed this happens more often than I originally thought;
     * * we decided to always show the window, even after a mouse-only operation. This way, the user discovers from the beginning that
     * he/she can fine tune. Alternative: show this elsewhere (e.g. a permanent panel): hurts discoverability, and/or occupies a lot of
     * space when not needed. This way, we do occupy space, but only at the end of a move / resize: when fine tuning is likely needed.
     *
     * <details>
     *
     * * The page has no UI of its own (cf. `feature_M_main`) => the window is shown by the parent (the webview), over the iframe. The
     * protocol: page -> host `layoutEnded` (ids, boxes before / after, the handle used, the selection's rect and the mouse, in the page's
     * viewport: the host adds the iframe's offset), `keyDown`; host -> page `setLayout` (fine tuning, `Reject`), `moveResizeWindow`
     * (opened / closed => the page forwards the keys, or not).
     * * Placement: Mantine's `FloatingWindow` (movable, kept in the viewport while dragged). It doesn't place itself next to something =>
     * the initial position is computed by us: at the right of the selection, at the height of the mouse; no room => at its left.
     * </details>
     */
    @Scenario
    feature_MRW_move_resize_window() {
        testedBy<typeof test_feature_MRW_protocol>();
        testedBy<typeof test_feature_MRW_absolute_wo_size>();
    }

    /**
     * Errors (path outside the dir, missing extension, module w/ compile errors, missing export...) don't crash the page:
     * they are displayed (message + stack, in red) inside `editorComponent`, in place of the screen.
     * Idem for errors while rendering the component (e.g. `Button is not defined`, because not imported).
     */
    @Scenario
    feature_ERR_errors_displayed() {
        testedBy<typeof test_feature_ERR_missing_comp>();
        testedBy<typeof test_feature_ERR_render_error>();
    }
}
