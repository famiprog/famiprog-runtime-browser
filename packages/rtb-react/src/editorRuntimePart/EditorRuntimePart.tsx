import { Children, cloneElement, Component, createRef, Fragment, isValidElement, memo, type ComponentClass, type ComponentType, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { EditScreen } from "./editScreen.ts";
import { EDITOR_HOST_PROTOCOL, isEditorHostMessage, type HostToRuntimeMessage, type RuntimeToHostMessage } from "./runtimeToHostProtocol.ts";
import { MoveableSelectoLayer } from "./MoveableSelectoLayer.tsx";
import type { LayoutChange, LayoutTarget, MoveResizeLayerProps } from "./MoveResizeLayer.ts";
import { idsOf, targetsOf, withSameIds } from "./selectionIds.ts";

/** On the root element of the edited screen: the area where the elements are moved / resized */
export const AREA_CLASS = "rtb-editor-area";
/** On each first level child of the root element: selectable, movable, resizable. Plus `${TARGET_CLASS}-<index>` */
export const TARGET_CLASS = "rtb-editor-target";
/** The prop that holds the id of an element (cf. `ERP_EditorRuntimePartTad.feature_M_main`); read on the `ReactElement` */
export const ID_PROP = "data-compName";

/** How the edited screen is handled. For now only React components. Later: "radComponent" */
export type ScreenMode = "reactComponent";

export interface EditorRuntimePartProps {
    editScreen: EditScreen;
}

interface EditorRuntimePartState {
    /** The DOM element of the root of the screen; undefined if not (yet) rendered, or not editable */
    area?: HTMLElement;
    selected: LayoutTarget[];
}

/**
 * Message + stack. Chrome: `stack` starts w/ the message. Firefox: `stack` w/o the message, and "" for a failed dynamic import
 * (=> `stack ?? message` showed nothing)
 */
export function errorText(e: Error) {
    const message = String(e);
    return !e.stack ? message : e.stack.startsWith(message) ? e.stack : message + "\n" + e.stack;
}

function isClassComponent(c: ComponentType): c is ComponentClass {
    return !!c.prototype?.isReactComponent;
}

function sameIds(a: readonly string[], b: readonly string[]) {
    return a.length === b.length && a.every(id => b.includes(id));
}

function classNames(...names: Array<string | undefined>) {
    return names.filter(Boolean).join(" ");
}

type ElementProps = { className?: string, style?: CSSProperties, children?: ReactNode, [ID_PROP]?: unknown };

interface ScreenErrorBoundaryProps {
    renderError: (error: Error) => ReactNode;
    children: ReactNode;
}

/**
 * An error while rendering the screen (e.g. `Button is not defined`: the module loads, the function fails when called) => `renderError`
 * in place of the screen, as for the load errors. W/o it, React unmounts the whole page. Cf. `ERP_EditorRuntimePartTad.feature_ERR_errors_displayed`.
 */
class ScreenErrorBoundary extends Component<ScreenErrorBoundaryProps, { error?: Error }> {

    state: { error?: Error } = {};

    static getDerivedStateFromError(error: unknown) {
        return { error: error instanceof Error ? error : new Error(String(error)) };
    }

    render() {
        return this.state.error ? this.props.renderError(this.state.error) : this.props.children;
    }
}

/**
 * The part of the editor that runs in the page of the app: renders the edited screen and lets the user select / move / resize
 * its elements. A class => can be subclassed (e.g. for a UI lib) and set in `RuntimeBrowserReact.editorComponent`.
 *
 * React mode: the root element returned by the screen = the area (`position: relative`, grid in the background); its children
 * (first level) = the targets. They are enriched w/ CSS classes => they should forward `className` to their DOM element (e.g. HTML
 * elements, Mantine components).
 */
export class EditorRuntimePart extends Component<EditorRuntimePartProps, EditorRuntimePartState> {

    /** The plugin that selects / moves / resizes, cf. `MoveResizeLayerProps`. Set it (before the 1st render) to replace it */
    static moveResizeLayer: ComponentType<MoveResizeLayerProps> = MoveableSelectoLayer;

    /** px. Shown in the background of the area; move / resize snap to it */
    gridSize = 10;

    state: EditorRuntimePartState = { selected: [] };

    protected screenContainerRef = createRef<HTMLDivElement>();

    /**
     * Per target index (cf. `${TARGET_CLASS}-<index>`): its id (`ID_PROP`), if a string. Filled at each enrichment, i.e. at each render of
     * the screen. Not in the DOM: the components don't have to pass this prop to their DOM element.
     */
    protected targetIds: Array<string | undefined> = [];

    /** The selected ids, as the host knows them (it set them, or they were reported to it) => applied again when the area is rendered again (e.g. the screen remounted) */
    protected hostSelectedIds: string[] = [];

    /**
     * The wrapper component of the screen: enriches the screen's output at each render of the screen (the output is new at each render).
     * Cached per screen: a new one = a new type => remount of the screen.
     */
    private enriching?: { screen: ComponentType, component: ComponentType };

    componentDidMount() {
        this.updateArea();
        // cf. `runtimeToHostProtocol.ts`. W/o host (not in an iframe, e.g. opened directly in the browser) => nothing
        if (window.parent !== window) {
            window.addEventListener("message", this.onWindowMessage);
            this.postToHost({ protocol: EDITOR_HOST_PROTOCOL, type: "ready" });
        }
    }

    componentWillUnmount() {
        window.removeEventListener("message", this.onWindowMessage);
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
        }
    }

    /** The id of a target (cf. `targetIds`); `undefined`: none, i.e. not linked to the host */
    protected idOf(target: LayoutTarget): string | undefined {
        const prefix = TARGET_CLASS + "-";
        const indexClass = Array.from(target.classList).find(name => name.startsWith(prefix));
        return indexClass === undefined ? undefined : this.targetIds[Number(indexClass.slice(prefix.length))];
    }

    protected selectableTargets(area: HTMLElement): LayoutTarget[] {
        return Array.from(area.querySelectorAll<HTMLElement>(`:scope > .${TARGET_CLASS}`));
    }

    protected targetsOf(area: HTMLElement | undefined, ids: readonly string[]): LayoutTarget[] {
        return area === undefined ? [] : targetsOf(this.selectableTargets(area), ids, target => this.idOf(target));
    }

    /** By the user (click, marquee...). Same id on several targets: all of them; then the host is told the ids */
    protected onSelectedChange(next: LayoutTarget[]) {
        const area = this.state.area;
        const idOf = (target: LayoutTarget) => this.idOf(target);
        const selected = area === undefined ? next : withSameIds(this.selectableTargets(area), this.state.selected, next, idOf);
        this.setState({ selected });
        const ids = idsOf(selected, idOf);
        if (window.parent !== window && !sameIds(ids, this.hostSelectedIds)) {
            this.hostSelectedIds = ids;
            this.postToHost({ protocol: EDITOR_HOST_PROTOCOL, type: "selectionChanged", ids });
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
    }

    render() {
        const { editScreen } = this.props;
        const { area } = this.state;
        return <>
            {this.renderHeader()}
            <div ref={this.screenContainerRef}>
                {editScreen.screen
                    // keyed: another screen => w/o the error of the previous one
                    ? <ScreenErrorBoundary key={editScreen.id + "#" + editScreen.exportName} renderError={error => this.renderError(error)}>
                        {this.renderScreen(editScreen.screen)}
                    </ScreenErrorBoundary>
                    : this.renderError(editScreen.error)}
            </div>
            {/* Inside the area => same DOM container (and hence coordinates) as the targets */}
            {area && createPortal(this.renderMoveResizeLayer(area), area)}
        </>;
    }

    protected renderHeader(): ReactNode {
        return <>
            <p>Editing component <b>{this.props.editScreen.exportName ?? "?"}</b> from <b>{this.props.editScreen.id}</b></p>
            <hr />
        </>;
    }

    protected renderError(error: Error): ReactNode {
        return <pre style={{ color: "red", whiteSpace: "pre-wrap" }}>{errorText(error)}</pre>;
    }

    protected screenMode(_screen: ComponentType): ScreenMode {
        return "reactComponent";
    }

    protected renderScreen(screen: ComponentType): ReactNode {
        switch (this.screenMode(screen)) {
            case "reactComponent":
                const Enriching = this.enrichingComponent(screen);
                return <Enriching />;
        }
    }

    /**
     * Renders `screen` (the original function / class), then enriches what it returned, cf. `enrichRoot()`. `memo` => the screen is not
     * re-rendered when only the editor's state changes (e.g. the selection); its own re-renders (state, hooks) are still enriched.
     */
    protected enrichingComponent(screen: ComponentType): ComponentType {
        if (this.enriching?.screen !== screen) {
            const editor = this;
            let component: ComponentType;
            if (isClassComponent(screen)) {
                component = class extends screen {
                    render() {
                        return editor.enrichRoot(super.render());
                    }
                };
            } else {
                // Called during the render of `component` => the hooks of the screen work
                component = (props: object) => editor.enrichRoot((screen as (props: object) => ReactNode)(props));
            }
            component.displayName = "Editor(" + (screen.displayName ?? screen.name) + ")";
            this.enriching = { screen, component: memo(component) };
        }
        return this.enriching.component;
    }

    /** The root => the area; its children => the targets */
    protected enrichRoot(root: ReactNode): ReactNode {
        if (!isValidElement<ElementProps>(root) || root.type === Fragment) {
            return <>
                <p style={{ color: "red" }}>Not editable: the screen should return one element (e.g. a &lt;div&gt;), not a fragment / text / nothing</p>
                {root}
            </>;
        }
        const targetIds: Array<string | undefined> = [];
        const children = Children.map(root.props.children, (child, index) => {
            if (!isValidElement<ElementProps>(child)) {
                return child;
            }
            const id = child.props[ID_PROP];
            targetIds[index] = typeof id === "string" ? id : undefined;
            return cloneElement(child, { className: classNames(child.props.className, TARGET_CLASS, `${TARGET_CLASS}-${index}`) });
        });
        this.targetIds = targetIds;
        return cloneElement(root, { className: classNames(root.props.className, AREA_CLASS), style: this.areaStyle(root.props.style) }, children);
    }

    protected areaStyle(style: CSSProperties | undefined): CSSProperties {
        const result: CSSProperties = { position: "relative", ...style };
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
            onLayoutEnd: changes => this.onLayoutEnd(changes),
        };
        const Layer = (this.constructor as typeof EditorRuntimePart).moveResizeLayer;
        return <Layer {...props} />;
    }

    /** A move / resize ended. Later: communicate it to the host */
    protected onLayoutEnd(_changes: LayoutChange[]) {
    }
}
