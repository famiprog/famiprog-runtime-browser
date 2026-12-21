// E2E on `packages/sample-app-react`
import { expect, test } from "@playwright/test";
import { RTB_RuntimeBrowserReactTad } from "../src/featurebookTs/RTB_RuntimeBrowserReactTad.ts";
import { SCREEN_CLASS } from "../src/editorRuntimePart/EditorRuntimePart.tsx";

export let test_feature_BOOT: any;

const APP = "/packages/sample-app-react/index.html";
/** The 1st load: the SW installs, maybe downloads */
const BOOT_TIMEOUT = 90_000;

test.describe("RTB_RuntimeBrowserReact", () => {

    /**
     * ## GWT
     *
     * * GIVEN `sample-app-react`: its index.html calls `runEditorOrMain()` w/o args; its `src/Main.tsx` renders `MainScreen`
     * * WHEN1 the page is opened w/o params
     * * THEN1 `Main` ran (convention: `./src/Main.tsx` => `main()` of the default export) => `MainScreen` is shown, no editor
     * * WHEN2 the page is opened in editor mode (`?editScreenFile=...`)
     * * THEN2 the editor (`EditorRuntimePart`) shows the screen
     * * THEN3 `Main` was not run, not even loaded => `src/Main.tsx` was not requested, `MainScreen` is not shown
     */
    test_feature_BOOT = test("feature_BOOT: Main w/o params; only the editor w/ ?editScreenFile", async ({ page }) => {
        new RTB_RuntimeBrowserReactTad().feature_BOOT();
        test.setTimeout(120_000);
        const requests: string[] = [];
        page.on("request", r => requests.push(new URL(r.url()).pathname));

        // WHEN1
        await page.goto(APP);
        // THEN1
        await expect(page.getByText("Editor mode links:")).toBeVisible({ timeout: BOOT_TIMEOUT });
        await expect(page.locator(`.${SCREEN_CLASS}`)).toHaveCount(0);
        // => THEN3 is meaningful: the request of Main.tsx is seen
        expect(requests).toContain("/packages/sample-app-react/src/Main.tsx");

        // WHEN2
        requests.length = 0;
        await page.goto(APP + "?editScreenFile=src/screens/Screen1.tsx&editScreenComp=Screen1");
        // THEN2
        await expect(page.locator(`.${SCREEN_CLASS}`).getByText("Remember me")).toBeVisible({ timeout: BOOT_TIMEOUT });
        // THEN3
        await expect(page.getByText("Editor mode links:")).toHaveCount(0);
        expect(requests).toContain("/packages/sample-app-react/src/screens/Screen1.tsx");
        expect(requests).not.toContain("/packages/sample-app-react/src/Main.tsx");
    });
});
