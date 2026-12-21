// The protocol between the page (`EditorRuntimePart`, in the app) and its host (e.g. the UI editor of the VS Code extension, which shows the
// page in an iframe). Cf. `ERP_EditorRuntimePartTad.feature_M_main`. Via `postMessage`, both directions.
// No imports => a host can import this file alone (`@famiprog/rtb-react/runtimeToHostProtocol`), w/o React & co.

/** In every message => the messages of others (e.g. Live Server, browser extensions) are ignored */
export const EDITOR_HOST_PROTOCOL = "famiprog.editorHost";

interface EditorHostMessageBase {
    protocol: typeof EDITOR_HOST_PROTOCOL;
}

/** Page -> host: the page is loaded (also after each reload) => the host answers w/ `HostSelect`, the current selection */
export interface PageReady extends EditorHostMessageBase {
    type: "ready";
}

/** Page -> host: the user changed the selection in the page */
export interface PageSelectionChanged extends EditorHostMessageBase {
    type: "selectionChanged";
    /** The ids (`data-compName`) of the selected elements */
    ids: string[];
}

/** Cf. `ERP_EditorRuntimePartTad.feature_MODE`. Decided by the screen's code (`feature_MRE_mode_RAD_editor`) */
export type EditorMode = "preview" | "radEditor";

/**
 * Page -> host: the mode of the screen; after `ready`, then at each change (e.g. the screen's code edited). `undefined`: unknown (e.g. an
 * error, cf. `feature_ERR_errors_displayed`)
 */
export interface PageModeChanged extends EditorHostMessageBase {
    type: "modeChanged";
    mode: EditorMode | undefined;
}

/** Cf. `ERP_EditorRuntimePartTad.feature_MRH_move_resize_handles`: an element that can't be selected (no name, or a duplicate name) */
export interface IllegalElement {
    reason: "noName" | "duplicateName";
    /** E.g. `div`, `Button` */
    tag: string;
    /** `duplicateName`: the name */
    name?: string;
    /** `duplicateName`: how many elements have this name */
    count?: number;
}

/** Page -> host: the user clicked an illegal element (=> not selected) => the host tells why (a modal) */
export interface PageIllegalSelectAttempt extends EditorHostMessageBase {
    type: "illegalSelectAttempt";
    element: IllegalElement;
}

/** Host -> page: select these elements (and only them) */
export interface HostSelect extends EditorHostMessageBase {
    type: "select";
    /** The ids (`data-compName`); the illegal elements are skipped (e.g. a duplicate id) */
    ids: string[];
}

export type RuntimeToHostMessage = PageReady | PageSelectionChanged | PageModeChanged | PageIllegalSelectAttempt;
export type HostToRuntimeMessage = HostSelect;

/** Only the envelope (`protocol`); the sender is checked separately (`event.source`) */
export function isEditorHostMessage(data: unknown): data is RuntimeToHostMessage | HostToRuntimeMessage {
    return typeof data === "object" && data !== null && (data as EditorHostMessageBase).protocol === EDITOR_HOST_PROTOCOL;
}
