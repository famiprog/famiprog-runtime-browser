// CdnProvider for esm.sh.
// esm.sh serves packages already converted to ESM (CJS included, w/ named exports + default), and the
// modules import their deps by absolute path ("/react@19.3.1/es2020/react.mjs"); so resolving is trivial.
//
// Deps are imported by semver range ("/react@^19.2.0?target=es2020"), but such a URL is only a stub
// re-exporting an exact version => different ranges resolving to the same version share the code.
// Don't use "?deps=": it changes the paths ("/X-ZHJl.../") => duplicates vs. modules imported w/o it.
import { EXACT_VERSION, resolveUrl, splitSpecifier, type CdnProvider, type Versions } from "./CdnProvider.ts";

export interface EsmShOptions {
    versions: Versions;
    origin?: string;
    /** esm.sh build target */
    target?: string;
    /** esm.sh development builds (e.g. React w/ warnings) */
    dev?: boolean;
}

export function esmShCdn({ versions, origin = "https://esm.sh", target = "es2020", dev = false }: EsmShOptions): CdnProvider {
    const query = `?target=${target}${dev ? "&dev" : ""}`;

    /** "@mantine/core/styles.css" => "@mantine/core@^9.5.2/styles.css" */
    const withVersion = (path: string) => {
        const { name, subpath } = splitSpecifier(path);
        const range = versions[name];
        return (range ? `${name}@${range}` : name) + (subpath ? `/${subpath}` : "");
    };
    const packageRegExp = new RegExp(`^/((?:@[^/]+/)?[^/@]+)@(${EXACT_VERSION})/`);

    return {
        name: "esm.sh",
        moduleUrl: async (specifier) => `${origin}/${withVersion(specifier)}${query}`,
        assetUrl: async (path) => `${origin}/${withVersion(path)}`,
        // bare import: normally not present in esm.sh output
        resolve: (path, importerUrl) => resolveUrl(path, importerUrl, bare => `${origin}/${bare}`),
        packageOf: (url) => {
            // exact version + "/" => real module; "/react@^19.2.0?..." (stub) is skipped
            const m = packageRegExp.exec(new URL(url).pathname);
            return m ? { name: m[1], version: m[2] } : undefined;
        },
    };
}
