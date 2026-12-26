import { Children, cloneElement, Component, createRef, Fragment, isValidElement, memo, type ComponentClass, type ComponentType, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { EditScreen, ScreenType } from "./editScreen.ts";
import {
    EDITOR_HOST_PROTOCOL, isEditorHostMessage, type EditorMode, type HostToRuntimeMessage, type MoveResizeBox, type RuntimeIllegalSelectAttempt,
    type RuntimeKeyDown, type RuntimeLayoutEnded, type RuntimeLayoutStarted, type RuntimeModeChanged, type RuntimeReady, type RuntimeSelectionChanged, type RuntimeToHostMessage
} from "./runtimeToHostProtocol.ts";
import { MoveableSelectoLayer } from "./MoveableSelectoLayer.tsx";
import type { LayoutChange, LayoutOperation, LayoutTarget, MoveResizeLayerProps } from "./MoveResizeLayer.ts";
import { idsOf, illegalOf, targetsOf } from "./selectionIds.ts";
import { RuntimeBrowserReact } from "../RuntimeBrowserReact.tsx";
import { ErrorBoundary } from "../ErrorBoundary.tsx";
import { RadComponent, type RadComponentClass } from "../RadComponent.tsx";

/** On the container of the edited screen (or of its render error). Present => the screen was loaded */
export const SCREEN_CLASS = "rtb-editor-screen";
/** On the root element of the edited screen, in mode `RAD Editor`: the area where the elements are moved / resized */
export const AREA_CLASS = "rtb-editor-area";
/** On each first level child of the root element: selectable, movable, resizable. Plus `${TARGET_CLASS}-<index>` */
export const TARGET_CLASS = "rtb-editor-target";
/** The prop that holds the id of an element (cf. `ERP_EditorRuntimePartTad.feature_M_main`); read on the `ReactElement` */
export const ID_PROP = "data-compName";

/** How the edited screen is handled. `radComponent`: a subclass of `RadComponent`, cf. `EditorRuntimePart.jsxOfRadComponent()` */
export type ScreenMode = "reactComponent" | "radComponent";

export interface EditorRuntimePartProps {
    editScreen: EditScreen;
}

interface EditorRuntimePartState {
    /** The DOM element of the root of the screen; undefined if not (yet) rendered, or not editable */
    area?: HTMLElement;
    selected: LayoutTarget[];
    /** Cf. `MoveResizeLayerProps.layoutRevision` */
    layoutRevision: number;
}

/** Forwarded to the host while its move / resize window is open, cf. `RuntimeKeyDown` */
const FORWARDED_KEYS: ReadonlyArray<RuntimeKeyDown["key"]> = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", "Escape"];

function isClassComponent(c: ComponentType): c is ComponentClass {
    return !!c.prototype?.isReactComponent;
}

function isRadComponentClass(c: ScreenType): c is RadComponentClass {
    return c.prototype instanceof RadComponent;
}

function sameIds(a: readonly string[], b: readonly string[]) {
    return a.length === b.length && a.every(id => b.includes(id));
}

function classNames(...names: Array<string | undefined>) {
    return names.filter(Boolean).join(" ");
}

/** For the user, e.g. `div`, `Button` */
function tagOf(type: unknown): string {
    if (typeof type === "string") {
        return type;
    }
    const t = type as { displayName?: string, name?: string, render?: { displayName?: string, name?: string } } | null;
    const name = t?.displayName || t?.name || t?.render?.displayName || t?.render?.name || "?";
    // e.g. Mantine: `@mantine/core/Button`
    return name.slice(name.lastIndexOf("/") + 1);
}

type ElementProps = { className?: string, style?: CSSProperties, children?: ReactNode, [ID_PROP]?: unknown };

/**
 * The part of the editor that runs in the page of the app: renders the edited screen and lets the user select / move / resize
 * its elements. A class => can be subclassed (e.g. for a UI lib) and set in `RuntimeBrowserReact.editorComponent`.
 *
 * No UI of its own (no title...): the parent (e.g. the VS Code webview) shows it, cf. `ERP_EditorRuntimePartTad.feature_M_main`.
 *
 * Mode `RAD Editor` (cf. `UI_UiEditorTad.feature_M_RMC_message_runtime_mode_changed`): the root element returned by the screen has `style={{ position: "relative" }}` => it's
 * the area (grid in the background); its children (first level) = the targets. They are enriched w/ CSS classes => they should forward
 * `className` to their DOM element (e.g. HTML elements, Mantine components). Otherwise: mode `Preview`, the screen as is. The mode is
 * reported to the host. The illegal targets (no name / duplicate name): not selectable, cf. `UI_UiEditorTad.feature_M_RISA_message_runtime_illegal_select_attempt`.
 */
export class EditorRuntimePart extends Component<EditorRuntimePartProps, EditorRuntimePartState> {

    /** The plugin that selects / moves / resizes, cf. `MoveResizeLayerProps`. Set it (before the 1st render) to replace it */
    static moveResizeLayer: ComponentType<MoveResizeLayerProps> = MoveableSelectoLayer;

    /** px. Shown in the background of the area; move / resize snap to it */
    gridSize = 10;

    state: EditorRuntimePartState = { selected: [], layoutRevision: 0 };

    protected screenContainerRef = createRef<HTMLDivElement>();

    /**
     * Per target index (cf. `${TARGET_CLASS}-<index>`): its id (`ID_PROP`), if a string, and its tag (for the user). Filled at each
     * enrichment, i.e. at each render of the screen. Not in the DOM: the components don't have to pass this prop to their DOM element.
     * Illegal or not: computed from it when needed, cf. `illegalOf()`.
     */
    protected targets: Array<{ id: string | undefined, tag: string } | undefined> = [];
    /** The area that has our listeners (cf. `onAreaPointerDown`) */
    private listenedArea?: HTMLElement;

    /** The selected ids, as the host knows them (it set them, or they were reported to it) => applied again when the area is rendered again (e.g. the screen remounted) */
    protected hostSelectedIds: string[] = [];

    /** Set while rendering: by the enrichment of the screen (each render of the screen), or by an error (=> `undefined`, unknown) */
    protected mode: EditorMode | undefined;
    /** The last one sent to the host. `undefined` at first: the host doesn't know it either */
    private reportedMode: EditorMode | undefined;
    private mounted = false;

    /** Cf. `HostMoveResizeWindow` */
    protected moveResizeWindowOpened = false;
    /** In the viewport; for `RuntimeLayoutEnded.mouse` */
    private lastMouse = { x: 0, y: 0 };

    /**
     * The wrapper component of the screen: enriches the screen's output at each render of the screen (the output is new at each render).
     * Cached per screen: a new one = a new type => remount of the screen.
     */
    private enriching?: { screen: ScreenType, component: ComponentType };

    componentDidMount() {
        this.updateArea();
        // cf. `runtimeToHostProtocol.ts`. W/o host (not in an iframe, e.g. opened directly in the browser) => nothing
        if (window.parent !== window) {
            window.addEventListener("message", this.onWindowMessage);
            window.addEventListener("pointermove", this.onWindowPointer, { capture: true });
            window.addEventListener("pointerup", this.onWindowPointer, { capture: true });
            window.addEventListener("keydown", this.onWindowKeyDown);
            this.postToHost({
                protocol: EDITOR_HOST_PROTOCOL, type: "ready", templateCategories: RuntimeBrowserReact.templateCategories,
                componentDescriptors: RuntimeBrowserReact.componentDescriptors,
            } satisfies RuntimeReady);
        }
        this.mounted = true;
        this.reportMode();
    }

    componentWillUnmount() {
        this.mounted = false;
        window.removeEventListener("message", this.onWindowMessage);
        window.removeEventListener("pointermove", this.onWindowPointer, { capture: true });
        window.removeEventListener("pointerup", this.onWindowPointer, { capture: true });
        window.removeEventListener("keydown", this.onWindowKeyDown);
        this.listenArea(undefined);
    }

    /** `mode` was (maybe) changed by a render. Not reported during it: the screen may re-render alone (its state, hooks) => not via `componentDidUpdate()` */
    protected setMode(mode: EditorMode | undefined) {
        this.mode = mode;
        queueMicrotask(() => this.reportMode());
    }

    /** Cf. `UI_UiEditorTad.feature_M_RMC_message_runtime_mode_changed`: only the changes; only once mounted, i.e. after `ready` */
    protected reportMode() {
        if (this.mounted && window.parent !== window && this.mode !== this.reportedMode) {
            this.reportedMode = this.mode;
            this.postToHost({ protocol: EDITOR_HOST_PROTOCOL, type: "modeChanged", mode: this.mode } satisfies RuntimeModeChanged);
        }
    }

    /** Only from our host (the parent window); its origin is not known in advance (e.g. `vscode-webview://<random>`) */
    private onWindowMessage = (event: MessageEvent) => {
        if (event.source === window.parent && isEditorHostMessage(event.data)) {
            this.onHostMessage(event.data as HostToRuntimeMessage);
        }
    };

    protected onHostMessage(message: HostToRuntimeMessage) {
        switch (message.type) {
            case "select":
                // not reported back: the host knows it
                this.hostSelectedIds = message.ids;
                this.setState({ selected: this.targetsOf(this.state.area, message.ids) });
                break;
            case "setLayout":
                this.setLayout(message.boxes);
                break;
            case "moveResizeWindow":
                this.moveResizeWindowOpened = message.opened;
                break;
        }
    }

    private onWindowPointer = (event: PointerEvent) => {
        this.lastMouse = { x: event.clientX, y: event.clientY };
    };

    /** Cf. `UI_UiEditorTad.feature_M_RKD_message_runtime_key_down`: the focus may stay in the page (e.g. after the drag) => the keys go to the host */
    private onWindowKeyDown = (event: KeyboardEvent) => {
        const key = event.key as RuntimeKeyDown["key"];
        if (!this.moveResizeWindowOpened || !FORWARDED_KEYS.includes(key) || event.altKey || event.ctrlKey || event.metaKey) {
            return;
        }
        if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable='true']")) {
            return;
        }
        event.preventDefault();
        this.postToHost({ protocol: EDITOR_HOST_PROTOCOL, type: "keyDown", key, shiftKey: event.shiftKey } satisfies RuntimeKeyDown);
    };

    /** In the inline style, as the layer does during a move / resize. Not written anywhere: the host does it (on `Accept`) */
    protected setLayout(boxes: { id: string, box: MoveResizeBox }[]) {
        const area = this.state.area;
        if (!area) {
            return;
        }
        for (const { id, box } of boxes) {
            for (const target of this.targetsOf(area, [id])) {
                Object.assign(target.style, {
                    position: "absolute",
                    left: box.left + "px",
                    top: box.top + "px",
                    width: box.width + "px",
                    height: box.height + "px",
                });
            }
        }
        this.setState(state => ({ layoutRevision: state.layoutRevision + 1 }));
    }

    /** The id of a target (cf. `targets`); `undefined`: none, i.e. not linked to the host */
    protected idOf(target: LayoutTarget): string | undefined {
        return this.targets[this.indexOf(target)]?.id;
    }

    /** Cf. `${TARGET_CLASS}-<index>`; -1 if none */
    protected indexOf(target: Element): number {
        const prefix = TARGET_CLASS + "-";
        const indexClass = Array.from(target.classList).find(name => name.startsWith(prefix));
        return indexClass === undefined ? -1 : Number(indexClass.slice(prefix.length));
    }

    /** W/o the illegal ones => skipped by the marquee and by the host's selection */
    protected selectableTargets(area: HTMLElement): LayoutTarget[] {
        return Array.from(area.querySelectorAll<HTMLElement>(`:scope > .${TARGET_CLASS}`))
            .filter(target => !illegalOf(this.targets, this.indexOf(target)));
    }

    protected targetsOf(area: HTMLElement | undefined, ids: readonly string[]): LayoutTarget[] {
        return area === undefined ? [] : targetsOf(this.selectableTargets(area), ids, target => this.idOf(target));
    }

    /** By the user (click, marquee...); then the host is told the ids, in the order of the targets (as the user sees them) */
    protected onSelectedChange(next: LayoutTarget[]) {
        const area = this.state.area;
        const selected = area === undefined ? next : this.selectableTargets(area).filter(target => next.includes(target));
        this.setState({ selected });
        const ids = idsOf(selected, target => this.idOf(target));
        if (window.parent !== window && !sameIds(ids, this.hostSelectedIds)) {
            this.hostSelectedIds = ids;
            this.postToHost({ protocol: EDITOR_HOST_PROTOCOL, type: "selectionChanged", ids } satisfies RuntimeSelectionChanged);
        }
    }

    /** `"*"`: the host's origin is not known in advance; the messages only carry ids => nothing secret */
    protected postToHost(message: RuntimeToHostMessage) {
        window.parent.postMessage(message, "*");
    }

    componentDidUpdate() {
        this.updateArea();
    }

    /** The area is a DOM element rendered by the screen => known only after render */
    protected updateArea() {
        const area = this.screenContainerRef.current?.querySelector<HTMLElement>("." + AREA_CLASS) ?? undefined;
        if (area !== this.state.area) {
            this.setState({ area, selected: this.targetsOf(area, this.hostSelectedIds) });
        }
        this.listenArea(area);
    }

    private listenArea(area: HTMLElement | undefined) {
        if (area !== this.listenedArea) {
            for (const type of ["mousedown", "touchstart"]) {
                this.listenedArea?.removeEventListener(type, this.onAreaPointerDown, { capture: true });
                area?.addEventListener(type, this.onAreaPointerDown, { capture: true });
            }
            this.listenedArea = area;
        }
    }

    /** The target (first level child of the area) that contains the event's target, if any */
    private targetOfEvent(event: Event): Element | undefined {
        const area = this.listenedArea;
        let e = event.target instanceof Element ? event.target : null;
        while (e && e.parentElement !== area) {
            e = e.parentElement;
        }
        return e?.classList.contains(TARGET_CLASS) ? e : undefined;
    }

    /**
     * `mousedown` on an illegal target (cf. `UI_UiEditorTad.feature_M_RISA_message_runtime_illegal_select_attempt`) => stopped before the move / resize layer (which listens on
     * the area or below, w/o capture) gets it => not selected, the selection stays as is; the host is told (=> a modal). Here (and not in
     * the layer) => independent of the layer's lib. N.B. the clicks still reach the app: a known issue (cf. the featurebook workbook).
     */
    private onAreaPointerDown = (event: Event) => {
        const target = this.targetOfEvent(event);
        const element = target && illegalOf(this.targets, this.indexOf(target));
        if (!element) {
            return;
        }
        event.stopPropagation();
        if (window.parent !== window) {
            this.postToHost({ protocol: EDITOR_HOST_PROTOCOL, type: "illegalSelectAttempt", element } satisfies RuntimeIllegalSelectAttempt);
        }
    };

    render() {
        const { editScreen } = this.props;
        const { area } = this.state;
        return <>
            <div ref={this.screenContainerRef} className={SCREEN_CLASS}>
                {/* Here, and not only the one of the root (cf. `RuntimeBrowserReact.renderInRootComponent()`) => the editor stays mounted (listeners,
                    mode reported). Keyed: another screen => w/o the error of the previous one */}
                <ErrorBoundary key={editScreen.id + "#" + editScreen.exportName} renderError={error => this.renderError(error)}>
                    {this.renderScreen(editScreen.screen)}
                </ErrorBoundary>
            </div>
            {/* Inside the area => same DOM container (and hence coordinates) as the targets */}
            {area && createPortal(this.renderMoveResizeLayer(area), area)}
        </>;
    }

    protected renderError(error: Error): ReactNode {
        this.setMode(undefined);
        return RuntimeBrowserReact.renderError(error);
    }

    protected screenMode(screen: ScreenType): ScreenMode {
        return isRadComponentClass(screen) ? "radComponent" : "reactComponent";
    }

    protected renderScreen(screen: ScreenType): ReactNode {
        const Enriching = this.enrichingComponent(screen);
        return <Enriching />;
    }

    /**
     * The JSX that `screen` gives to `wrapJsxTree()` in its constructor, as is. Not wrapped, because:
     * * the wrapped tree has neither `data-compName`, nor the `style` of the root on its `ReactElement`s => couldn't be enriched;
     * * `wrapJsxTree()` throws if a `data-compName` has no field in the class. Here the screen should still be shown (e.g. just added).
     *
     * Consequence: the fields remain placeholders (no `propsValtio`), i.e. the handlers of the screen don't work in the editor.
     */
    protected jsxOfRadComponent(screen: RadComponentClass): ReactElement {
        let jsx: ReactElement | undefined;
        new class extends screen {
            wrapJsxTree(reactElement: ReactElement) {
                jsx ??= reactElement;
            }
        }();
        if (!jsx) {
            throw new Error(`The constructor of "${screen.name}" doesn't call wrapJsxTree()`);
        }
        return jsx;
    }

    /**
     * Renders `screen` (the original function / class), then enriches what it returned, cf. `enrichRoot()`. `memo` => the screen is not
     * re-rendered when only the editor's state changes (e.g. the selection); its own re-renders (state, hooks) are still enriched.
     */
    protected enrichingComponent(screen: ScreenType): ComponentType {
        if (this.enriching?.screen !== screen) {
            const editor = this;
            let component: ComponentType;
            if (this.screenMode(screen) === "radComponent") {
                // During the render => an error in the constructor of the screen: caught by the error boundary
                component = () => editor.enrichRoot(editor.jsxOfRadComponent(screen as RadComponentClass));
            } else if (isClassComponent(screen as ComponentType)) {
                component = class extends (screen as ComponentClass) {
                    render() {
                        return editor.enrichRoot(super.render());
                    }
                };
            } else {
                // Called during the render of `component` => the hooks of the screen work
                component = (props: object) => editor.enrichRoot((screen as (props: object) => ReactNode)(props));
            }
            component.displayName = "Editor(" + ((screen as ComponentType).displayName ?? screen.name) + ")";
            this.enriching = { screen, component: memo(component) };
        }
        return this.enriching.component;
    }

    /**
     * Cf. `UI_UiEditorTad.feature_M_RMC_message_runtime_mode_changed`: only a root w/ `style={{ position: "relative" }}` (on its `ReactElement`; not a CSS class, Mantine's
     * `pos`...) => mode `RAD Editor`: the root => the area; its children => the targets. Otherwise (incl. a fragment / text / nothing):
     * mode `Preview`, as is.
     */
    protected enrichRoot(root: ReactNode): ReactNode {
        if (!isValidElement<ElementProps>(root) || root.type === Fragment || root.props.style?.position !== "relative") {
            this.setMode("preview");
            return root;
        }
        this.setMode("radEditor");
        const targets: typeof this.targets = [];
        const children = Children.map(root.props.children, (child, index) => {
            if (!isValidElement<ElementProps>(child)) {
                return child;
            }
            const id = child.props[ID_PROP];
            targets[index] = { id: typeof id === "string" ? id : undefined, tag: tagOf(child.type) };
            return cloneElement(child, { className: classNames(child.props.className, TARGET_CLASS, `${TARGET_CLASS}-${index}`) });
        });
        this.targets = targets;
        return cloneElement(root, { className: classNames(root.props.className, AREA_CLASS), style: this.areaStyle(root.props.style) }, children);
    }

    protected areaStyle(style: CSSProperties | undefined): CSSProperties {
        const result: CSSProperties = { ...style };
        if (!result.backgroundImage) {
            result.backgroundImage = "linear-gradient(to right, #e9ecef 1px, transparent 1px), linear-gradient(to bottom, #e9ecef 1px, transparent 1px)";
            result.backgroundSize = `${this.gridSize}px ${this.gridSize}px`;
        }
        return result;
    }

    protected renderMoveResizeLayer(area: HTMLElement): ReactNode {
        const props: MoveResizeLayerProps = {
            area,
            selectableTargets: () => this.selectableTargets(area),
            selected: this.state.selected,
            onSelectedChange: selected => this.onSelectedChange(selected),
            gridSize: this.gridSize,
            onLayoutStart: () => this.onLayoutStart(),
            onLayoutEnd: (changes, operation) => this.onLayoutEnd(changes, operation),
            layoutRevision: this.state.layoutRevision,
        };
        const Layer = (this.constructor as typeof EditorRuntimePart).moveResizeLayer;
        return <Layer {...props} />;
    }

    /** A move / resize started => the host hides its window (if open), cf. `UI_UiEditorTad.feature_M_RLS_message_runtime_layout_started` */
    protected onLayoutStart() {
        if (window.parent !== window) {
            this.postToHost({ protocol: EDITOR_HOST_PROTOCOL, type: "layoutStarted" } satisfies RuntimeLayoutStarted);
        }
    }

    /** A move / resize ended => the host shows its window, cf. `UI_UiEditorTad.feature_M_RLE_message_runtime_layout_ended` */
    protected onLayoutEnd(changes: LayoutChange[], operation: LayoutOperation) {
        if (window.parent === window) {
            return;
        }
        const items = changes.flatMap(c => {
            const id = this.idOf(c.target);
            return id === undefined ? [] : [{ id, before: c.before, after: c.box }];
        });
        if (items.length === 0) {
            return;
        }
        const rects = changes.map(c => c.target.getBoundingClientRect());
        this.postToHost({
            protocol: EDITOR_HOST_PROTOCOL, type: "layoutEnded", operation, items,
            selectionRect: {
                left: Math.min(...rects.map(r => r.left)), top: Math.min(...rects.map(r => r.top)),
                right: Math.max(...rects.map(r => r.right)), bottom: Math.max(...rects.map(r => r.bottom)),
            },
            mouse: this.lastMouse,
        } satisfies RuntimeLayoutEnded);
    }
}
