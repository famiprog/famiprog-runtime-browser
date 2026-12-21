// The plugin point between the editor and the lib(s) that select / move / resize. The editor only knows this file; the
// implementation is a component set in `EditorRuntimePart.moveResizeLayer` (default: `MoveableSelectoLayer`, w/ `react-moveable` +
// `react-selecto`). No lib imported here => importing the contract doesn't load an implementation.

export type LayoutTarget = HTMLElement | SVGElement;

/** In px, integers. `left` / `top`: relative to the padding box of the area, i.e. as for `position: absolute` */
export interface LayoutBox {
    left: number;
    top: number;
    width: number;
    height: number;
}

export interface LayoutChange {
    target: LayoutTarget;
    /** At the start of the move / resize */
    before: LayoutBox;
    box: LayoutBox;
}

/** `direction`: of the resize handle, e.g. `[-1, -1]` = top-left; `[0, 0]` for a move */
export interface LayoutOperation {
    kind: "move" | "resize";
    direction: [number, number];
}

/**
 * The props of an implementation. Besides them, the contract:
 * - it is rendered inside the area (via a portal), i.e. in the same DOM container (and hence coordinates) as the targets;
 * - during a move / resize it shows the new box in the inline style of the targets (`position: absolute`, `left`, `top`, `width`,
 *   `height`, integer px => no "tremble"); at the end it reports it via `onLayoutEnd()` => the editor doesn't read the DOM.
 */
export interface MoveResizeLayerProps {
    /** The positioned element (`position: relative`) that contains the targets */
    area: HTMLElement;
    /** Called when needed (the targets may change between renders) */
    selectableTargets: () => LayoutTarget[];
    /** Controlled by the editor */
    selected: LayoutTarget[];
    onSelectedChange: (selected: LayoutTarget[]) => void;
    /** px; move / resize snap to it */
    gridSize: number;
    /** A move / resize started: called at the 1st movement (not at the mouse down; e.g. a simple click => not called) */
    onLayoutStart: () => void;
    /** A move / resize ended; called iff `onLayoutStart()` was (=> maybe w/o change, e.g. a movement that snapped back) */
    onLayoutEnd: (changes: LayoutChange[], operation: LayoutOperation) => void;
    /** Incremented when the editor changed the boxes of the targets itself (their inline style) => the layer updates (e.g. its handles) */
    layoutRevision: number;
}
