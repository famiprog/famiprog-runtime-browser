// Usage: yarn bundle-vendor <package.json> <outDir> [--cdn jsDelivr|esmsh] [--dev] [--verbose]
// E.g.   yarn bundle-vendor demo/package.json demo/vendor-bundle-esmsh --cdn esmsh
import { parseArgs } from "node:util";
import { CDNS, DEFAULT_CDN, type CdnName } from "../vendorPackageJson.ts";
import { bundleVendorToDir, stopEsbuild } from "./bundleVendorToDir.ts";

const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
        cdn: { type: "string", default: DEFAULT_CDN },
        dev: { type: "boolean", default: false },
        verbose: { type: "boolean", default: false },
    },
});
const [packageJsonPath, outDir] = positionals;
if (!packageJsonPath || !outDir || !(values.cdn in CDNS)) {
    console.error(`Usage: bundle-vendor <package.json> <outDir> [--cdn ${Object.keys(CDNS).join("|")}] [--dev] [--verbose]`);
    process.exit(1);
}

const start = Date.now();
try {
    const { files, metafile, requests, duplicates, overrides } = await bundleVendorToDir({
        packageJsonPath, outDir, cdn: values.cdn as CdnName, dev: values.dev, log: values.verbose ? console.log : undefined,
    });
    for (const [file, out] of Object.entries(metafile.outputs)) {
        if (!out.entryPoint) continue;
        console.log(`${file.replace("__out__/", `${outDir}/`).padEnd(50)} ${String(out.exports.length).padStart(5)} exports  ${(out.bytes / 1024).toFixed(0).padStart(6)} KB`);
    }
    console.log(`${files.length} files, ${requests} requests, ${((Date.now() - start) / 1000).toFixed(1)} s`);
    for (const o of overrides) console.log(`Version overridden w/ the app's one (to avoid duplicates) ${o}`);
    for (const d of duplicates) console.warn(`WARNING duplicated package (several versions bundled) ${d}`);
} finally {
    await stopEsbuild();
}
