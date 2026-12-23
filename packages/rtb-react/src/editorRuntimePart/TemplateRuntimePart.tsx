import { useEffect, type ComponentType } from "react";
import { EDITOR_HOST_PROTOCOL, type RuntimeTemplateSource } from "./runtimeToHostProtocol.ts";

/**
 * Cf. `SOURCE_KEY` / `sourceOf()` in `runtime-browser/src/serviceWorker/keepSource.js`: set on the functions of the files marked w/ `@keepSource`
 * (by the SW, when transpiling). Not imported: rtb-react doesn't depend on runtime-browser (=> only the key, duplicated)
 */
const KEEP_SOURCE_KEY = "__famiprog_keepSource";

export interface TemplateRuntimePartProps {
    /** E.g. `button.basic` */
    templateId: string;
    component: ComponentType;
}

/**
 * Template mode, cf. `RTB_RuntimeBrowserReactTad.feature_BOOT`: the template, centered in the page (=> e.g. a card of the `Add` modal of the host
 * shows it in the middle). In an iframe => posts its source to the host (`RuntimeTemplateSource`).
 */
export function TemplateRuntimePart({ templateId, component: Template }: TemplateRuntimePartProps) {
    useEffect(() => {
        if (window.parent !== window) {
            const kept = (Template as unknown as Record<string, { text: string, imports: string } | undefined>)[KEEP_SOURCE_KEY];
            // "*": the source code is not secret; the host filters by `event.source`
            window.parent.postMessage({
                protocol: EDITOR_HOST_PROTOCOL, type: "templateSource", templateId, source: kept?.text, imports: kept?.imports,
            } satisfies RuntimeTemplateSource, "*");
        }
    }, [templateId, Template]);
    return <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
        <Template />
    </div>;
}
