// The link between the selected targets and the ids (`data-compName`) known by the host. Cf. `ERP_EditorRuntimePartTad.feature_M_main`.
// No React, no DOM API besides `===` => testable alone.
import type { IllegalElement } from "./runtimeToHostProtocol.ts";

/** The ids of `targets` (w/o duplicates, in the order of `targets`); the targets w/o id are skipped (the host can't link them) */
export function idsOf<T>(targets: readonly T[], idOf: (target: T) => string | undefined): string[] {
    return [...new Set(targets.map(idOf).filter((id): id is string => id !== undefined))];
}

/** The targets having one of `ids` */
export function targetsOf<T>(all: readonly T[], ids: readonly string[], idOf: (target: T) => string | undefined): T[] {
    const wanted = new Set(ids);
    return all.filter(target => {
        const id = idOf(target);
        return id !== undefined && wanted.has(id);
    });
}

/**
 * Why `elements[index]` is illegal (cf. `UI_UiEditorTad.feature_M_RISA_message_runtime_illegal_select_attempt`), or `undefined` if legal (or not an
 * element, e.g. a text child => a hole in `elements`).
 */
export function illegalOf(elements: ReadonlyArray<{ id: string | undefined, tag: string } | undefined>, index: number): IllegalElement | undefined {
    const e = elements[index];
    if (e === undefined) {
        return undefined;
    }
    const same = elements.filter(other => other !== undefined && other.id === e.id);
    const position = { count: same.length, index: same.indexOf(e) };
    if (e.id === undefined) {
        return { reason: "noName", tag: e.tag, ...position };
    }
    return same.length > 1 ? { reason: "duplicateName", tag: e.tag, name: e.id, ...position } : undefined;
}
