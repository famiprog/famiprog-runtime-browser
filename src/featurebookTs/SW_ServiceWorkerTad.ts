import type { test_feature_TR_transpile_TS_and_TSX } from "../../test/SW_ServiceWorker.test";
import { Scenario, testedBy } from "./dummyTadAnnotations";

export class SW_ServiceWorkerTad {

    /**
     * At boot, verifies if SW is installed. If not: install, reload page and continue.
     */
    @Scenario
    feature_BOOT() {
        // playwright: 1st visit => 1 reload; later visit => no reload. Not tested: an existing `/preview/sw.js` (VS Code preview)
        testedBy<typeof test_feature_TR_transpile_TS_and_TSX>();
    }

    /**
     * Fetch of files of type `*.ts` and `*.tsx` is intercepted. The original TS(X) content is transpiled. 
     * Hence the browser can run the corresponding code.
     */
    @Scenario
    feature_TR_transpile_TS_and_TSX() {
        testedBy<typeof test_feature_TR_transpile_TS_and_TSX>();
    }
}