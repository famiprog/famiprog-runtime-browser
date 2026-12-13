// The esm.sh specific parts not covered via bundleVendor() (see bundleVendor.test.ts).
import { expect, test } from "@playwright/test";
import { esmShCdn } from "../src/esbuildWasm/cdnEsmSh.ts";
import { ESW_EsbuildWasmTad } from "../src/featurebookTs/ESW_EsbuildWasmTad";
import { fakeCdn } from "./fakeCdn";

export let test_esmShCdn_packageDirUrl: any;

const ESM = "https://esm.test";

test.describe("cdnEsmSh", () => {

    test_esmShCdn_packageDirUrl = test("esmShCdn().packageDirUrl(): range => exact version (redirect); import map only modules => ?external=*", async () => {
        new ESW_EsbuildWasmTad().feature_IMO_import_map_only_dependencies();
        // as esm.sh does: a range => 302 to the exact version
        const cdn = fakeCdn({
            [`${ESM}/@x/rtb-react@^0.1.0/package.json`]: { redirectTo: `${ESM}/@x/rtb-react@0.1.3/package.json` },
            [`${ESM}/@x/rtb-react@0.1.3/package.json`]: `{}`,
        });
        const provider = esmShCdn({ versions: {}, origin: ESM });

        expect(await provider.packageDirUrl("@x/rtb-react", "^0.1.0", cdn.fetch)).toBe(`${ESM}/@x/rtb-react@0.1.3/`);
        // the bare imports stay bare => the import map => the bundle (e.g. 1 React)
        expect(provider.importMapOnlyModuleUrl(`${ESM}/@x/rtb-react@0.1.3/src/index.ts`)).toBe(`${ESM}/@x/rtb-react@0.1.3/src/index.ts?target=es2020&external=*`);
        await expect(provider.packageDirUrl("nope", "^9", cdn.fetch)).rejects.toThrow(`esm.sh: no version of "nope" matches "^9" (HTTP 404)`);
    });
});
