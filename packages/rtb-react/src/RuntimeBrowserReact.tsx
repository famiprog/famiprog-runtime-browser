import { type ComponentType, type ReactNode, StrictMode } from "react";
import { createRoot } from 'react-dom/client';
import { DEFAULT_EDIT_SCREENS_DIR, EDIT_SCREEN_COMP_PARAM, EDIT_SCREEN_FILE_PARAM, loadEditScreen } from "./editorRuntimePart/editScreen.ts";
import { EditorRuntimePart, type EditorRuntimePartProps } from "./editorRuntimePart/EditorRuntimePart.tsx";

// Editor mode: cf. editorRuntimePart/editScreen.ts

export class RuntimeBrowserReact {

    static rootComponent = ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode>

    static editorComponent: ComponentType<EditorRuntimePartProps> = EditorRuntimePart;

    static renderInRootComponent(children: ReactNode) {
        createRoot(document.getElementById('root')!).render(<this.rootComponent>{children}</this.rootComponent>);
    }

    /**
     * `?editScreenFile=<path>&editScreenComp=<export>` in the page URL => editor mode: `editorComponent` renders that screen (or the error) (cf. editorRuntimePart/editScreen.ts);
     * `Main` is not run. Else runs `runMain`.
     * @param runMain  not given => `./Main.tsx` (relative to the page, e.g. index.html; not to this file) => its `default.main()`
     * @param editScreensDir  relative to the page; false => editor mode disabled
     */
    static async runEditorOrMain(runMain?: () => Promise<void>, editScreensDir: string | false = DEFAULT_EDIT_SCREENS_DIR) {
        const params = new URLSearchParams(location.search);
        const id = params.get(EDIT_SCREEN_FILE_PARAM);
        if (id !== null && editScreensDir !== false) {
            const editScreen = await loadEditScreen(id, params.get(EDIT_SCREEN_COMP_PARAM), editScreensDir);
            const Editor = this.editorComponent;
            this.renderInRootComponent(<Editor editScreen={editScreen} />);
        } else if (runMain) {
            await runMain();
        } else {
            // A relative specifier in import() is resolved against THIS module => make it absolute, against the page
            const mainUrl = new URL("./src/Main.tsx", document.baseURI).href;
            (await import(/* @vite-ignore */ mainUrl)).default.main();
        }
    }
}
