import { type ComponentType, type ReactNode, StrictMode } from "react";
import { createRoot, type Root } from 'react-dom/client';
import { ErrorBoundary, errorText, toError } from "./ErrorBoundary.tsx";
import { DEFAULT_EDIT_SCREENS_DIR, EDIT_SCREEN_COMP_PARAM, EDIT_SCREEN_FILE_PARAM, loadEditScreen } from "./editorRuntimePart/editScreen.ts";
import { EditorRuntimePart, type EditorRuntimePartProps } from "./editorRuntimePart/EditorRuntimePart.tsx";
import { TemplateRuntimePart } from "./editorRuntimePart/TemplateRuntimePart.tsx";
import type { ComponentDescriptor, ComponentDescriptors, Template, TemplateCategory } from "./editorRuntimePart/runtimeToHostProtocol.ts";

const TEMPLATE_ID_PARAM = "templateId";

export class RuntimeBrowserReact {

    static rootComponent = ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode>

    /**
     * Not given => `EditorRuntimePart`. Not as initializer: `EditorRuntimePart` imports this file (a cycle) => used only inside functions,
     * otherwise `ReferenceError: Cannot access 'EditorRuntimePart' before initialization` when it's loaded first
     */
    static editorComponent?: ComponentType<EditorRuntimePartProps>;

    static templateCategories: TemplateCategory[] = [];

    static componentDescriptors: ComponentDescriptors = {};

    /**
     * E.g. button.Button_Basic -> ...
     */
    protected static templates: { [id: string]: ComponentType } = {};

    /** Kept => a 2nd call (e.g. to show an error thrown by `Main` after it rendered) renders in the same root (`createRoot()` only once per container) */
    protected static root?: Root;

    /** `children` in `rootComponent`, w/ an error boundary: an error while rendering => `renderError()` in their place */
    static renderInRootComponent(children: ReactNode) {
        this.root ??= createRoot(document.getElementById('root')!);
        this.root.render(<this.rootComponent>
            <ErrorBoundary renderError={error => this.renderError(error)}>{children}</ErrorBoundary>
        </this.rootComponent>);
    }

    /** Message + stack, in red. Cf. `ERP_EditorRuntimePartTad.feature_ERR_errors_displayed` */
    static renderError(error: Error): ReactNode {
        return <pre style={{ color: "red", whiteSpace: "pre-wrap" }}>{errorText(error)}</pre>;
    }

    /**
     * `?editScreenFile=<path>&editScreenComp=<export>` in the page URL => editor mode: `editorComponent` renders that screen (cf. editorRuntimePart/editScreen.ts);
     * `Main` is not run. Else runs `runMain`.
     * Errors (e.g. the screen doesn't load, unknown template, `Main` throws) => logged in the console and shown in the page (`renderError()`).
     * Errors while rendering: idem, cf. `renderInRootComponent()`.
     * 
     * @param runMain  not given => `./Main.tsx` (relative to the page, e.g. index.html; not to this file) => its `default.main()`
     * @param editScreensDir  relative to the page; false => editor mode disabled
     */
    static async runEditorOrMain(runMain?: () => Promise<void>, editScreensDir: string | false = DEFAULT_EDIT_SCREENS_DIR) {
        try {
            const params = new URLSearchParams(location.search);
            const screenId = params.get(EDIT_SCREEN_FILE_PARAM);
            if (screenId !== null && editScreensDir !== false) {
                const editScreen = await loadEditScreen(screenId, params.get(EDIT_SCREEN_COMP_PARAM), editScreensDir);
                const Editor = this.editorComponent ?? EditorRuntimePart;
                this.renderInRootComponent(<Editor editScreen={editScreen} />);
            } else if (params.has(TEMPLATE_ID_PARAM)) {
                const templateId = params.get(TEMPLATE_ID_PARAM)!;
                const Comp = this.templates[templateId];
                if (!Comp) {
                    throw new Error(`Cannot find template w/ id = ${templateId}. Available templates: ${Object.getOwnPropertyNames(this.templates).join()}`);
                }
                this.renderInRootComponent(<TemplateRuntimePart templateId={templateId} component={Comp} />);
            } else if (runMain) {
                await runMain();
            } else {
                // A relative specifier in import() is resolved against THIS module => make it absolute, against the page
                const mainUrl = new URL("./src/Main.tsx", document.baseURI).href;
                // awaited => an async `main()` that fails is caught too
                await (await import(/* @vite-ignore */ mainUrl)).default.main();
            }
        } catch (e) {
            console.error(e);
            this.renderInRootComponent(this.renderError(toError(e)));
        }
    }

    static addTemplateCategory(categoryId: string, label: string) {
        this.templateCategories.push({ categoryId, label, templates: [] });
    }

    /**
     * Registers `template` in the category `categoryId` (already in `templateCategories`), w/ the `component` that renders it. A template w/ the
     * same `templateId` in this category is replaced.
     */
    static addTemplate(categoryId: string, component: ComponentType, label?: string) {
        const template: Template = { templateShortId: component.name, label: label ?? component.name };
        const category = this.templateCategories.find(c => c.categoryId === categoryId);
        if (!category) {
            throw new Error(`addTemplate(): unknown template category "${categoryId}"; known: ${this.templateCategories.map(c => c.categoryId).join(", ")}`);
        }
        const index = category.templates.findIndex(t => t.templateShortId === template.templateShortId);
        if (index >= 0) {
            category.templates[index] = template;
        } else {
            category.templates.push(template);
        }
        this.templates[`${categoryId}.${template.templateShortId}`] = component;
    }

    static addComponentDescriptor(componentDescriptor: ComponentDescriptor) {
        const { tag } = componentDescriptor;
        if (this.componentDescriptors[tag]) {
            throw new Error(`addComponentDescriptor(): already registered for tag "${tag}"`);
        }
        this.componentDescriptors[tag] = componentDescriptor;
    }
}
