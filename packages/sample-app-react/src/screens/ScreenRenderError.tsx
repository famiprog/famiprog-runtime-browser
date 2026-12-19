/**
 * A fixture for the tests of rtb-react (`ERP_EditorRuntimePartTad.feature_ERR_errors_displayed`): the module loads, but the component
 * fails while rendering (as one using a component that is not imported).
 */
export function ScreenRenderError(): never {
    throw new Error("Thrown while rendering");
}
