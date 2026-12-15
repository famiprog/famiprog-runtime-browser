// CdnProvider for esm.sh.
// esm.sh serves packages already converted to ESM (CJS included, w/ named exports + default), and the
// modules import their deps by absolute path ("/react@19.3.1/es2020/react.mjs"); so resolving is trivial.
//
// Deps are imported by semver range ("/react@^19.2.0?target=es2020"), but such a URL is only a stub
// re-exporting an exact version => different ranges resolving to the same version share the code.
// Don't use "?deps=": it changes the paths ("/X-ZHJl.../") => duplicates vs. modules imported w/o it.
//
// "Import map only" npm packages (not bundled, see packageJsonTree.ts): a file of a package is served built, w/ its bare imports rewritten to
// esm.sh URLs ("react" => "/react@^19?target=...") => a 2nd React, besides the one of the bundle. Hence "?external=*": the bare
// imports stay bare (=> the import map); but esm.sh bundles the relative imports in it, minified => no "@keepSource" (the
// SW sees only a stub). "?raw": the file as is, but its relative imports ("./x.ts", w/o "?raw") are built => 2nd React.
// For "@keepSource" in the import map only npm packages => jsDelivr (raw files).
import { EXACT_VERSION, packageUrlParser, resolveUrl, splitSpecifier, type CdnFetch, type CdnProvider, type Versions } from "./CdnProvider.ts";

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

    /** "/react@^19/package.json" => 302 => "/react@19.3.1/package.json" => "https://esm.sh/react@19.3.1/" */
    const packageDirUrl = async (name: string, range: string, fetch: CdnFetch) => {
        const response = await fetch(`${origin}/${name}@${encodeURIComponent(range)}/package.json`);
        if (!response.ok) throw new Error(`esm.sh: no version of "${name}" matches "${range}" (HTTP ${response.status})`);
        return new URL("./", response.url).href;
    };
    const packageUrl = packageUrlParser("/");

    return {
        name: "esm.sh",
        versions,
        moduleUrl: async (specifier) => `${origin}/${withVersion(specifier)}${query}`,
        assetUrl: async (path) => `${origin}/${withVersion(path)}`,
        // bare import: normally not present in esm.sh output
        resolve: (path, importerUrl) => resolveUrl(path, importerUrl, bare => `${origin}/${bare}`),
        packageOf: (url) => {
            // exact version + "/" => real module; "/react@^19.2.0?..." (stub) is skipped
            const m = packageRegExp.exec(new URL(url).pathname);
            return m ? { name: m[1], version: m[2] } : undefined;
        },
        // deps imported via stubs: by range ("/b@^2?target=..."), or w/o version (=> latest; "/react?target=...")
        packageUrl,
        resolveVersion: async (name, range, fetch) => packageUrl(await packageDirUrl(name, range, fetch))!.version,
        // a range => 302 to the exact version
        packageDirUrl,
        importMapOnlyModuleUrl: fileUrl => `${fileUrl}${query}&external=*`,
    };
}
