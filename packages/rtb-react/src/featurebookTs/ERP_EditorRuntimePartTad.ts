import { Scenario, testedBy } from "@famiprog/dummy-tad-annotations";
import type { test_feature_ERR_missing_comp, test_feature_ERR_render_error, test_feature_LC_demo_links, test_feature_MRH_moveable } from "../../test/ERP_EditorRuntimePart.test";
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
     * The main feature of the editor is to provide RAD like (e.g. Delphi) dev experience. The editor
     *
     * `EditorRuntimePart` is a React class component. Maybe others will want
     * to override stuff, or maybe a certain UI lib needs additional logic. The editor doesn't make assumption on the
     * underlying lib (e.g. `mantine`, `Ant Design`, etc.).
     *
     * Select / move / resize is a plugin, for the case we'll want to switch the underlying lib or write our own logic.
     * The editor only knows the contract `MoveResizeLayerProps`; the implementation is set in `EditorRuntimePart.moveResizeLayer`.
     * The default one, `MoveableSelectoLayer`, uses `react-moveable` & `react-selecto`. At the end of a move / resize, the plugin
     * reports the new boxes to the editor (`onLayoutEnd()`).
     *
     * The editor iterates over the first level of children. For React: it works at `ReactElement` level,
     * i.e. it calls the original function, and enriches the elements.
     */
    @Scenario
    feature_M_main() {
    }

    /**
     * The elements (first level children) can be selected:
     * * click => select one; shift + click => add to / remove from the selection;
     * * drag on an empty zone => selection rectangle (marquee).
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
