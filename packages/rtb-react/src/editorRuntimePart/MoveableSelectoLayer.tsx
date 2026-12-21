import { useEffect, useRef } from "react";
import Moveable, { type OnDrag, type OnResize } from "react-moveable";
import Selecto from "react-selecto";
import type { LayoutBox, LayoutChange, LayoutTarget, MoveResizeLayerProps } from "./MoveResizeLayer.ts";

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

/**
 * Targets not yet absolute (e.g. in the normal flow) => absolute, w/ their current box. All are measured first, then changed
 * (otherwise changing one would move the next ones).
 */
function makeAbsolute(targets: LayoutTarget[], area: HTMLElement) {
    const toChange = targets.filter(t => getComputedStyle(t).position !== "absolute").map(t => ({ t, box: boxOf(t, area) }));
    for (const { t, box } of toChange) {
        Object.assign(t.style, {
            position: "absolute",
            left: box.left + "px",
            top: box.top + "px",
            width: box.width + "px",
            height: box.height + "px",
        });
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

function layoutChanges(targets: LayoutTarget[]): LayoutChange[] {
    return targets.map(target => ({ target, box: boxOfStyle(target) }));
}

function applyResize(e: OnResize) {
    e.target.style.width = Math.round(e.width) + "px";
    e.target.style.height = Math.round(e.height) + "px";
    // Resize from the left / top edges also moves the target
    applyDrag(e.drag);
}

/** The default implementation of `MoveResizeLayerProps` (see there for the contract), w/ `react-moveable` (handles, move, resize, snap) + `react-selecto` (click, shift + click, marquee) */
export function MoveableSelectoLayer({ area, selectableTargets, selected, onSelectedChange, gridSize, onLayoutEnd }: MoveResizeLayerProps) {
    const moveableRef = useRef<Moveable>(null);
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

            onDragStart={e => makeAbsolute([e.target], area)}
            onDrag={applyDrag}
            onDragGroupStart={e => makeAbsolute(e.targets, area)}
            onDragGroup={e => e.events.forEach(applyDrag)}
            onResizeStart={e => makeAbsolute([e.target], area)}
            onResize={applyResize}
            onResizeGroupStart={e => makeAbsolute(e.targets, area)}
            onResizeGroup={e => e.events.forEach(applyResize)}
            onRenderEnd={e => e.isDrag && onLayoutEnd(layoutChanges([e.target]))}
            onRenderGroupEnd={e => e.isDrag && onLayoutEnd(layoutChanges(e.targets))}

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
