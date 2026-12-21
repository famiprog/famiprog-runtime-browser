// The link between the selected targets and the ids (`data-compName`) known by the host. Cf. `ERP_EditorRuntimePartTad.feature_M_main`.
// No React, no DOM API besides `===` => testable alone.

/** The ids of `targets` (w/o duplicates, in the order of `targets`); the targets w/o id are skipped (the host can't link them) */
export function idsOf<T>(targets: readonly T[], idOf: (target: T) => string | undefined): string[] {
    return [...new Set(targets.map(idOf).filter((id): id is string => id !== undefined))];
}

/** The targets having one of `ids`; an id on several targets => all of them */
export function targetsOf<T>(all: readonly T[], ids: readonly string[], idOf: (target: T) => string | undefined): T[] {
    const wanted = new Set(ids);
    return all.filter(target => {
        const id = idOf(target);
        return id !== undefined && wanted.has(id);
    });
}

/**
 * The user changed the selection from `previous` to `next` => the selection to keep: same id on several targets => selecting one selects
 * all; deselecting one (e.g. shift + click) deselects all. The targets w/o id: as in `next`.
 */
export function withSameIds<T>(all: readonly T[], previous: readonly T[], next: readonly T[], idOf: (target: T) => string | undefined): T[] {
    const removedIds = new Set(idsOf(previous.filter(target => !next.includes(target)), idOf));
    const keptIds = idsOf(next, idOf).filter(id => !removedIds.has(id));
    const linked = targetsOf(all, keptIds, idOf);
    // in the order of `all`, as the user sees them
    return all.filter(target => linked.includes(target) || (idOf(target) === undefined && next.includes(target)));
}
