import { Scenario, testedBy } from "@famiprog/dummy-tad-annotations";
import type {
    test_feature_ERR_missing_comp, test_feature_ERR_render_error, test_feature_LC_demo_links, test_feature_LC_rad_component, test_feature_M_absolute_wo_size, test_feature_M_host_selection,
    test_feature_M_illegal, test_feature_M_layout_protocol, test_feature_M_mode, test_feature_M_moveable
} from "../../test/ERP_EditorRuntimePart.test";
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
     * * a subclass of `RadComponent` (the class, not an instance), e.g. `MyScreen1Ui` from `MyScreen1.ui.tsx`. It's instantiated; the JSX
     *   that its constructor gives to `wrapJsxTree()` is shown, w/o being wrapped. Hence:
     *   * a `data-compName` w/o field in the class (at normal run: an error) doesn't prevent the editing;
     *   * the handlers of the screen don't work in the editor.
     */
    @Scenario
    feature_LC_load_component() {
        testedBy<typeof test_feature_LC_demo_links>();
        testedBy<typeof test_feature_LC_rad_component>();
        testedBy<typeof test_loadEditScreen_comp_required>();
    }

    /**
     * The editor iterates over the first level of children. It works at `ReactElement` level,
     * i.e. it calls the original function, and enriches the elements, to activate move/resize behavior.
     * 
     * Select / move / resize uses a plugin architecture (for the case we'll want to switch the underlying lib or write our own logic).
     * Current impl uses `react-moveable` & `react-selecto`.
     *
     * The spec of the features (the modes, select / move / resize, the illegal elements, the move / resize window...): in the UI editor of
     * the VS Code extension (`famiprog-vscode2`, `UI_UiEditorTad`), centered on the messages exchanged w/ the host (`feature_M_...()`).
     * The tests below: the runtime side, w/ a fake host (a test page).
     */
    @Scenario
    feature_M_main() {
        testedBy<typeof test_feature_M_host_selection>();
        testedBy<typeof test_feature_M_moveable>();
        testedBy<typeof test_feature_M_illegal>();
        testedBy<typeof test_feature_M_mode>();
        testedBy<typeof test_feature_M_layout_protocol>();
        testedBy<typeof test_feature_M_absolute_wo_size>();
    }

    /**
     * Errors (path outside the dir, missing extension, module w/ compile errors, missing export...) don't crash the page:
     * they are displayed (message + stack, in red) in place of the screen, by `RuntimeBrowserReact.runEditorOrMain()` (=> `editorComponent`
     * is not rendered, and the host gets no `ready`), and logged in the console.
     * Idem for errors while rendering the component (e.g. `Button is not defined`, because not imported); but these are displayed inside
     * `editorComponent` (=> still mounted; the mode reported: unknown).
     */
    @Scenario
    feature_ERR_errors_displayed() {
        testedBy<typeof test_feature_ERR_missing_comp>();
        testedBy<typeof test_feature_ERR_render_error>();
    }
}
