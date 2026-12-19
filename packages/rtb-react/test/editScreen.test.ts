import { expect, test } from "@playwright/test";
import { editScreenUrl, loadEditScreen } from "../src/editorRuntimePart/editScreen.ts";
import { ERP_EditorRuntimePartTad } from "../src/featurebookTs/ERP_EditorRuntimePartTad.ts";
import { RTB_RuntimeBrowserReactTad } from "../src/featurebookTs/RTB_RuntimeBrowserReactTad.ts";

export let test_editScreenUrl_security: any;
export let test_loadEditScreen_comp_required: any;

const PAGE = "http://host/app/index.html";

test.describe("editScreen", () => {

    test_editScreenUrl_security = test("editScreenUrl(): only modules under the dir, same origin", () => {
        new RTB_RuntimeBrowserReactTad().feature_SEC_security();
        expect(editScreenUrl("src/screens/Screen1.tsx", "./", PAGE).href).toBe("http://host/app/src/screens/Screen1.tsx");
        expect(editScreenUrl("Screen1.tsx", "src", PAGE).href).toBe("http://host/app/src/Screen1.tsx");
        for (const path of [
            "https://evil/x.js", "//evil/x.js", "data:text/javascript,alert(1)//x.tsx",
            "../x.tsx", "src/../../x.tsx", "%2e%2e/x.tsx", "..\\x.tsx", "/x.tsx",
            "?x.tsx",
        ]) {
            expect(() => editScreenUrl(path, "./", PAGE), path).toThrow(/only modules under/);
        }
        expect(() => editScreenUrl("src/Screen1", "./", PAGE)).toThrow(/the extension is mandatory/);
    });

    test_loadEditScreen_comp_required = test("loadEditScreen(): w/o comp => error (no auto choice)", async () => {
        new ERP_EditorRuntimePartTad().feature_LC_load_component();
        for (const comp of [null, undefined, ""]) {
            const editScreen = await loadEditScreen("src/screens/Screen1.tsx", comp, "./", PAGE);
            expect(editScreen.screen).toBeUndefined();
            expect(editScreen.error?.message).toMatch(/editScreenComp=\.\.\. is missing/);
        }
    });
});
