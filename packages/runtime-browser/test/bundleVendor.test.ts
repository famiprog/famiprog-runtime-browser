import { expect, test } from "@playwright/test";
import * as esbuild from "esbuild-wasm";
import { bundleVendor } from "../src/esbuildWasm/bundleVendor.ts";
import { esmShCdn } from "../src/esbuildWasm/cdnEsmSh.ts";
import { jsDelivrCdn } from "../src/esbuildWasm/cdnJsDelivr.ts";
import { ESW_EsbuildWasmTad } from "../src/featurebookTs/ESW_EsbuildWasmTad";
import { countEvaluation, evaluations, fakeCdn, paths, text, writeBundle } from "./fakeCdn";

export let test_bundleVendor_layout: any;
export let test_bundleVendor_redirect: any;
export let test_bundleVendor_duplicates: any;
export let test_bundleVendor_dedupe: any;
export let test_bundleVendor_cjs: any;
export let test_bundleVendor_jsonImportAttributes: any;
export let test_bundleVendor_retry: any;
export let test_bundleVendor_esbuildOptions: any;

const ESM = "https://esm.test";

/** As esm.sh does: "/a@<range>/package.json" => 302 => "/a@<exact>/package.json". Here, for the ranges used below: "^<major>" */
function esmShVersions(exact: Record<string, string>) {
    return Object.fromEntries(Object.entries(exact).flatMap(([name, version]) => [
        [`${ESM}/${name}@^${version.split(".")[0]}/package.json`, { redirectTo: `${ESM}/${name}@${version}/package.json` }],
        [`${ESM}/${name}@${version}/package.json`, `{}`],
    ]));
}

test.afterAll(() => esbuild.stop());

test.describe("bundleVendor", () => {

    test_bundleVendor_layout = test("bundleVendor(): one file per specifier + shared chunks", async () => {
        new ESW_EsbuildWasmTad().feature_M_main();
        const key = "__evaluations_layout_b";
        // `a` and `a/sub` both import `b`; `a` also imports a relative file
        // the ranges of the app's packages => exact versions (see `dedupeUrl()`), hence the stubs w/ exact versions
        const cdn = fakeCdn({
            ...esmShVersions({ a: "1.0.0", b: "2.0.0" }),
            [`${ESM}/a@1.0.0?target=es2020`]: `export * from "/a@1.0.0/es2020/a.mjs";`,
            [`${ESM}/a@1.0.0/sub?target=es2020`]: `export * from "/a@1.0.0/es2020/sub.mjs";`,
            [`${ESM}/a@1.0.0/es2020/a.mjs`]: `import { b } from "/b@^2?target=es2020"; import { helper } from "./util.mjs"; export const a = () => "a+" + b() + "+" + helper();`,
            [`${ESM}/a@1.0.0/es2020/util.mjs`]: `export const helper = () => "util";`,
            [`${ESM}/a@1.0.0/es2020/sub.mjs`]: `import { b } from "/b@^2?target=es2020"; export const sub = () => "sub+" + b();`,
            [`${ESM}/b@2.0.0?target=es2020`]: `export * from "/b@2.0.0/es2020/b.mjs";`,
            [`${ESM}/b@2.0.0/es2020/b.mjs`]: `${countEvaluation(key)} export const b = () => "code-of-b";`,
        });

        const result = await bundleVendor({ esbuild, cdn: esmShCdn({ versions: { a: "^1", b: "^2" }, origin: ESM }), specifiers: ["a", "a/sub"], esbuildOptions: { minify: false }, fetch: cdn.fetch });

        expect(paths(result)).toEqual(["a.js", "a/sub.js", expect.stringMatching(/^chunks\/chunk-\w+\.js$/)]);
        // `b` only in the shared chunk
        expect(result.files.filter(f => new TextDecoder().decode(f.contents).includes("code-of-b")).map(f => f.path)).toEqual([expect.stringMatching(/^chunks\//)]);
        const importBundle = writeBundle(result);
        expect((await importBundle("a.js")).a()).toBe("a+code-of-b+util");
        expect((await importBundle("a/sub.js")).sub()).toBe("sub+code-of-b");
        expect(evaluations(key)).toBe(1);
        expect(result.duplicates).toEqual([]);
        // `/b@^2` (from `a`) => `/b@2.0.0`: the same version => not an override
        expect(result.overrides).toEqual([]);
    });

    test_bundleVendor_redirect = test("bundleVendor(): relative imports resolved against the URL after redirects", async () => {
        new ESW_EsbuildWasmTad().feature_M_main();
        const cdn = fakeCdn({
            [`${ESM}/r?target=es2020`]: { redirectTo: `${ESM}/r@3.0.0/es2020/r.mjs` },
            [`${ESM}/r@3.0.0/es2020/r.mjs`]: `export { dep } from "./dep.mjs";`,
            [`${ESM}/r@3.0.0/es2020/dep.mjs`]: `export const dep = "dep@3";`,
        });

        const result = await bundleVendor({ esbuild, cdn: esmShCdn({ versions: {}, origin: ESM }), specifiers: ["r"], fetch: cdn.fetch });

        // not `/dep.mjs`, i.e. resolved against the requested URL
        expect(cdn.fetched).toContain(`${ESM}/r@3.0.0/es2020/dep.mjs`);
        expect((await writeBundle(result)("r.js")).dep).toBe("dep@3");
    });

    test_bundleVendor_duplicates = test("bundleVendor(): same package in several versions => duplicates", async () => {
        new ESW_EsbuildWasmTad().feature_M_main();
        const cdn = fakeCdn({
            [`${ESM}/x?target=es2020`]: `export { c } from "/c@1.0.0/es2020/c.mjs";`,
            [`${ESM}/y?target=es2020`]: `export { c } from "/c@1.1.0/es2020/c.mjs";`,
            [`${ESM}/c@1.0.0/es2020/c.mjs`]: `export const c = 1;`,
            [`${ESM}/c@1.1.0/es2020/c.mjs`]: `export const c = 2;`,
        });

        const result = await bundleVendor({ esbuild, cdn: esmShCdn({ versions: {}, origin: ESM }), specifiers: ["x", "y"], fetch: cdn.fetch });

        // + who imports each version
        expect(result.duplicates).toEqual(["c: 1.0.0 (by x), 1.1.0 (by y)"]);
    });

    test_bundleVendor_dedupe = test("bundleVendor(): a package declared by the app, imported in another version => the app's version", async () => {
        new ESW_EsbuildWasmTad().feature_CDN_providers();
        // as esm.sh does: deps imported via stubs; `r` w/o version (=> latest, 20), `r/sub` by the lib's range (16); `other` not declared by the app
        const cdn = fakeCdn({
            ...esmShVersions({ lib: "1.0.0", r: "19.3.1" }),
            [`${ESM}/lib@1.0.0?target=es2020`]: `import { r } from "/r?target=es2020"; import { sub } from "/r@^16.8.6/sub?target=es2020"; import { other } from "/other@^1?target=es2020"; export const lib = () => [r, sub, other].join("+");`,
            [`${ESM}/r@19.3.1?target=es2020`]: `export const r = "r19";`,
            [`${ESM}/r@19.3.1/sub?target=es2020`]: `export const sub = "sub19";`,
            [`${ESM}/r?target=es2020`]: `export const r = "r20";`,
            [`${ESM}/r@^16.8.6/sub?target=es2020`]: `export const sub = "sub16";`,
            [`${ESM}/other@^1?target=es2020`]: `export const other = "other1";`,
        });

        const result = await bundleVendor({ esbuild, cdn: esmShCdn({ versions: { lib: "^1", r: "^19" }, origin: ESM }), specifiers: ["lib", "r"], fetch: cdn.fetch });

        expect((await writeBundle(result)("lib.js")).lib()).toBe("r19+sub19+other1");
        expect(cdn.fetched).not.toContain(`${ESM}/r?target=es2020`);
        expect(cdn.fetched).not.toContain(`${ESM}/r@^16.8.6/sub?target=es2020`);
        expect(result.duplicates).toEqual([]);
        // the latest / the lib's range: not resolvable here => reported w/o exact version; the app's own ranges: not reported
        expect(result.overrides).toEqual(["r: latest => 19.3.1 (by lib@1.0.0)", "r: ^16.8.6 => 19.3.1 (by lib@1.0.0)"]);
    });

    test_bundleVendor_cjs = test("bundleVendor(): CommonJS (not ESM-ized) converted by esbuild", async () => {
        new ESW_EsbuildWasmTad().feature_M_main();
        const cdn = fakeCdn({
            [`${ESM}/legacy?target=es2020`]: `import legacy from "/legacy@1.0.0/index.js"; export const answer = legacy.answer;`,
            [`${ESM}/legacy@1.0.0/index.js`]: `const helper = require("./helper.js"); module.exports = { answer: helper.half * 2 };`,
            [`${ESM}/legacy@1.0.0/helper.js`]: `exports.half = 21;`,
        });

        const result = await bundleVendor({ esbuild, cdn: esmShCdn({ versions: {}, origin: ESM }), specifiers: ["legacy"], fetch: cdn.fetch });

        expect((await writeBundle(result)("legacy.js")).answer).toBe(42);
    });

    test_bundleVendor_jsonImportAttributes = test("bundleVendor(): jsDelivr: .json served as JS, but imported as JSON", async () => {
        new ESW_EsbuildWasmTad().feature_CDN_providers();
        const NPM = "https://cdn.jsdelivr.net/npm";
        const cdn = fakeCdn({
            "https://data.jsdelivr.com/v1/packages/npm/lib/resolved?specifier=^1": `{ "version": "1.0.0" }`,
            // the syntaxes: `assert` (what jsDelivr gives) and `with`; static and dynamic
            [`${NPM}/lib@1.0.0/+esm`]: `import*as a from"/npm/data@1.0.0/a.json/+esm"assert{type:"json"};import * as b from "/npm/data@1.0.0/b.json/+esm" with { type: "json" };`
                + `export const load=async()=>[a,b,await import("/npm/data@1.0.0/c.json/+esm",{assert:{type:"json"}}),await import("/npm/data@1.0.0/d.json/+esm", { with: { type: "json" } })].map(j=>j.name).join("+");`,
            ...Object.fromEntries(["a", "b", "c", "d"].map(name => [`${NPM}/data@1.0.0/${name}.json/+esm`, `export const name = "${name}"; export default { name };`])),
        });

        const result = await bundleVendor({ esbuild, cdn: jsDelivrCdn({ versions: { lib: "^1" } }), specifiers: ["lib"], fetch: cdn.fetch });

        expect(await (await writeBundle(result)("lib.js")).load()).toBe("a+b+c+d");
    });

    test_bundleVendor_esbuildOptions = test("bundleVendor(): esbuildOptions over the defaults; the layout options ignored", async () => {
        new ESW_EsbuildWasmTad().feature_M_main();
        const cdn = fakeCdn({ [`${ESM}/m?target=es2020`]: `const someLongLocalName = 1; export const value = someLongLocalName + 1;` });

        const result = await bundleVendor({
            esbuild, cdn: esmShCdn({ versions: {}, origin: ESM }), specifiers: ["m"], fetch: cdn.fetch,
            esbuildOptions: { sourcemap: true, format: "cjs", outdir: "elsewhere", entryNames: "[name]-[hash]" },
        });

        // sourcemap: applied
        expect(paths(result)).toEqual(["m.js", "m.js.map"]);
        // minify: default
        expect(text(result, "m.js")).not.toContain("someLongLocalName");
        // format, outdir, entryNames: ignored => still ESM, at the expected path
        expect((await writeBundle(result)("m.js")).value).toBe(2);
    });

    test_bundleVendor_retry = test("bundleVendor(): 408 / 5xx => retried", async () => {
        new ESW_EsbuildWasmTad().feature_M_main();
        // 408: esm.sh still building
        const cdn = fakeCdn({ [`${ESM}/slow?target=es2020`]: { statuses: [408, 503], body: `export const ok = true;` } });

        const result = await bundleVendor({ esbuild, cdn: esmShCdn({ versions: {}, origin: ESM }), specifiers: ["slow"], fetch: cdn.fetch, retryDelayMs: 1 });

        expect((await writeBundle(result)("slow.js")).ok).toBe(true);
        expect(cdn.fetched.filter(u => u.includes("/slow"))).toHaveLength(3);
    });
});
