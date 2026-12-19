// E2E on `packages/sample-app-react`
import { expect, test, type Page } from "@playwright/test";
import { ERP_EditorRuntimePartTad } from "../src/featurebookTs/ERP_EditorRuntimePartTad.ts";
import { AREA_CLASS, TARGET_CLASS } from "../src/editorRuntimePart/EditorRuntimePart.tsx";

export let test_feature_LC_demo_links: any;
export let test_feature_MRH_moveable: any;
export let test_feature_ERR_missing_comp: any;
export let test_feature_ERR_render_error: any;

const APP = "/packages/sample-app-react/index.html";
/** The 1st load: the SW installs, maybe downloads */
const BOOT_TIMEOUT = 90_000;

/** The screen was loaded and enriched: the header names the export; no error; at least one target */
async function expectScreenLoaded(page: Page) {
    await expect(page.getByText(/^Editing component \S+ from /)).toBeVisible({ timeout: BOOT_TIMEOUT });
    await expect(page.getByText("Editing component ? from")).toHaveCount(0);
    await expect(page.locator(`pre[style*="color: red"]`)).toHaveCount(0);
    await expect(page.locator(`.${AREA_CLASS} > .${TARGET_CLASS}`).first()).toBeVisible();
}

test.describe("ERP_EditorRuntimePart", () => {

    /**
     * ## GWT
     *
     * * GIVEN the main page of `sample-app-react`, w/ the editor mode links (`MainScreen`)
     * * WHEN each link is opened
     * * THEN the screen is loaded => the header names the export, no error, the root element has targets
     */
    test_feature_LC_demo_links = test("feature_LC_load_component: all the demo links", async ({ page }) => {
        new ERP_EditorRuntimePartTad().feature_LC_load_component();
        test.setTimeout(180_000);
        await page.goto(APP);
        const links = page.locator("li > a[href^='?editScreenFile=']");
        await expect(links.first()).toBeVisible({ timeout: BOOT_TIMEOUT });
        const hrefs = await links.evaluateAll(as => as.map(a => a.getAttribute("href")!));
        expect(hrefs.length).toBeGreaterThan(0);
        for (const href of hrefs) {
            await test.step(href, async () => {
                await page.goto(APP + href);
                await expectScreenLoaded(page);
            });
        }
    });

    /**
     * ## GWT
     *
     * * GIVEN `Screen1` in editor mode
     * * WHEN a click on "A div"
     * * THEN it's selected: the 8 resize handles of `react-moveable`
     * * WHEN it's dragged (by 23, 141 => 343, 161), to a zone w/o other elements nearby (they are guidelines too => would snap there)
     * * THEN it moved, snapped to the grid (10px) => 340, 160
     */
    test_feature_MRH_moveable = test("feature_MRH_move_resize_handles: select, handles, drag + snap", async ({ page }) => {
        new ERP_EditorRuntimePartTad().feature_MRH_move_resize_handles();
        await page.goto(APP + "?editScreenFile=src/screens/Screen1.tsx&editScreenComp=Screen1");
        await expectScreenLoaded(page);
        const div = page.locator(`.${TARGET_CLASS}`).filter({ hasText: "A div" });

        // WHEN
        await div.click();
        // THEN
        await expect(page.locator(".moveable-control.moveable-direction")).toHaveCount(8);

        // WHEN
        const box = (await div.boundingBox())!;
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width / 2 + 23, box.y + box.height / 2 + 141, { steps: 10 });
        await page.mouse.up();
        // THEN
        const after = await div.evaluate(e => ({ left: parseFloat(e.style.left), top: parseFloat(e.style.top) }));
        expect(after).toEqual({ left: 340, top: 160 });
    });

    /**
     * ## GWT
     *
     * * WHEN `editScreenComp` names an export that doesn't exist
     * * THEN the error is shown in the page (red), in place of the screen
     */
    test_feature_ERR_missing_comp = test("feature_ERR_errors_displayed: missing comp", async ({ page }) => {
        new ERP_EditorRuntimePartTad().feature_ERR_errors_displayed();
        await page.goto(APP + "?editScreenFile=src/screens/Screen2.tsx&editScreenComp=Nope");
        await expect(page.locator(`pre[style*="color: red"]`)).toContainText(`doesn't export "Nope"`, { timeout: BOOT_TIMEOUT });
    });

    /**
     * ## GWT
     *
     * * GIVEN a component that loads, but throws while rendering (`ScreenRenderError`, a fixture for this test)
     * * WHEN it's opened in editor mode
     * * THEN the error is shown in the page (red), in place of the screen; the header is still there
     */
    test_feature_ERR_render_error = test("feature_ERR_errors_displayed: error while rendering", async ({ page }) => {
        new ERP_EditorRuntimePartTad().feature_ERR_errors_displayed();
        await page.goto(APP + "?editScreenFile=src/screens/ScreenRenderError.tsx&editScreenComp=ScreenRenderError");
        await expect(page.locator(`pre[style*="color: red"]`)).toContainText("Thrown while rendering", { timeout: BOOT_TIMEOUT });
        await expect(page.getByText("Editing component ScreenRenderError from")).toBeVisible();
    });
});
