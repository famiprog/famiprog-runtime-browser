// E2E on `packages/sample-app-react`
import { expect, test, type Page } from "@playwright/test";
import { ERP_EditorRuntimePartTad } from "../src/featurebookTs/ERP_EditorRuntimePartTad.ts";
import { AREA_CLASS, SCREEN_CLASS, TARGET_CLASS } from "../src/editorRuntimePart/EditorRuntimePart.tsx";
import { EDITOR_HOST_PROTOCOL, type HostToRuntimeMessage, type RuntimeLayoutEnded, type RuntimeToHostMessage } from "../src/editorRuntimePart/runtimeToHostProtocol.ts";
import { RTB_MANTINE_TEMPLATE_CATEGORIES } from "./support/rtbMantineTemplates.ts";

export let test_feature_LC_demo_links: any;
export let test_feature_LC_rad_component: any;
export let test_feature_M_moveable: any;
export let test_feature_M_illegal: any;
export let test_feature_ERR_missing_comp: any;
export let test_feature_ERR_render_error: any;
export let test_feature_M_host_selection: any;
export let test_feature_M_mode: any;
export let test_feature_M_layout_protocol: any;
export let test_feature_M_absolute_wo_size: any;

const APP = "/packages/sample-app-react/index.html";
/** The 1st load: the SW installs, maybe downloads */
const BOOT_TIMEOUT = 90_000;

/** `ready`, w/ the templates and the property descriptors of sample-app-react (cf. rtb-mantine) */
const READY = {
    protocol: EDITOR_HOST_PROTOCOL, type: "ready", templateCategories: RTB_MANTINE_TEMPLATE_CATEGORIES,
    componentDescriptors: {
        Button: {
            tag: "Button", properties: {
                variant: { enum: ["default", "filled", "gradient", "light", "outline", "subtle", "transparent", "white"], default: "filled" },
                color: { type: "string", default: "blue", editor: "color" },
                size: { type: "string", default: "sm", editor: "size" },
                radius: { type: ["string", "number"], default: "md", editor: "size" },
            },
        },
    },
};

/** The screen was loaded (the page has no title, cf. `feature_M_main`): its container, w/ something in it; no error */
async function expectScreenLoaded(page: Page) {
    await expect(page.locator(`.${SCREEN_CLASS} > *`).first()).toBeVisible({ timeout: BOOT_TIMEOUT });
    await expect(page.locator(`pre[style*="color: red"]`)).toHaveCount(0);
}

/**
 * A host page (served by the test; outside the scope of the app's SW) w/ the page of the app in an iframe, for `editScreenQuery`. Records
 * the messages of the page (`received()`)
 */
async function openInHost(page: Page, editScreenQuery: string) {
    await page.route("**/rtb-test-host.html", route => route.fulfill({
        contentType: "text/html",
        body: `<!DOCTYPE html><html><body>
            <script>
                window.received = [];
                addEventListener("message", e => e.data?.protocol === "${EDITOR_HOST_PROTOCOL}" && window.received.push(e.data));
            </script>
            <iframe src="${APP}${editScreenQuery}" style="width: 900px; height: 500px"></iframe>
        </body></html>`,
    }));
    await page.goto("/rtb-test-host.html");
    const frame = page.frameLocator("iframe");
    await expect(frame.locator(`.${SCREEN_CLASS} > *`).first()).toBeVisible({ timeout: BOOT_TIMEOUT });
    return {
        frame,
        received: () => page.evaluate(() => (window as unknown as { received: RuntimeToHostMessage[] }).received),
        sendToRuntime: (message: HostToRuntimeMessage) => page.evaluate(m => document.querySelector("iframe")!.contentWindow!.postMessage(m, "*"), message),
    };
}

/** Selecto knows shift from the key events of the iframe's document => the focus there (a click outside the area), as for a user */
async function focusFrame(page: Page) {
    const iframeBox = (await page.locator("iframe").boundingBox())!;
    await page.mouse.click(iframeBox.x + 800, iframeBox.y + 450);
}

test.describe("ERP_EditorRuntimePart", () => {

    /**
     * ## GWT
     *
     * * GIVEN the main page of `sample-app-react`, w/ the editor mode links (`MainScreen`)
     * * WHEN each link is opened
     * * THEN the screen is loaded, no error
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
     * * GIVEN `ScreenRadUi`, a subclass of `RadComponent`, in a host page; its `Button2` has no field in the class
     * * WHEN it's opened in editor mode
     * * THEN mode `radEditor`; its elements are targets, no error
     * * WHEN click on `Button2`; then on `Button1`
     * * THEN the page reports them, by name
     */
    test_feature_LC_rad_component = test("feature_LC_load_component: RadComponent", async ({ page }) => {
        new ERP_EditorRuntimePartTad().feature_LC_load_component();
        // WHEN
        const { frame, received } = await openInHost(page, "?editScreenFile=src/screens/ScreenRad.ui.tsx&editScreenComp=ScreenRadUi");
        const lastIds = async () => (await received()).filter(m => m.type === "selectionChanged").map(m => m.ids).at(-1);
        // THEN
        await expect.poll(received).toEqual([READY, { protocol: EDITOR_HOST_PROTOCOL, type: "modeChanged", mode: "radEditor" }]);
        await expect(frame.locator(`.${TARGET_CLASS}`)).toHaveText(["Button1", "Button2"]);
        await expect(frame.locator(`pre[style*="color: red"]`)).toHaveCount(0);

        for (const name of ["Button2", "Button1"]) {
            // WHEN
            await frame.locator(`.${TARGET_CLASS}`).filter({ hasText: name }).click();
            // THEN
            await expect.poll(lastIds).toEqual([name]);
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
    test_feature_M_moveable = test("feature_M_main: select, handles, drag + snap", async ({ page }) => {
        new ERP_EditorRuntimePartTad().feature_M_main();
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
     * * GIVEN a host page (served by the test; outside the scope of the app's SW) w/ `Screen2A` in an iframe. Its ids: `Button1`,
     *   `Button2`; illegal: `Button3` (twice), and an element w/o id
     * * THEN the page says `ready`
     * * WHEN the host sends `select` `Button2`; then the user shift + clicks `Button1`
     * * THEN the page reports `Button1`, `Button2` (=> the host's selection was applied; not reported back by itself)
     * * WHEN shift + click on `Button2`
     * * THEN `Button1`
     */
    test_feature_M_host_selection = test("feature_M_main: selection w/ the host, by ids", async ({ page }) => {
        new ERP_EditorRuntimePartTad().feature_M_main();
        const { frame, received, sendToRuntime } = await openInHost(page, "?editScreenFile=src/screens/Screen2.tsx&editScreenComp=default");
        const lastIds = async () => (await received()).filter(m => m.type === "selectionChanged").map(m => m.ids).at(-1);
        const target = (text: string) => frame.locator(`.${TARGET_CLASS}`).filter({ hasText: text });

        // THEN
        await expect.poll(async () => (await received()).filter(m => m.type === "ready")).toEqual([READY]);

        // WHEN
        await sendToRuntime({ protocol: EDITOR_HOST_PROTOCOL, type: "select", ids: ["Button2"] });
        await expect(frame.locator(".moveable-control.moveable-direction")).toHaveCount(8);
        await focusFrame(page);
        await target("Button1").click({ modifiers: ["Shift"] });
        // THEN
        await expect.poll(lastIds).toEqual(["Button1", "Button2"]);
        expect((await received()).filter(m => m.type === "selectionChanged")).toHaveLength(1);

        // WHEN
        // the group's area (Moveable) is over its targets, and gets the click, as for a user (it passes it to Selecto) => `force`
        await target("Button2").click({ modifiers: ["Shift"], force: true });
        // THEN
        await expect.poll(lastIds).toEqual(["Button1"]);
    });

    /**
     * ## GWT
     *
     * * GIVEN `Screen2A` in a host page; illegal: `Button3` (twice), `No id`
     * * GIVEN `Button1` selected
     * * WHEN click on `No id`; then shift + click on `Button3 a`
     * * THEN each time the page reports the attempt (=> the host shows a modal); not selected: the selection stays `Button1`
     * * WHEN the host sends `select` `Button3`
     * * THEN nothing selected (no handles)
     * * WHEN a marquee over `Button2`, `Button3 a`, `Button3 b`
     * * THEN only `Button2`
     */
    test_feature_M_illegal = test("feature_M_main: illegal elements", async ({ page }) => {
        new ERP_EditorRuntimePartTad().feature_M_main();
        const { frame, received, sendToRuntime } = await openInHost(page, "?editScreenFile=src/screens/Screen2.tsx&editScreenComp=default");
        const ofType = async <T extends RuntimeToHostMessage["type"]>(type: T) =>
            (await received()).filter((m): m is Extract<RuntimeToHostMessage, { type: T }> => m.type === type);
        const lastIds = async () => (await ofType("selectionChanged")).map(m => m.ids).at(-1);
        const target = (text: string) => frame.locator(`.${TARGET_CLASS}`).filter({ hasText: text });
        const button3 = { reason: "duplicateName", tag: "Button", name: "Button3", count: 2, index: 0 } as const;
        const noId = { reason: "noName", tag: "div", count: 1, index: 0 } as const;

        // GIVEN
        await focusFrame(page);
        await target("Button1").click();
        await expect.poll(lastIds).toEqual(["Button1"]);

        // WHEN
        await target("No id").click();
        await target("Button3 a").click({ modifiers: ["Shift"] });
        // THEN
        await expect.poll(async () => (await ofType("illegalSelectAttempt")).map(m => m.element)).toEqual([noId, button3]);
        expect((await ofType("selectionChanged")).map(m => m.ids)).toEqual([["Button1"]]);
        await expect(frame.locator(".moveable-control.moveable-direction")).toHaveCount(8);

        // WHEN
        await sendToRuntime({ protocol: EDITOR_HOST_PROTOCOL, type: "select", ids: ["Button3"] });
        // THEN
        await expect(frame.locator(".moveable-control.moveable-direction:visible")).toHaveCount(0);

        // WHEN
        const area = (await frame.locator(`.${AREA_CLASS}`).boundingBox())!;
        await page.mouse.move(area.x + 150, area.y + 90);
        await page.mouse.down();
        await page.mouse.move(area.x + 590, area.y + 10, { steps: 10 });
        await page.mouse.up();
        // THEN
        await expect.poll(lastIds).toEqual(["Button2"]);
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
     * * THEN the error is shown in the page (red), in place of the screen
     */
    test_feature_ERR_render_error = test("feature_ERR_errors_displayed: error while rendering", async ({ page }) => {
        new ERP_EditorRuntimePartTad().feature_ERR_errors_displayed();
        await page.goto(APP + "?editScreenFile=src/screens/ScreenRenderError.tsx&editScreenComp=ScreenRenderError");
        await expect(page.locator(`pre[style*="color: red"]`)).toContainText("Thrown while rendering", { timeout: BOOT_TIMEOUT });
    });

    /**
     * ## GWT
     *
     * * GIVEN a host page w/ the page of the app in an iframe
     * * WHEN a screen whose root has `style={{ position: "relative" }}` (`Screen2A`)
     * * THEN after `ready`, the page reports mode `radEditor`; the elements are targets
     * * WHEN a screen whose root doesn't (`Screen2B`)
     * * THEN mode `preview`; no targets (as is)
     * * WHEN a screen that fails while rendering (`ScreenRenderError`)
     * * THEN no mode reported (unknown; the host knew nothing either)
     */
    test_feature_M_mode = test("feature_M_main: the mode, reported to the host", async ({ page }) => {
        new ERP_EditorRuntimePartTad().feature_M_main();
        const ready = READY;

        // WHEN
        let host = await openInHost(page, "?editScreenFile=src/screens/Screen2.tsx&editScreenComp=default");
        // THEN
        await expect.poll(host.received).toEqual([ready, { protocol: EDITOR_HOST_PROTOCOL, type: "modeChanged", mode: "radEditor" }]);
        await expect(host.frame.locator(`.${TARGET_CLASS}`)).toHaveCount(5);

        // WHEN
        host = await openInHost(page, "?editScreenFile=src/screens/Screen2.tsx&editScreenComp=Screen2B");
        // THEN
        await expect.poll(host.received).toEqual([ready, { protocol: EDITOR_HOST_PROTOCOL, type: "modeChanged", mode: "preview" }]);
        await expect(host.frame.locator(`.${TARGET_CLASS}`)).toHaveCount(0);

        // WHEN
        host = await openInHost(page, "?editScreenFile=src/screens/ScreenRenderError.tsx&editScreenComp=ScreenRenderError");
        // THEN
        await expect(host.frame.locator(`pre[style*="color: red"]`)).toContainText("Thrown while rendering");
        // a mode would come right after `ready` (a microtask)
        await page.waitForTimeout(500);
        expect(await host.received()).toEqual([ready]);
    });

    /**
     * ## GWT
     *
     * * GIVEN `Screen2A` in a host page; `Button1` selected
     * * WHEN a click on it (no movement)
     * * THEN nothing reported (=> no window)
     * * WHEN it's dragged
     * * THEN `layoutStarted` (=> the host hides the window, if open), then `layoutEnded`: a move, before / after
     * * WHEN the host sends `setLayout`
     * * THEN the element has that box
     * * WHEN the host says the window is open; a key in the page
     * * THEN forwarded (`keyDown`); after the window closed: not
     */
    test_feature_M_layout_protocol = test("feature_M_main: move / resize, the protocol", async ({ page }) => {
        new ERP_EditorRuntimePartTad().feature_M_main();
        const { frame, received, sendToRuntime } = await openInHost(page, "?editScreenFile=src/screens/Screen2.tsx&editScreenComp=default");
        const layoutMessages = async () => (await received()).filter(m => m.type === "layoutStarted" || m.type === "layoutEnded");
        const button1 = frame.locator(`.${TARGET_CLASS}`).filter({ hasText: "Button1" });

        // GIVEN
        await focusFrame(page);
        await button1.click();
        await expect(frame.locator(".moveable-control.moveable-direction")).toHaveCount(8);

        // WHEN
        await button1.click({ force: true });
        // THEN
        await page.waitForTimeout(300);
        expect(await layoutMessages()).toEqual([]);

        // WHEN
        const box = (await button1.boundingBox())!;
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width / 2 + 47, box.y + box.height / 2 + 63, { steps: 10 });
        await page.mouse.up();
        // THEN
        await expect.poll(async () => (await layoutMessages()).map(m => m.type)).toEqual(["layoutStarted", "layoutEnded"]);
        const ended = (await layoutMessages())[1] as RuntimeLayoutEnded;
        expect(ended.operation).toEqual({ kind: "move", direction: [0, 0] });
        expect(ended.items.map(i => i.id)).toEqual(["Button1"]);
        const { before, after } = ended.items[0];
        expect(after.left - before.left).toBeGreaterThan(30);
        expect(after.top - before.top).toBeGreaterThan(40);
        expect([after.width, after.height]).toEqual([before.width, before.height]);

        // WHEN
        await sendToRuntime({ protocol: EDITOR_HOST_PROTOCOL, type: "setLayout", boxes: [{ id: "Button1", box: { left: 11, top: 22, width: 133, height: 44 } }] });
        // THEN
        await expect.poll(() => button1.evaluate(e => [e.style.left, e.style.top, e.style.width, e.style.height])).toEqual(["11px", "22px", "133px", "44px"]);

        // WHEN
        await sendToRuntime({ protocol: EDITOR_HOST_PROTOCOL, type: "moveResizeWindow", opened: true });
        await page.keyboard.press("Shift+ArrowLeft");
        // THEN
        await expect.poll(async () => (await received()).filter(m => m.type === "keyDown"))
            .toEqual([{ protocol: EDITOR_HOST_PROTOCOL, type: "keyDown", key: "ArrowLeft", shiftKey: true }]);

        // WHEN
        await sendToRuntime({ protocol: EDITOR_HOST_PROTOCOL, type: "moveResizeWindow", opened: false });
        await page.waitForTimeout(100);
        await page.keyboard.press("Enter");
        // THEN
        await page.waitForTimeout(300);
        expect((await received()).filter(m => m.type === "keyDown")).toHaveLength(1);
    });

    /**
     * ## GWT
     *
     * * GIVEN `Button1`: absolute, w/ only `left` / `top` (e.g. written by an `Accept` after a move; the screen reloaded)
     * * WHEN it's dragged
     * * THEN `layoutEnded`: its size before = after = its real size (a bug: w/o inline `width` / `height` => `NaN` => written as 0)
     */
    test_feature_M_absolute_wo_size = test("feature_M_main: move / resize, absolute w/o width / height", async ({ page }) => {
        new ERP_EditorRuntimePartTad().feature_M_main();
        const { frame, received } = await openInHost(page, "?editScreenFile=src/screens/Screen2.tsx&editScreenComp=default");
        const button1 = frame.locator(`.${TARGET_CLASS}`).filter({ hasText: "Button1" });
        const size = await button1.evaluate(e => {
            Object.assign((e as HTMLElement).style, { position: "absolute", left: "200px", top: "150px", width: "", height: "" });
            const r = e.getBoundingClientRect();
            return { width: Math.round(r.width), height: Math.round(r.height) };
        });
        await focusFrame(page);
        await button1.click();

        // WHEN
        const box = (await button1.boundingBox())!;
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width / 2 + 47, box.y + box.height / 2 + 63, { steps: 10 });
        await page.mouse.up();
        // THEN
        await expect.poll(async () => (await received()).filter(m => m.type === "layoutEnded")).toHaveLength(1);
        const { before, after } = ((await received()).find(m => m.type === "layoutEnded") as RuntimeLayoutEnded).items[0];
        expect(before).toEqual({ left: 200, top: 150, ...size });
        expect({ width: after.width, height: after.height }).toEqual(size);
    });
});
