import { ReactNode, StrictMode } from "react";
import { createRoot } from 'react-dom/client';

export class RuntimeBrowserReact {

    static rootComponent = ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode>

    static renderInRootComponent(children: ReactNode) {
        createRoot(document.getElementById('root')!).render(<this.rootComponent>{children}</this.rootComponent>);
    }

    /**
     * @param runMain  not given => `./Main.tsx` (relative to the page, e.g. index.html; not to this file) => its `default.main()`
     */
    static async runEditorOrMain(runMain?: () => Promise<void>) {
        if (runMain) {
            await runMain();
        } else {
            // A relative specifier in import() is resolved against THIS module => make it absolute, against the page
            const mainUrl = new URL("./Main.tsx", document.baseURI).href;
            (await import(/* @vite-ignore */ mainUrl)).default.main();
        }
    }
}