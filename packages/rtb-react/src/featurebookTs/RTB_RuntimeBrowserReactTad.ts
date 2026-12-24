import { Scenario, testedBy } from "@famiprog/dummy-tad-annotations";
import type { test_feature_BOOT, test_feature_BOOT_template_mode, test_feature_BOOT_template_source } from "../../test/RTB_RuntimeBrowserReact.test";
import type { test_feature_M_host_selection } from "../../test/ERP_EditorRuntimePart.test";
import type { test_editScreenUrl_security } from "../../test/editScreen.test";
import type { test_class_RC_wrapJsxTree, test_class_RC_wrapReactComponent } from "../../test/RadComponent.test";
import type { RadComponent } from "../RadComponent.tsx";

export class RTB_RuntimeBrowserReactTad {

    /**
     * `RuntimeBrowserReact.runEditorOrMain()` is the entry point of an app. It is designed to minimize
     * the boilerplate needed by an app.
     *
     * Convention over configuration: w/o args, imports `./src/Main.tsx` (relative to the page) and runs `main()` of its default
     * export (e.g. `export default class Main { static main() {...} }`). Can be customized (arg `runMain`).
     *
     * Editor mode: if the page is opened w/ `?editScreenFile=...` (cf. `(ERP/LC)`), then
     * `RuntimeBrowserReact.runEditorOrMain()` doesn't run `Main` at all (the app may not compile while the screen is being edited).
     * Uses `RuntimeBrowserReact.editorComponent` (by default `EditorRuntimePart`, overridable).
     * Arg `editScreensDir = false` => editor mode disabled.
     * 
     * Template mode: if `?templateId=button.Button_Basic`, then that registered template component is rendered. This is meant for the
     * `(UI_ADD)`. Templates are registered w/ `RuntimeBrowserReact.addTemplateCategory()` / `addTemplate()` (e.g. by rtb-mantine). `Main` is not
     * run either. Unknown template => an error, listing the available ones. The template is centered in the page; in an iframe, the page posts
     * its source (cf. `@keepSource`) to the host (`RuntimeTemplateSource`, cf. `runtimeToHostProtocol.ts`).
     *
     * ## Demo
     *
     * ```sh
     * yarn demo
     * # click "sample-app-react", then the links of the page (e.g. ?editScreenFile=src/DemoKeepSource.tsx&editScreenComp=DemoKeepSource,
     * # ?templateId=button.Button_Basic)
     * ```
     */
    @Scenario
    feature_BOOT() {
        testedBy<typeof test_feature_BOOT>();
        testedBy<typeof test_feature_BOOT_template_mode>();
        testedBy<typeof test_feature_BOOT_template_source>();
    }

    /**
     * Cf. `RuntimeBrowserReact.addComponentDescriptor(componentDescriptor)`.
     */
    @Scenario
    feature_PD_property_descriptors() {
        // the content of `ready`
        testedBy<typeof test_feature_M_host_selection>();
    }

    /**
     * Editor mode: `import(valueFromUrl)` would accept any URL => a link like `?editScreenFile=https://evil/x.js` or
     * `?editScreenFile=data:text/javascript,...` would run foreign code in the app's origin. So the lib builds the URL itself
     * (page URL + `editScreensDir` + path) and checks that the result is:
     * * same origin => no `https://evil/...`, `//evil/...`, `data:...`;
     * * AND under the dir => no `../`, no `/...` (the same origin may serve other apps, e.g. Live Server serves the whole workspace).
     *
     * The check is done on the parsed URL, which has already normalized `..`, `%2e%2e`, `\` => no need to validate the path itself.
     */
    @Scenario
    feature_SEC_security() {
        testedBy<typeof test_editScreenUrl_security>();
    }

    /**
     * Cf. {@link RadComponent}
     */
    @Scenario
    class_RC_RadComponent() {
        testedBy<typeof test_class_RC_wrapReactComponent>();
        testedBy<typeof test_class_RC_wrapJsxTree>();
    }

}
