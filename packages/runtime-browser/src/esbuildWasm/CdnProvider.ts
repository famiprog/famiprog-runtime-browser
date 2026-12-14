// Knows how a CDN names things: the only CDN specific part of the bundler (see bundleVendor.ts).
// Implementations: cdnEsmSh.ts, cdnJsDelivr.ts.
//
// What we expect from a CDN:
// 1. a module's imports are URLs (absolute or relative), not bare names => we don't need an npm resolver;
// 2. the modules we bundle have exact versions => the same package is not bundled twice (e.g. 2 Reacts => broken hooks);
// 3. browser builds (`process.env.NODE_ENV` replaced, `exports` / `browser` conditions applied);
// 4. CORS headers (for the browser mode).
// ESM is not required: esbuild converts CommonJS itself.
//
// The CDN also serves the "import map only" npm packages, not bundled (see `packageDirUrl()`); but not in "node_modules" mode
// (see packageJsonTree.ts). Not GitHub deps (to come): via raw GitHub URLs.

/** Fetch as done by the bundler: each URL once, w/ retries and a concurrency limit. */
export type CdnFetch = (url: string) => Promise<Response>;

export interface CdnProvider {
    name: string;
    /** E.g. "react/jsx-runtime" => URL of an ESM module exporting it. May use `fetch`, e.g. to resolve a semver range. */
    moduleUrl(specifier: string, fetch: CdnFetch): Promise<string>;
    /** E.g. "@mantine/core/styles.css" => URL of the raw file. */
    assetUrl(path: string, fetch: CdnFetch): Promise<string>;
    /** An import found in a fetched module => absolute URL. `importerUrl` is the final one (after redirects). */
    resolve(path: string, importerUrl: string): string;
    /** For the duplicates check; `undefined` if the URL is not a module of an exact package version (e.g. a stub). */
    packageOf(url: string): PackageVersion | undefined;

    // "Import map only" npm packages (see packageJsonTree.ts): NOT bundled, but imported from the CDN, via the import map

    /**
     * E.g. ("@famiprog/rtb-react", "^0.1.0") => "https://cdn.jsdelivr.net/npm/@famiprog/rtb-react@0.1.3/": the dir of the exact version, w/ the files as
     * published (its package.json is read from here). Exact => immutable (cacheable), and its relative imports stay in that version.
     */
    packageDirUrl(name: string, range: string, fetch: CdnFetch): Promise<string>;
    /**
     * A file of `packageDirUrl()` (e.g. the entry) => the URL to put in the import map. Its bare imports (e.g. "react") must
     * stay bare, so they go through the import map, to the bundle (else e.g. 2 Reacts => broken hooks).
     */
    importMapOnlyModuleUrl(fileUrl: string): string;
}

export interface PackageVersion {
    name: string;
    version: string;
}

/** Package name => semver range, e.g. `dependencies` from `package.json`. A missing package => latest. */
export type Versions = Record<string, string>;

/** "@mantine/core/styles.css" => { name: "@mantine/core", subpath: "styles.css" }; "react" => { name: "react", subpath: "" } */
export function splitSpecifier(specifier: string): { name: string; subpath: string } {
    const parts = specifier.split("/");
    const n = specifier.startsWith("@") ? 2 : 1;
    return { name: parts.slice(0, n).join("/"), subpath: parts.slice(n).join("/") };
}

/** Relative or absolute path / URL => resolved against the importer. Bare names => `bare()`. */
export function resolveUrl(path: string, importerUrl: string, bare: (path: string) => string): string {
    return /^(\.{0,2}\/|https?:)/.test(path) ? new URL(path, importerUrl).href : bare(path);
}

/** Exact version, e.g. "19.3.1" or "1.0.0-beta.2"; not "^19", "19", "latest". */
export const EXACT_VERSION = String.raw`\d+\.\d+\.\d+[^/?]*`;
