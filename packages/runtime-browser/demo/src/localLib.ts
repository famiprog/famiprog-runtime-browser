/**
 * A local lib (not in package.json => not in the vendor bundle), imported by a bare specifier: `@demo/local-lib`.
 * Mapped by the `<script type="importmap-extra">` of `indexBundleInBrowserAndCache.html`. Transpiled by the SW (`.ts`).
 */
export function localLibMessage(): string {
    const message: string = "Loaded from @demo/local-lib (importmap-extra)";
    return message;
}
