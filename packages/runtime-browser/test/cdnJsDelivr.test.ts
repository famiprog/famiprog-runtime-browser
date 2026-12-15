// Via bundleVendor(), w/ a fake jsDelivr (CDN + data API).
import { expect, test } from "@playwright/test";
import * as esbuild from "esbuild-wasm";
import { bundleVendor } from "../src/esbuildWasm/bundleVendor.ts";
import { jsDelivrCdn } from "../src/esbuildWasm/cdnJsDelivr.ts";
import { ESW_EsbuildWasmTad } from "../src/featurebookTs/ESW_EsbuildWasmTad";
import { countEvaluation, evaluations, fakeCdn, paths, text, writeBundle } from "./fakeCdn";

export let test_jsDelivrCdn_moduleUrl: any;
export let test_jsDelivrCdn_moduleUrl_no_version: any;
export let test_jsDelivrCdn_assetUrl: any;
export let test_jsDelivrCdn_packageDirUrl: any;
export let test_jsDelivrCdn_dedupe: any;

const JSD = "https://cdn.jsdelivr.test";
const JSD_DATA = "https://data.jsdelivr.test";

test.afterAll(() => esbuild.stop());

test.describe("cdnJsDelivr", () => {

    test_jsDelivrCdn_moduleUrl = test("jsDelivrCdn().moduleUrl(): ranges resolved to exact versions => no duplicates", async () => {
        new ESW_EsbuildWasmTad().feature_CDN_providers();
        const key = "__evaluations_jsDelivr_b";
        // as jsDelivr does: `a` imports `b` by exact version; the range URL `b@^2` is served too (w/o redirect)
        const cdn = fakeCdn({
            [`${JSD_DATA}/v1/packages/npm/a/resolved?specifier=%5E1`]: `{ "version": "1.2.0" }`,
            [`${JSD_DATA}/v1/packages/npm/b/resolved?specifier=%5E2`]: `{ "version": "2.0.0" }`,
            [`${JSD}/npm/a@1.2.0/+esm`]: `import { b } from "/npm/b@2.0.0/+esm"; export const a = () => "a+" + b();`,
            [`${JSD}/npm/b@2.0.0/+esm`]: `${countEvaluation(key)} export const b = () => "b";`,
            [`${JSD}/npm/b@^2/+esm`]: `${countEvaluation(key)} export const b = () => "b";`,
        });

        const result = await bundleVendor({ esbuild, cdn: jsDelivrCdn({ versions: { a: "^1", b: "^2" }, origin: JSD, dataOrigin: JSD_DATA }), specifiers: ["a", "b"], fetch: cdn.fetch });

        expect(cdn.fetched).toContain(`${JSD}/npm/a@1.2.0/+esm`);
        expect(cdn.fetched.filter(u => u.startsWith(JSD) && u.includes("@^"))).toEqual([]);
        // `b`: entry + imported by `a` => bundled once
        const importBundle = writeBundle(result);
        expect((await importBundle("a.js")).a()).toBe("a+b");
        expect((await importBundle("b.js")).b()).toBe("b");
        expect(evaluations(key)).toBe(1);
        expect(result.duplicates).toEqual([]);
    });

    test_jsDelivrCdn_dedupe = test("jsDelivrCdn(): dedupe of the exact versions of \"+esm\" (e.g. from the lib's devDependencies)", async () => {
        new ESW_EsbuildWasmTad().feature_CDN_providers();
        // as jsDelivr does: `lib` is built w/ the versions of its own package.json => `r@16`, `r/sub@16`; and `other@1` (not declared by the app)
        const cdn = fakeCdn({
            [`${JSD_DATA}/v1/packages/npm/lib/resolved?specifier=%5E1`]: `{ "version": "1.0.0" }`,
            [`${JSD_DATA}/v1/packages/npm/r/resolved?specifier=%5E19`]: `{ "version": "19.3.1" }`,
            [`${JSD}/npm/lib@1.0.0/+esm`]: `import { r } from "/npm/r@16.14.0/+esm"; import { sub } from "/npm/r@16.14.0/sub/+esm"; import { other } from "/npm/other@1.0.0/+esm"; export const lib = () => [r, sub, other].join("+");`,
            [`${JSD}/npm/r@19.3.1/+esm`]: `export const r = "r19";`,
            [`${JSD}/npm/r@19.3.1/sub/+esm`]: `export const sub = "sub19";`,
            [`${JSD}/npm/r@16.14.0/+esm`]: `export const r = "r16";`,
            [`${JSD}/npm/r@16.14.0/sub/+esm`]: `export const sub = "sub16";`,
            [`${JSD}/npm/other@1.0.0/+esm`]: `export const other = "other1";`,
        });

        const result = await bundleVendor({ esbuild, cdn: jsDelivrCdn({ versions: { lib: "^1", r: "^19" }, origin: JSD, dataOrigin: JSD_DATA }), specifiers: ["lib", "r"], fetch: cdn.fetch });

        expect((await writeBundle(result)("lib.js")).lib()).toBe("r19+sub19+other1");
        expect(cdn.fetched.filter(u => u.includes("@16"))).toEqual([]);
        expect(result.duplicates).toEqual([]);
        expect(result.overrides).toEqual(["r: 16.14.0 => 19.3.1 (by lib@1.0.0)"]);
    });

    test_jsDelivrCdn_moduleUrl_no_version = test("jsDelivrCdn().moduleUrl(): no matching version => error", async () => {
        new ESW_EsbuildWasmTad().feature_CDN_providers();
        const cdn = fakeCdn({ [`${JSD_DATA}/v1/packages/npm/a/resolved?specifier=%5E9`]: `{ "version": null }` });

        await expect(bundleVendor({ esbuild, cdn: jsDelivrCdn({ versions: { a: "^9" }, origin: JSD, dataOrigin: JSD_DATA }), specifiers: ["a"], fetch: cdn.fetch }))
            .rejects.toThrow(`jsDelivr: no version of "a" matches "^9"`);
    });

    test_jsDelivrCdn_assetUrl = test("jsDelivrCdn().assetUrl(): scoped package, copied as is", async () => {
        new ESW_EsbuildWasmTad().feature_CDN_providers();
        const css = `.ui { color: red }`;
        const cdn = fakeCdn({
            [`${JSD_DATA}/v1/packages/npm/@s/ui/resolved?specifier=%5E1`]: `{ "version": "1.0.0" }`,
            [`${JSD}/npm/@s/ui@1.0.0/+esm`]: `export const ui = 1;`,
            [`${JSD}/npm/@s/ui@1.0.0/styles.css`]: css,
        });

        const result = await bundleVendor({ esbuild, cdn: jsDelivrCdn({ versions: { "@s/ui": "^1" }, origin: JSD, dataOrigin: JSD_DATA }), specifiers: ["@s/ui"], assets: ["@s/ui/styles.css"], fetch: cdn.fetch });

        expect(paths(result)).toEqual(["@s/ui.js", "@s/ui/styles.css"]);
        expect(text(result, "@s/ui/styles.css")).toBe(css);
    });

    test_jsDelivrCdn_packageDirUrl = test("jsDelivrCdn().packageDirUrl(): import map only npm packages => the raw files, of the exact version", async () => {
        new ESW_EsbuildWasmTad().feature_IMO_import_map_only_dependencies();
        const cdn = fakeCdn({
            [`${JSD_DATA}/v1/packages/npm/@x/rtb-react/resolved?specifier=%5E0.1.0`]: `{ "version": "0.1.3" }`,
            [`${JSD_DATA}/v1/packages/npm/nope/resolved?specifier=%5E9`]: `{ "version": null }`,
        });
        const provider = jsDelivrCdn({ versions: {}, origin: JSD, dataOrigin: JSD_DATA });

        expect(await provider.packageDirUrl("@x/rtb-react", "^0.1.0", cdn.fetch)).toBe(`${JSD}/npm/@x/rtb-react@0.1.3/`);
        // as is => the SW transpiles it, w/ "@keepSource"
        expect(provider.importMapOnlyModuleUrl(`${JSD}/npm/@x/rtb-react@0.1.3/src/index.ts`)).toBe(`${JSD}/npm/@x/rtb-react@0.1.3/src/index.ts`);
        await expect(provider.packageDirUrl("nope", "^9", cdn.fetch)).rejects.toThrow(`jsDelivr: no version of "nope" matches "^9"`);
    });
});
