// E2E on `packages/sample-app-react`
import { expect, test } from "@playwright/test";
import { RTB_RuntimeBrowserReactTad } from "../src/featurebookTs/RTB_RuntimeBrowserReactTad.ts";
import { SCREEN_CLASS } from "../src/editorRuntimePart/EditorRuntimePart.tsx";
import { EDITOR_HOST_PROTOCOL, type RuntimeToHostMessage } from "../src/editorRuntimePart/runtimeToHostProtocol.ts";

export let test_feature_BOOT: any;
export let test_feature_BOOT_template_mode: any;
export let test_feature_BOOT_template_source: any;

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

    /**
     * ## GWT
     *
     * * GIVEN `sample-app-react`, w/ rtb-mantine (=> its templates: `button.Button_Basic`, `button.Button_Gradient`, `button.Buttons_Variants`); its main page lists the template links
     * * WHEN1 each link of a registered template is opened
     * * THEN1 the template is shown; no editor; `Main` was not run (=> `src/Main.tsx` not requested, no "Editor mode links:")
     * * WHEN2 an unknown template (`?templateId=button.nope`)
     * * THEN2 the error is shown (red), w/ the available templates
     */
    test_feature_BOOT_template_mode = test("feature_BOOT: template mode w/ ?templateId", async ({ page }) => {
        new RTB_RuntimeBrowserReactTad().feature_BOOT();
        test.setTimeout(120_000);
        const requests: string[] = [];
        page.on("request", r => requests.push(new URL(r.url()).pathname));
        await page.goto(APP);
        const links = page.locator("li > a[href^='?templateId=']");
        await expect(links.first()).toBeVisible({ timeout: BOOT_TIMEOUT });
        const hrefs = await links.evaluateAll(as => as.map(a => a.getAttribute("href")!));
        expect(hrefs).toEqual(["?templateId=button.Button_Basic", "?templateId=button.Button_Gradient", "?templateId=button.Buttons_Variants", "?templateId=button.nope"]);

        // WHEN1
        for (const [href, text] of [["?templateId=button.Button_Basic", "Push me!"], ["?templateId=button.Button_Gradient", "Gradient button"], ["?templateId=button.Buttons_Variants", "Outline button"]]) {
            await test.step(href, async () => {
                requests.length = 0;
                await page.goto(APP + href);
                // THEN1
                await expect(page.getByRole("button", { name: text })).toBeVisible({ timeout: BOOT_TIMEOUT });
                await expect(page.locator(`.${SCREEN_CLASS}`)).toHaveCount(0);
                await expect(page.getByText("Editor mode links:")).toHaveCount(0);
                await expect(page.locator(`pre[style*="color: red"]`)).toHaveCount(0);
                expect(requests).not.toContain("/packages/sample-app-react/src/Main.tsx");
            });
        }

        // WHEN2
        await page.goto(APP + "?templateId=button.nope");
        // THEN2
        const error = page.locator(`pre[style*="color: red"]`);
        await expect(error).toContainText("Cannot find template w/ id = button.nope", { timeout: BOOT_TIMEOUT });
        await expect(error).toContainText("button.Button_Basic,button.Button_Gradient,button.Buttons_Variants");
    });

    /**
     * ## GWT
     *
     * * GIVEN a host page (served by the test) w/ `?templateId=button.Button_Basic` in an iframe
     * * WHEN the template is shown
     * * THEN the page posts `templateSource` w/ the source of the component (`@keepSource` in rtb-mantine's `ButtonExamples.tsx`)
     */
    test_feature_BOOT_template_source = test("feature_BOOT: template mode, in an iframe => posts its source", async ({ page }) => {
        new RTB_RuntimeBrowserReactTad().feature_BOOT();
        test.setTimeout(120_000);
        await page.route("**/rtb-test-host.html", route => route.fulfill({
            contentType: "text/html",
            body: `<!DOCTYPE html><html><body>
                <script>
                    window.received = [];
                    addEventListener("message", e => e.data?.protocol === "${EDITOR_HOST_PROTOCOL}" && window.received.push(e.data));
                </script>
                <iframe src="${APP}?templateId=button.Button_Basic" style="width: 300px; height: 100px"></iframe>
            </body></html>`,
        }));
        await page.goto("/rtb-test-host.html");
        // WHEN
        await expect(page.frameLocator("iframe").getByRole("button", { name: "Push me!" })).toBeVisible({ timeout: BOOT_TIMEOUT });
        // THEN
        const received = () => page.evaluate(() => (window as unknown as { received: RuntimeToHostMessage[] }).received);
        await expect.poll(received).toEqual([{
            protocol: EDITOR_HOST_PROTOCOL, type: "templateSource", templateId: "button.Button_Basic",
            source: expect.stringMatching(/^export function Button_Basic\(\) \{[\s\S]*Push me![\s\S]*\}$/),
        }]);
    });
});
