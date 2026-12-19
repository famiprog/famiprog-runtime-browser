import { Scenario, testedBy } from "@famiprog/dummy-tad-annotations";
import type { test_feature_BOOT } from "../../test/RTB_RuntimeBrowserReact.test";
import type { test_editScreenUrl_security } from "../../test/editScreen.test";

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
     * ## Demo
     *
     * ```sh
     * yarn demo
     * # click "sample-app-react", then the links of the page (e.g. ?editScreenFile=src/DemoKeepSource.tsx&editScreenComp=DemoKeepSource)
     * ```
     */
    @Scenario
    feature_BOOT() {
        testedBy<typeof test_feature_BOOT>();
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

}
