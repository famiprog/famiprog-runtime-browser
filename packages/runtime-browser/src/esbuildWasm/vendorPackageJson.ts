// The input of the vendor bundle (a package.json) => what to bundle; and the import map pointing to the result.
// Isomorphic (Node + browser).
import type { CdnProvider, Versions } from "./CdnProvider.ts";
import { esmShCdn } from "./cdnEsmSh.ts";
import { jsDelivrCdn } from "./cdnJsDelivr.ts";

export const CDNS = {
    esmsh: (versions: Versions, dev: boolean) => esmShCdn({ versions, dev }),
    jsDelivr: (versions: Versions, _dev: boolean) => jsDelivrCdn({ versions }),
} satisfies Record<string, (versions: Versions, dev: boolean) => CdnProvider>;

export type CdnName = keyof typeof CDNS;

/** jsDelivr: serves the raw files of the "import map only" npm packages => "@keepSource" works there too (see cdnEsmSh.ts) */
export const DEFAULT_CDN: CdnName = "jsDelivr";

/**
 * Besides `dependencies` (names => specifiers, ranges => versions), an optional `vendorBundle`
 * section, for what can't be expressed w/ `dependencies`.
 */
export interface VendorPackageJson {
    dependencies: Versions;
    vendorBundle?: {
        /** Subpath imports, e.g. "react/jsx-runtime" (emitted by the JSX transform), "react-dom/client" */
        extraSpecifiers?: string[];
        /** Copied as is, e.g. "@mantine/core/styles.css" */
        assets?: string[];
    };
}

/** E.g. "@types/react": only .d.ts files, for the IDE / tsc; no JS => nothing to bundle (the CDN answers w/ 404) */
export function isTypesOnly(dep: string): boolean {
    return dep.startsWith("@types/");
}

export function specifiersOf(packageJson: VendorPackageJson): string[] {
    return [...Object.keys(packageJson.dependencies).filter(dep => !isTypesOnly(dep)), ...packageJson.vendorBundle?.extraSpecifiers ?? []];
}

export function assetsOf(packageJson: VendorPackageJson): string[] {
    return packageJson.vendorBundle?.assets ?? [];
}

/**
 * Import map entries pointing to the bundle, e.g. "react-dom/client" => "<dirUrl>react-dom/client.js".
 * Same layout as the output of `bundleVendor()`: one file per specifier.
 * @param dirUrl  where the bundle is served; ends w/ "/"
 */
export function importMapOf(packageJson: VendorPackageJson, dirUrl: string): { imports: Record<string, string> } {
    if (!dirUrl.endsWith("/")) throw new Error(`dirUrl should end w/ "/": ${dirUrl}`);
    return { imports: Object.fromEntries(specifiersOf(packageJson).map(spec => [spec, `${dirUrl}${spec}.js`])) };
}
