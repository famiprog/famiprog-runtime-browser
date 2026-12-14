import { ComponentType, ReactNode, StrictMode } from "react";
import { createRoot } from 'react-dom/client';

// Editor mode: `?editScreen=<path>` in the page URL, e.g. `?editScreen=src/MainScreen.tsx` => the lib loads `<editScreensDir><path>`
// (default dir: "./", relative to the page; the extension is mandatory), takes the export named after the file name (w/o extension),
// e.g. `MainScreen`, and renders it in `editorComponent`. `Main` is not run at all (the app may not compile while the screen is
// being edited).
//
// Security: `import(valueFromUrl)` would accept any URL => a link like `?editScreen=https://evil/x.js` or
// `?editScreen=data:text/javascript,...` would run foreign code in the app's origin. So the lib builds the URL itself
// (page URL + editScreensDir + path) and checks the result is same origin (=> no "https://evil/...", "//evil/...", "data:...")
// AND under the dir (=> no "../", no "/..."; the same origin may serve other apps, e.g. Live Server serves the whole workspace).
// The check is done on the parsed URL, which has already normalized "..", "%2e%2e", "\" => no need to validate the path itself.

/** `screen` or `error`. `id`: the path from the URL, e.g. "src/MainScreen.tsx" */
export type EditScreen =
    | { id: string; screen: ComponentType; error?: undefined }
    | { id: string; screen?: undefined; error: Error };

export const EDIT_SCREEN_PARAM = "editScreen";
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
        throw new Error(`?${EDIT_SCREEN_PARAM}=${JSON.stringify(path)}: the extension is mandatory, e.g. "MainScreen.tsx"`);
    }
    const url = new URL(path, dirUrl);
    // THE security check; see at the top
    if (url.origin !== dirUrl.origin || !url.href.startsWith(dirUrl.href) || url.pathname === dirUrl.pathname
        // Not needed for security; but e.g. "?x.tsx" => "./?x.tsx" => clearer error
        || url.search || url.hash) {
        throw new Error(`?${EDIT_SCREEN_PARAM}=${JSON.stringify(path)}: only modules under ${dirUrl.href} are allowed; resolved to: ${url.href}`);
    }
    return url;
}

/** Never throws: errors (path outside the dir, module w/ compile errors, missing export...) => `{ error }`, for the editor to show */
export async function loadEditScreen(id: string, dir = DEFAULT_EDIT_SCREENS_DIR, pageUrl = document.baseURI): Promise<EditScreen> {
    try {
        const url = editScreenUrl(id, dir, pageUrl);
        const module = await import(/* @vite-ignore */ url.href);
        // From the normalized URL, not from the raw path (e.g. "a/../X" or "%58")
        const exportName = fileNameWithoutExtension(decodeURIComponent(url.pathname));
        const screen = module[exportName];
        if (typeof screen !== "function") {
            throw new Error(`The module of "${id}" doesn't export a component named "${exportName}"`);
        }
        return { id, screen };
    } catch (e) {
        console.error(e);
        return { id, error: e instanceof Error ? e : new Error(String(e)) };
    }
}

/**
 * Message + stack. Chrome: `stack` starts w/ the message. Firefox: `stack` w/o the message, and "" for a failed dynamic import
 * (=> `stack ?? message` showed nothing)
 */
function errorText(e: Error) {
    const message = String(e);
    return !e.stack ? message : e.stack.startsWith(message) ? e.stack : message + "\n" + e.stack;
}

export class RuntimeBrowserReact {

    static rootComponent = ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode>

    static editorComponent = ({ children }: { children: ReactNode }) => <>
        <p>Editing component</p>
        <hr />
        {children}
    </>

    static renderInRootComponent(children: ReactNode) {
        createRoot(document.getElementById('root')!).render(<this.rootComponent>{children}</this.rootComponent>);
    }

    /**
     * `?editScreen=<path>` in the page URL => editor mode: renders that screen in `editorComponent` (see at the top of this file);
     * `Main` is not run. Else runs `runMain`.
     * @param runMain  not given => `./Main.tsx` (relative to the page, e.g. index.html; not to this file) => its `default.main()`
     * @param editScreensDir  relative to the page; false => editor mode disabled
     */
    static async runEditorOrMain(runMain?: () => Promise<void>, editScreensDir: string | false = DEFAULT_EDIT_SCREENS_DIR) {
        const id = new URLSearchParams(location.search).get(EDIT_SCREEN_PARAM);
        if (id !== null && editScreensDir !== false) {
            const editScreen = await loadEditScreen(id, editScreensDir);
            const Editor = this.editorComponent;
            const Screen = editScreen.screen;
            this.renderInRootComponent(<Editor>
                {Screen
                    ? <Screen />
                    : <pre style={{ color: "red", whiteSpace: "pre-wrap" }}>{errorText(editScreen.error)}</pre>}
            </Editor>);
        } else if (runMain) {
            await runMain();
        } else {
            // A relative specifier in import() is resolved against THIS module => make it absolute, against the page
            const mainUrl = new URL("./src/Main.tsx", document.baseURI).href;
            (await import(/* @vite-ignore */ mainUrl)).default.main();
        }
    }
}
