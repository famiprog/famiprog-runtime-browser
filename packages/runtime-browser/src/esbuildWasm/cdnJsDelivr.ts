// CdnProvider for jsDelivr, w/ its "+esm" endpoint: "https://cdn.jsdelivr.net/npm/react-dom@19.3.1/client/+esm".
// Like esm.sh: jsDelivr builds the package as ESM (Rollup; CJS converted), and the deps are imported by
// absolute path, w/ exact versions ("/npm/react@19.3.1/+esm").
//
// Unlike esm.sh: a URL w/ a semver range ("/npm/react@^19/+esm") is NOT a stub re-exporting the exact version, nor a
// redirect; it serves the code directly. So if we used it as entry point, while react-dom imports "/npm/react@19.3.1/+esm",
// esbuild would see 2 different modules => React bundled twice. Hence the ranges are first resolved to exact versions,
// w/ the jsDelivr data API.
import { EXACT_VERSION, packageUrlParser, resolveUrl, splitSpecifier, type CdnFetch, type CdnProvider, type PackageVersion, type Versions } from "./CdnProvider.ts";

export interface JsDelivrOptions {
    versions: Versions;
    origin?: string;
    /** The data API, used to resolve semver ranges */
    dataOrigin?: string;
}

export function jsDelivrCdn({ versions, origin = "https://cdn.jsdelivr.net", dataOrigin = "https://data.jsdelivr.com" }: JsDelivrOptions): CdnProvider {
    /** "name@range" => Promise<exact version> */
    const exactVersions = new Map<string, Promise<string>>();

    /** Via the data API */
    const resolveVersion = (name: string, range: string, fetch: CdnFetch): Promise<string> => {
        const key = `${name}@${range}`;
        if (!exactVersions.has(key)) {
            exactVersions.set(key, (async () => {
                const response = await fetch(`${dataOrigin}/v1/packages/npm/${name}/resolved?specifier=${encodeURIComponent(range)}`);
                const { version } = await response.json() as { version: string | null };
                if (!version) throw new Error(`jsDelivr: no version of "${name}" matches "${range}"`);
                return version;
            })());
        }
        return exactVersions.get(key)!;
    };
    const exactVersion = (name: string, fetch: CdnFetch) => resolveVersion(name, versions[name] ?? "latest", fetch);

    /** "react-dom/client" => "https://cdn.jsdelivr.net/npm/react-dom@19.3.1/client" */
    const urlOf = async (path: string, fetch: CdnFetch) => {
        const { name, subpath } = splitSpecifier(path);
        return `${origin}/npm/${name}@${await exactVersion(name, fetch)}${subpath ? `/${subpath}` : ""}`;
    };
    const packageRegExp = new RegExp(`^/npm/((?:@[^/]+/)?[^/@]+)@(${EXACT_VERSION})/`);
    const packageOf = (url: string): PackageVersion | undefined => {
        const m = packageRegExp.exec(new URL(url).pathname);
        return m ? { name: m[1], version: m[2] } : undefined;
    };

    return {
        name: "jsDelivr",
        versions,
        moduleUrl: async (specifier, fetch) => `${await urlOf(specifier, fetch)}/+esm`,
        assetUrl: urlOf,
        // bare import: normally not present in jsDelivr "+esm" output
        resolve: (path, importerUrl) => resolveUrl(path, importerUrl, bare => `${origin}/npm/${bare}/+esm`),
        packageOf,
        // "+esm" imports deps w/ the exact versions of the lib's own package.json, even if only in `devDependencies`
        packageUrl: packageUrlParser("/npm/"),
        resolveVersion,
        // the raw files, as published (e.g. .ts) => transpiled by our SW => "@keepSource" works; bare imports untouched
        packageDirUrl: async (name, range, fetch) => `${origin}/npm/${name}@${await resolveVersion(name, range, fetch)}/`,
        importMapOnlyModuleUrl: fileUrl => fileUrl,
    };
}
