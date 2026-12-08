// Node runner of bundleVendor.ts: input = a package.json; output = a dir, served next to the app and referenced by its import map.
// Used by cli.ts and by the tests.
import * as esbuild from "esbuild-wasm";
import type * as Esbuild from "esbuild-wasm";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { bundleVendor, type BundleVendorResult } from "../bundleVendor.ts";
import { assetsOf, CDNS, specifiersOf, type CdnName, type VendorPackageJson } from "../vendorPackageJson.ts";

export interface BundleVendorToDirOptions {
    packageJsonPath: string;
    outDir: string;
    cdn: CdnName;
    /** Development builds (if the CDN has them) and not minified */
    dev?: boolean;
    /** See `bundleVendor()` */
    esbuildOptions?: Esbuild.BuildOptions;
    log?: (msg: string) => void;
}

/** Bundles, then replaces `outDir` w/ the result. */
export async function bundleVendorToDir({ packageJsonPath, outDir, cdn, dev = false, esbuildOptions, log }: BundleVendorToDirOptions): Promise<BundleVendorResult & { specifiers: string[] }> {
    const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8")) as VendorPackageJson;
    const specifiers = specifiersOf(packageJson);
    const result = await bundleVendor({
        esbuild,
        cdn: CDNS[cdn](packageJson.dependencies, dev),
        specifiers,
        assets: assetsOf(packageJson),
        esbuildOptions: { minify: !dev, ...esbuildOptions },
        log,
    });

    rmSync(outDir, { recursive: true, force: true });
    for (const f of result.files) {
        const path = join(outDir, f.path);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, f.contents);
    }
    return { ...result, specifiers };
}

/** esbuild-wasm runs in the background; stop it, otherwise Node doesn't exit. */
export async function stopEsbuild() {
    await esbuild.stop();
}
