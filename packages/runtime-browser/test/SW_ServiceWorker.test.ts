import { expect, test } from "@playwright/test";
import { SW_ServiceWorkerTad } from "../src/featurebookTs/SW_ServiceWorkerTad";
import { expectHelloWorld, firstPageErrorOf } from "./testUtils";

export let test_feature_TR_transpile_TS_and_TSX: any;
export let test_feature_BOOT_stale_SW: any;
export let test_feature_KS_keep_source: any;

test.describe("SW_ServiceWorker", () => {

    /**
     * ## GWT
     *
     * * GIVEN `demo/`: `index.html` boots the SW, then imports `App.tsx`, which imports `hello.ts`. The SW is not installed yet (new browser context)
     * * WHEN1 `demo/` is opened (1st visit)
     * * THEN1 the page shows "Hello world!", computed by `hello.ts` and rendered by `App.tsx` => both were transpiled and ran
     * * THEN2 `hello.ts` printed "Hello world!" in the console
     * * THEN3 (BOOT) the SW was installed => the page was reloaded once (2 navigations), and now the SW controls it
     * ---
     * * WHEN4 the page fetches `App.tsx` (i.e. via the SW)
     * * THEN4 it receives JavaScript: content type `application/javascript`, w/o TS types
     * ---
     * * WHEN5 the page is reloaded (later visit: the SW is already installed)
     * * THEN5 the page shows "Hello world!" again
     * * THEN6 (BOOT) w/o an additional reload: only the navigation of WHEN5
     */
    test_feature_TR_transpile_TS_and_TSX = test("feature_TR_transpile_TS_and_TSX", { tag: "@webkit" }, async ({ page }) => {
        new SW_ServiceWorkerTad().feature_TR_transpile_TS_and_TSX();
        new SW_ServiceWorkerTad().feature_BOOT();
        const consoleMessages: string[] = [];
        page.on("console", msg => consoleMessages.push(msg.text()));
        let navigations = 0;
        page.on("framenavigated", frame => { if (frame === page.mainFrame()) navigations++; });
        const firstPageError = firstPageErrorOf(page);

        // WHEN1
        await page.goto("/packages/runtime-browser/demo/");

        // THEN1
        await expectHelloWorld(page, firstPageError);
        // THEN2
        expect(consoleMessages).toContain("Hello world!");
        // THEN3
        expect(navigations).toBe(2);
        expect(await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toMatch(/\/demo\/sw\.js$/);

        // WHEN4
        const response = await page.evaluate(async () => {
            const r = await fetch("./src/App.tsx");
            return { contentType: r.headers.get("Content-Type"), text: await r.text() };
        });
        // THEN4
        expect(response.contentType).toBe("application/javascript");
        expect(response.text).not.toContain("interface CounterProps");
        expect(response.text).not.toContain("step?: number");

        // WHEN5
        await page.reload();

        // THEN5
        await expectHelloWorld(page, firstPageError);
        // THEN6
        expect(navigations).toBe(3);
    });

    /**
     * ## GWT
     *
     * * GIVEN `demo/`, and an old version of its SW: it doesn't transpile, and doesn't take over (no `skipWaiting()`)
     *   (served instead of `demo/sw.js` by the test). The page was opened => the old SW was installed and controls the page
     *   => `App.tsx` doesn't run (not transpiled)
     * * WHEN `demo/sw.js` is the current version again (as after a deploy), and the page is reloaded
     * * THEN1 the browser detects the change (the page is still served by the old SW), installs the new version, which takes
     *   over at once => the page reloads by itself: "new SW version => reload" (2 navigations: the reload + this one)
     * * THEN2 the page shows "Hello world!" => served by the new version (it transpiles); the user did nothing
     */
    test_feature_BOOT_stale_SW = test("feature_BOOT: stale SW => the new version takes over, the page reloads", { tag: "@webkit" }, async ({ page, context }) => {
        new SW_ServiceWorkerTad().feature_BOOT();
        const consoleMessages: string[] = [];
        page.on("console", msg => consoleMessages.push(msg.text()));
        let navigations = 0;
        page.on("framenavigated", frame => { if (frame === page.mainFrame()) navigations++; });
        const OLD_SW = "// old version: no fetch handler (=> no transpiling), no skipWaiting()\nconsole.log('old SW');";
        await context.route("**/demo/sw.js", route => route.fulfill({ contentType: "application/javascript", body: OLD_SW }));
        // GIVEN
        await page.goto("/packages/runtime-browser/demo/");
        await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
        await expect(page.getByTestId("hello")).toHaveCount(0);

        // WHEN
        await context.unroute("**/demo/sw.js");
        consoleMessages.length = 0;
        navigations = 0;
        await page.reload();

        // THEN2 (1st: waits until done)
        await expect(page.getByTestId("hello")).toHaveText("Hello world!", { timeout: 30_000 });
        // THEN1
        expect(consoleMessages).toContain("serviceWorkerBoot: new SW version => reload");
        expect(navigations).toBe(2);
    });

    /**
     * ## GWT
     *
     * * GIVEN `demo/`, served by the local SW:
     *   * `src/hello.ts`: the directive `"@keepSource"` at its top (after comments) => the whole file;
     *   * `src/App.tsx`: only `Counter` is marked, by a comment `/** @keepSource ... *\/` before it (w/ non-ASCII text);
     *   * `src/keepSourceClasses.ts`: a marked class; methods marked individually (instance, static, a getter)
     * * WHEN the page is opened
     * * THEN1 (per function) the page shows the original source of `Counter` (TS types, the comment inside; w/o the marker comment), its location,
     *   and the imports of its file
     * * WHEN2 the page imports these files (the instances already loaded, or loaded now), and calls `sourceOf()` on their exports / methods
     * * THEN2 (whole file) the functions, the class and its methods of `hello.ts` have their source, w/ URL and line; not:
     *   the other exports (a string), the getter
     * * THEN3 (per function) the unmarked `App` doesn't
     * * THEN4 (class / method level) a marked class: the class, not its methods; methods marked individually (instance,
     *   static): the method, not the class nor the other methods; a marked getter: nothing
     */
    test_feature_KS_keep_source = test("feature_KS_keep_source", async ({ page }) => {
        new SW_ServiceWorkerTad().feature_KS_keep_source();
        const firstPageError = firstPageErrorOf(page);

        // WHEN
        await page.goto("/packages/runtime-browser/demo/");
        await expectHelloWorld(page, firstPageError);

        // THEN1
        await expect(page.getByTestId("counter-source")).toHaveText(/^function Counter\(\{ label, step = 1 \}: CounterProps\) \{\r?\n    \/\/ This comment will be seen in the browser\r?\n    const \[count, setCount\] = useState<number>\(0\);[\s\S]*\n\}$/);
        await expect(page.getByTestId("counter-source-location")).toHaveText(/\/demo\/src\/App\.tsx:12$/);
        await expect(page.getByTestId("counter-source-imports")).toHaveText(/^import \{ StrictMode, useState \} from 'react'\r?\nimport \{ createRoot \} from 'react-dom\/client'\r?\nimport \{ sourceOf \} from '\.\.\/\.\.\/src\/serviceWorker\/keepSource\.js'\r?\nimport \{ DEFAULT_NAME, hello \} from '\.\/hello\.ts'$/);

        // WHEN2
        const result = await page.evaluate(async () => {
            const { sourceOf } = await import("/packages/runtime-browser/src/serviceWorker/keepSource.js" as string);
            const hello = await import("/packages/runtime-browser/demo/src/hello.ts" as string);
            const app = await import("/packages/runtime-browser/demo/src/App.tsx" as string);
            const classes = await import("/packages/runtime-browser/demo/src/keepSourceClasses.ts" as string);
            // the text is the file as served; w/ CRLF if checked out so (e.g. Windows)
            const src = (fn: any) => {
                const source = sourceOf(fn);
                return source ? { ...source, text: source.text.replaceAll("\r\n", "\n") } : null;
            };
            const getter = (cls: any, name: string) => Object.getOwnPropertyDescriptor(cls.prototype, name)!.get;
            return {
                hello: Object.fromEntries(Object.entries(hello).map(([k, v]) => [k, src(v)])),
                helloMethods: {
                    greet: src(hello.Greeter.prototype.greet),
                    create: src(hello.Greeter.create),
                    upperName: src(getter(hello.Greeter, "upperName")),
                },
                app: Object.fromEntries(Object.entries(app).map(([k, v]) => [k, src(v)])),
                classes: {
                    MarkedClass: src(classes.MarkedClass),
                    "MarkedClass.notMarked": src(classes.MarkedClass.prototype.notMarked),
                    ClassWithMarkedMethods: src(classes.ClassWithMarkedMethods),
                    "ClassWithMarkedMethods.marked": src(classes.ClassWithMarkedMethods.prototype.marked),
                    "ClassWithMarkedMethods.staticMarked": src(classes.ClassWithMarkedMethods.staticMarked),
                    "ClassWithMarkedMethods.notMarked": src(classes.ClassWithMarkedMethods.prototype.notMarked),
                    "ClassWithMarkedMethods.value": src(getter(classes.ClassWithMarkedMethods, "value")),
                },
            };
        });

        const url = expect.stringMatching(/\/demo\/src\/hello\.ts$/);
        // THEN2
        expect(result.hello).toEqual({
            DEFAULT_NAME: null,
            hello: { url, line: 8, text: "export function hello(name: string): string {\n    const message: string = `Hello ${name}!`;\n    console.log(message);\n    return message;\n}", imports: "" },
            shout: { url, line: 14, text: "export const shout = (name: string): string => hello(name).toUpperCase();", imports: "" },
            Greeter: { url, line: 16, text: expect.stringMatching(/^export class Greeter \{\n[\s\S]*\n\}$/), imports: "" },
        });
        expect(result.helloMethods).toEqual({
            greet: { url, line: 19, text: "greet(): string {\n        return hello(this.name);\n    }", imports: "" },
            create: { url, line: 23, text: "static create(): Greeter {\n        return new Greeter(DEFAULT_NAME);\n    }", imports: "" },
            upperName: null,
        });
        // THEN3
        expect(result.app).toEqual({ default: null });
        // THEN4
        const classesUrl = expect.stringMatching(/\/demo\/src\/keepSourceClasses\.ts$/);
        expect(result.classes).toEqual({
            MarkedClass: { url: classesUrl, line: 5, text: "export class MarkedClass {\n    notMarked(): number {\n        return 1;\n    }\n}", imports: "" },
            "MarkedClass.notMarked": null,
            ClassWithMarkedMethods: null,
            "ClassWithMarkedMethods.marked": { url: classesUrl, line: 17, text: "marked(): string {\n        return \"marked\";\n    }", imports: "" },
            "ClassWithMarkedMethods.staticMarked": { url: classesUrl, line: 22, text: "static staticMarked(): string {\n        return \"static\";\n    }", imports: "" },
            "ClassWithMarkedMethods.notMarked": null,
            "ClassWithMarkedMethods.value": null,
        });
    });
});
