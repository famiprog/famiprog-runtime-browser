import type { ComponentType } from "react";

// No dependency on react-dom / the editor => also usable (and unit tested) in Node.
//
// Editor mode: `?editScreenFile=<path>&editScreenComp=<export>` in the page URL, e.g. `?editScreenFile=src/MainScreen.tsx&editScreenComp=MainScreen`
// => the lib loads `<editScreensDir><path>` (default dir: "./", relative to the page; the extension is mandatory), takes that export (cf.
// `(ERP/LC)`; mandatory: the editor always knows the component) and gives it to `editorComponent`, which renders it. `Main` is not run at all (the app may not compile while the screen is being edited).
//
// Security: `import(valueFromUrl)` would accept any URL => a link like `?editScreenFile=https://evil/x.js` or
// `?editScreenFile=data:text/javascript,...` would run foreign code in the app's origin. So the lib builds the URL itself
// (page URL + editScreensDir + path) and checks the result is same origin (=> no "https://evil/...", "//evil/...", "data:...")
// AND under the dir (=> no "../", no "/..."; the same origin may serve other apps, e.g. Live Server serves the whole workspace).
// The check is done on the parsed URL, which has already normalized "..", "%2e%2e", "\" => no need to validate the path itself.

/**
 * `screen` or `error`. `id`: the path from the URL, e.g. "src/MainScreen.tsx". `exportName`: the export of the screen, e.g. "default",
 * "MainScreen"; known only if found
 */
export type EditScreen =
    | { id: string; exportName: string; screen: ComponentType; error?: undefined }
    | { id: string; exportName?: string; screen?: undefined; error: Error };

export const EDIT_SCREEN_FILE_PARAM = "editScreenFile";
export const EDIT_SCREEN_COMP_PARAM = "editScreenComp";
export const DEFAULT_EDIT_SCREENS_DIR = "./";

/** E.g. "the-house/MainScreen.tsx" => "MainScreen" */
function fileNameWithoutExtension(path: string) {
    const fileName = path.split("/").pop()!;
    const dot = fileName.lastIndexOf(".");
    return dot > 0 ? fileName.slice(0, dot) : fileName;
}

/** Throws if the file has no extension, or if the result is not same origin, or not under the dir. `dir` and `pageUrl`: like "./" and `document.baseURI` */
export function editScreenUrl(path: string, dir = DEFAULT_EDIT_SCREENS_DIR, pageUrl = document.baseURI): URL {
    const dirUrl = new URL(dir.endsWith("/") ? dir : dir + "/", pageUrl);
    if (fileNameWithoutExtension(path) === path.split("/").pop()) {
        throw new Error(`?${EDIT_SCREEN_FILE_PARAM}=${JSON.stringify(path)}: the extension is mandatory, e.g. "MainScreen.tsx"`);
    }
    const url = new URL(path, dirUrl);
    // THE security check; see at the top
    if (url.origin !== dirUrl.origin || !url.href.startsWith(dirUrl.href) || url.pathname === dirUrl.pathname
        // Not needed for security; but e.g. "?x.tsx" => "./?x.tsx" => clearer error
        || url.search || url.hash) {
        throw new Error(`?${EDIT_SCREEN_FILE_PARAM}=${JSON.stringify(path)}: only modules under ${dirUrl.href} are allowed; resolved to: ${url.href}`);
    }
    return url;
}

/**
 * `comp`: the export to edit (mandatory). N.B. `export default class Screen2A` exports only "default" (not "Screen2A") => `comp` should
 * be "default".
 * Never throws: errors (missing comp, path outside the dir, module w/ compile errors, missing export...) => `{ error }`, for the editor to show
 */
export async function loadEditScreen(id: string, comp: string | null | undefined, dir = DEFAULT_EDIT_SCREENS_DIR, pageUrl = document.baseURI): Promise<EditScreen> {
    let exportName: string | undefined;
    try {
        if (!comp) {
            throw new Error(`?${EDIT_SCREEN_COMP_PARAM}=... is missing: the export of "${id}" to edit, e.g. "default"`);
        }
        const url = editScreenUrl(id, dir, pageUrl);
        const module = await import(/* @vite-ignore */ url.href);
        // `in`: a module namespace object has no prototype => e.g. "constructor" is not found
        if (!(comp in module)) {
            throw new Error(`The module of "${id}" doesn't export "${comp}"`);
        }
        exportName = comp;
        const screen = module[exportName];
        // A function component or a class component. Not (yet) supported: `memo()`, `forwardRef()` (objects)
        if (typeof screen !== "function") {
            throw new Error(`The export "${exportName}" of the module of "${id}" is not a component (function or class)`);
        }
        return { id, exportName, screen };
    } catch (e) {
        console.error(e);
        return { id, exportName, error: e instanceof Error ? e : new Error(String(e)) };
    }
}
