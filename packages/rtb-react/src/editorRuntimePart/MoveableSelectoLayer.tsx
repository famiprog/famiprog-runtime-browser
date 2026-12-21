import { useEffect, useRef } from "react";
import Moveable, { type OnDrag, type OnResize } from "react-moveable";
import Selecto from "react-selecto";
import type { LayoutBox, LayoutChange, LayoutOperation, LayoutTarget, MoveResizeLayerProps } from "./MoveResizeLayer.ts";

/** Relative to the padding box of `area`, i.e. the reference of `left` / `top` for `position: absolute` */
export function boxOf(target: LayoutTarget, area: HTMLElement): LayoutBox {
    const a = area.getBoundingClientRect();
    const r = target.getBoundingClientRect();
    return {
        left: Math.round(r.left - a.left - area.clientLeft + area.scrollLeft),
        top: Math.round(r.top - a.top - area.clientTop + area.scrollTop),
        width: Math.round(r.width),
        height: Math.round(r.height),
    };
}

const BOX_KEYS = ["left", "top", "width", "height"] as const;

/**
 * => each target: absolute, w/ its box in the inline style (`left`, `top`, `width`, `height`, px), as `boxOfStyle()` reads it. Not yet
 * absolute (e.g. in the normal flow) => all 4 from its current box. Already absolute (e.g. written in the source by an `Accept`, w/o
 * `width` / `height`: a move) => only the missing ones; the others are kept (e.g. `left` != the measured one if a margin). All are
 * measured first, then changed (otherwise changing one would move the next ones).
 */
function makeAbsolute(targets: LayoutTarget[], area: HTMLElement) {
    const toChange = targets.map(t => {
        const absolute = getComputedStyle(t).position === "absolute";
        const keys = BOX_KEYS.filter(k => !absolute || !/^-?[\d.]+px$/.test(t.style[k]));
        return { t, keys, box: keys.length === 0 ? undefined : boxOf(t, area) };
    });
    for (const { t, keys, box } of toChange) {
        if (box) {
            t.style.position = "absolute";
            keys.forEach(k => t.style[k] = box[k] + "px");
        }
    }
}

// Anti "tremble": the targets are moved w/ `left` / `top` (not w/ `transform`, cf. the `cssText` of `onRender`, which may
// contain fractional px), rounded to integer px. So what is shown == what is written in the source code.
function applyDrag(e: OnDrag) {
    e.target.style.left = Math.round(e.left) + "px";
    e.target.style.top = Math.round(e.top) + "px";
}

/** The box written by `makeAbsolute()` / `applyDrag()` / `applyResize()` => exactly what is shown */
function boxOfStyle(target: LayoutTarget): LayoutBox {
    const { left, top, width, height } = target.style;
    return { left: parseFloat(left), top: parseFloat(top), width: parseFloat(width), height: parseFloat(height) };
}

/** The current operation: started by `onDragStart` / `onResizeStart` (and their group variants), reported by `onRenderEnd` */
interface CurrentOperation extends LayoutOperation {
    before: Map<LayoutTarget, LayoutBox>;
    /** `onLayoutStart()` called, i.e. a 1st movement happened */
    started: boolean;
}

function applyResize(e: OnResize) {
    e.target.style.width = Math.round(e.width) + "px";
    e.target.style.height = Math.round(e.height) + "px";
    // Resize from the left / top edges also moves the target
    applyDrag(e.drag);
}

/** The default implementation of `MoveResizeLayerProps` (see there for the contract), w/ `react-moveable` (handles, move, resize, snap) + `react-selecto` (click, shift + click, marquee) */
export function MoveableSelectoLayer({ area, selectableTargets, selected, onSelectedChange, gridSize, onLayoutStart, onLayoutEnd, layoutRevision }: MoveResizeLayerProps) {
    const moveableRef = useRef<Moveable>(null);
    const operationRef = useRef<CurrentOperation>(undefined);
    const selectoRef = useRef<Selecto>(null);
    // `inset: 0` => its corner = the padding box of the area = the origin of `left` / `top` (and of the grid drawn in the background).
    // The area itself as snap container => snaps relative to its border box => e.g. 1px off w/ a 1px border
    const gridOriginRef = useRef<HTMLDivElement>(null);
    const directions = { left: true, top: true, right: true, bottom: true, center: true, middle: true };
    // `selected` is controlled: it also changes w/o Selecto (e.g. by the host, or same id => all). Selecto keeps its own list (e.g. for
    // shift + click) => kept in sync
    useEffect(() => {
        selectoRef.current?.setSelectedTargets(selected);
    }, [selected]);
    // the editor changed the boxes (e.g. fine tuning from the host) => the handles follow
    useEffect(() => {
        moveableRef.current?.updateRect();
    }, [layoutRevision]);

    /** After `makeAbsolute()` => the style has the box */
    function start(targets: LayoutTarget[], kind: LayoutOperation["kind"], direction: number[] = [0, 0]) {
        makeAbsolute(targets, area);
        operationRef.current = { kind, direction: [direction[0], direction[1]], before: new Map(targets.map(t => [t, boxOfStyle(t)])), started: false };
    }

    /** At each movement; only the 1st one is reported */
    function moving() {
        const operation = operationRef.current;
        if (operation && !operation.started) {
            operation.started = true;
            onLayoutStart();
        }
    }

    function end(targets: LayoutTarget[]) {
        const operation = operationRef.current;
        operationRef.current = undefined;
        if (!operation) {
            return;
        }
        // a simple click (no movement) => nothing reported. A movement that snapped back (nothing changed) => reported anyway: the start was
        const changes: LayoutChange[] = targets.map(target => ({ target, before: operation.before.get(target) ?? boxOfStyle(target), box: boxOfStyle(target) }));
        if (operation.started) {
            onLayoutEnd(changes, { kind: operation.kind, direction: operation.direction });
        }
    }

    return <>
        <div ref={gridOriginRef} style={{ position: "absolute", inset: 0, pointerEvents: "none" }} />
        <Moveable
            ref={moveableRef}
            target={selected}
            draggable={true}
            throttleDrag={1}
            edgeDraggable={false}
            resizable={true}
            keepRatio={false}
            throttleResize={1}
            renderDirections={["nw", "n", "ne", "w", "e", "sw", "s", "se"]}
            origin={false}

            snappable={true}
            snapContainer={gridOriginRef}
            snapGridWidth={gridSize}
            snapGridHeight={gridSize}
            snapDirections={directions}
            elementSnapDirections={directions}
            elementGuidelines={selectableTargets().filter(t => !selected.includes(t))}

            onDragStart={e => start([e.target], "move")}
            onDrag={e => { moving(); applyDrag(e); }}
            onDragGroupStart={e => start(e.targets, "move")}
            onDragGroup={e => { moving(); e.events.forEach(applyDrag); }}
            onResizeStart={e => start([e.target], "resize", e.direction)}
            onResize={e => { moving(); applyResize(e); }}
            onResizeGroupStart={e => start(e.targets, "resize", e.direction)}
            onResizeGroup={e => { moving(); e.events.forEach(applyResize); }}
            onRenderEnd={e => e.isDrag && end([e.target])}
            onRenderGroupEnd={e => e.isDrag && end(e.targets)}

            // A click inside a group selection => (de)select the clicked element, e.g. w/ shift
            onClickGroup={e => selectoRef.current?.clickTarget(e.inputEvent, e.inputTarget)}
        />
        <Selecto
            ref={selectoRef}
            dragContainer={area}
            selectableTargets={[selectableTargets]}
            hitRate={0}
            ratio={0}
            selectByClick={true}
            selectFromInside={false}
            toggleContinueSelect={["shift"]}
            onDragStart={e => {
                const target = e.inputEvent.target as Element;
                // Drag on a handle or on a selected element => Moveable's business (move / resize), not a marquee
                if (moveableRef.current?.isMoveableElement(target) || selected.some(t => t === target || t.contains(target))) {
                    e.stop();
                }
            }}
            onSelect={e => {
                if (!e.isDragStartEnd) {
                    onSelectedChange(e.selected);
                }
            }}
            onSelectEnd={e => {
                if (e.isDragStartEnd) {
                    // Mouse down on a not selected element + drag => select it and move it at once
                    e.inputEvent.preventDefault();
                    moveableRef.current?.waitToChangeTarget().then(() => moveableRef.current?.dragStart(e.inputEvent));
                }
                onSelectedChange(e.selected);
            }}
        />
    </>;
}
