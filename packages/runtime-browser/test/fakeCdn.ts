// For the unit tests of src/esbuildWasm: a fake CDN (in memory) => fast, deterministic, offline.
// The bundles are written in a temp dir and imported by Node => we test that they run, not only how they look.
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import type { BundleVendorResult } from "../src/esbuildWasm/bundleVendor.ts";

export type Route = string | { redirectTo: string } | { statuses: number[]; body: string };

/**
 * Fetch serving `routes` (url => body), like a CDN would. Records the fetched URLs (decoded). Unknown URL => 404.
 * Matches decoded URLs too: `new URL()` (i.e. resolving imports) encodes e.g. "^" => "%5E"; real CDNs accept both.
 */
export function fakeCdn(routes: Record<string, Route>) {
    const fetched: string[] = [];
    const fetch = async (input: string | URL | Request): Promise<Response> => {
        const url = String(input) in routes ? String(input) : decodeURI(String(input));
        fetched.push(decodeURI(url));
        let route = routes[url];
        if (route === undefined) return new Response("Not found", { status: 404 });
        let finalUrl = url;
        if (typeof route === "object" && "redirectTo" in route) {
            finalUrl = route.redirectTo;
            route = routes[finalUrl] as string;
        }
        if (typeof route === "object" && "statuses" in route) {
            const status = route.statuses.shift() ?? 200;
            if (status !== 200) return new Response("Try later", { status });
            route = route.body;
        }
        return withUrl(new Response(route as string), finalUrl);
    };
    return { fetch: fetch as typeof globalThis.fetch, fetched };
}

/** `url` is read-only, and "" for a constructed Response; kept by `clone()`, as for a real one */
function withUrl(response: Response, url: string): Response {
    const clone = response.clone.bind(response);
    Object.defineProperty(response, "url", { value: url });
    Object.defineProperty(response, "clone", { value: () => withUrl(clone(), url) });
    return response;
}

/** Writes the bundle in a new temp dir; returns a function that imports a file of it. */
export function writeBundle({ files }: BundleVendorResult) {
    const dir = mkdtempSync(join(tmpdir(), "bundleVendor-"));
    for (const f of files) {
        mkdirSync(dirname(join(dir, f.path)), { recursive: true });
        writeFileSync(join(dir, f.path), f.contents);
    }
    return (path: string) => import(pathToFileURL(join(dir, path)).href);
}

export const text = ({ files }: BundleVendorResult, path: string) => new TextDecoder().decode(files.find(f => f.path === path)!.contents);
export const paths = ({ files }: BundleVendorResult) => files.map(f => f.path).sort();
/** Global counter incremented by a module each time it is evaluated => 2 copies of the module => 2 */
export const evaluations = (key: string) => (globalThis as any)[key] as number | undefined;
export const countEvaluation = (key: string) => `globalThis.${key} = (globalThis.${key} ?? 0) + 1;`;
