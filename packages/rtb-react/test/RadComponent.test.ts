// E2E on `packages/sample-app-react`: its `RadComponentDemo.tsx`, shown in the main page
import { expect, test, type Locator, type Page } from "@playwright/test";
import { RTB_RuntimeBrowserReactTad } from "../src/featurebookTs/RTB_RuntimeBrowserReactTad.ts";

export let test_class_RC_wrapReactComponent: any;
export let test_class_RC_wrapJsxTree: any;

const APP = "/packages/sample-app-react/index.html";
/** The 1st load: the SW installs, maybe downloads */
const BOOT_TIMEOUT = 90_000;

/** The `<Paper>` of `RadComponentDemo` that was created via `method` (as it says in its text) */
async function openDemo(page: Page, method: string) {
    await page.goto(APP);
    const paper = page.locator(".mantine-Paper-root", { has: page.locator("code", { hasText: method }) });
    await expect(paper).toBeVisible({ timeout: BOOT_TIMEOUT });
    return paper;
}

/** The structure and the props are the same for both ways of creating the components */
async function expectTreeRendered(paper: Locator, method: string) {
    // props of the root
    await expect(paper).toHaveAttribute("data-with-border", "true");
    await expect(paper).toHaveCSS("width", "300px");
    await expect(paper).toHaveCSS("height", "80px");
    // children, in order; the text has mixed children: string + component
    await expect(paper.locator("> *")).toHaveText([`Created via ${method}`, "Toggle color"]);
    await expect(paper.locator("> .mantine-Text-root > code")).toHaveText(method);
}

/** Mantine puts the prop `color` in a CSS variable, in the `style` of the button */
async function expectButtonColor(paper: Locator, color: string) {
    await expect(paper.getByRole("button", { name: "Toggle color" })).toHaveAttribute("style", new RegExp(`--button-bg: var\\(--mantine-color-${color}-filled\\)`));
}

test.describe("RadComponent", () => {
    test.setTimeout(120_000);

    /**
     * ## GWT
     *
     * * GIVEN `RadComponentDemo.createProgrammatically()`: a tree created w/ `wrapReactComponent()` + `addChild()`
     * * WHEN1 it is rendered
     * * THEN1 the components are shown, nested, w/ the props set in `propsValtio`
     * * WHEN2 the button is clicked, several times => its `onClick` modifies `button.propsValtio.color`
     * * THEN2 the button is re-rendered w/ the new color, each time
     */
    test_class_RC_wrapReactComponent = test("class_RC: wrapReactComponent()", async ({ page }) => {
        new RTB_RuntimeBrowserReactTad().class_RC_RadComponent();
        // WHEN1
        const paper = await openDemo(page, "wrapReactComponent()");
        // THEN1
        await expectTreeRendered(paper, "wrapReactComponent()");

        for (const color of ["green", "blue", "green"]) {
            // WHEN2
            await paper.getByRole("button").click();
            // THEN2
            await expectButtonColor(paper, color);
        }
    });

    /**
     * ## GWT
     *
     * * GIVEN `RadComponentDemo.createWithJsx()`: a tree created w/ `wrapJsxTree()`, from JSX; the button has `data-compName="button"`
     * * WHEN1 it is rendered
     * * THEN1 the components are shown, nested, w/ the props from JSX; `data-compName` doesn't arrive in the DOM
     * * WHEN2 the button is clicked, several times => its `onClick` modifies `compRefs.button.propsValtio.color`
     * * THEN2 the button is re-rendered w/ the new color, each time (=> the placeholder from `compRefs` was replaced by the actual component)
     */
    test_class_RC_wrapJsxTree = test("class_RC: wrapJsxTree()", async ({ page }) => {
        new RTB_RuntimeBrowserReactTad().class_RC_RadComponent();
        // WHEN1
        const paper = await openDemo(page, "wrapJsxTree()");
        // THEN1
        await expectTreeRendered(paper, "wrapJsxTree()");
        await expectButtonColor(paper, "teal");
        await expect(paper.locator("[data-compName]")).toHaveCount(0);

        for (const color of ["orange", "teal", "orange"]) {
            // WHEN2
            await paper.getByRole("button").click();
            // THEN2
            await expectButtonColor(paper, color);
        }
    });
});
