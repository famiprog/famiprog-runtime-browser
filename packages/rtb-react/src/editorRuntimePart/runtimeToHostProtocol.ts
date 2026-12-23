// The protocol between the page (`EditorRuntimePart`, in the app) and its host (e.g. the UI editor of the VS Code extension, which shows the
// page in an iframe). Cf. `ERP_EditorRuntimePartTad.feature_M_main`. Via `postMessage`, both directions.
// Only type imports => a host can import this file alone (`@famiprog/rtb-react/runtimeToHostProtocol`), w/o React & co.

import type { JSONSchema7 } from "json-schema";

/** In every message => the messages of others (e.g. Live Server, browser extensions) are ignored */
export const EDITOR_HOST_PROTOCOL = "famiprog.editorHost";

interface EditorHostMessageBase {
    protocol: typeof EDITOR_HOST_PROTOCOL;
}

export interface TemplateCategory {
    /** E.g. button */
    categoryId: string;
    /** E.g. Button */
    label: string;
    templates: Template[];
}

export interface Template {
    /** E.g. basic */
    templateShortId: string;
    /** E.g. Filled */
    label: string;
}

export interface PropertySchema extends JSONSchema7 {
    editor?: "color" | "size";
}

export interface ComponentDescriptor {
    /** As in the source, e.g. `Button`, `Tabs.Tab` */
    tag: string;
    properties: { [name: string]: PropertySchema };
}

export type ComponentDescriptors = { [tagName: string]: ComponentDescriptor };

/** Runtime -> host: the page is loaded (also after each reload) => the host answers w/ `HostSelect`, the current selection */
export interface RuntimeReady extends EditorHostMessageBase {
    type: "ready";
    templateCategories: TemplateCategory[];
    componentDescriptors: ComponentDescriptors;
}

/**
 * Runtime -> host, in template mode (`?templateId=...`, cf. `RTB_RuntimeBrowserReactTad.feature_BOOT`): the source of the shown template, e.g. for the
 * `Add` modal of the host (cf. `UI_ADD_UiEditor_add_buttonTad.feature_CC_categories_and_cards`). Once rendered
 */
export interface RuntimeTemplateSource extends EditorHostMessageBase {
    type: "templateSource";
    /** E.g. `button.basic` */
    templateId: string;
    /** The source of the template's component (cf. `@keepSource`); `undefined` if not kept */
    source: string | undefined;
    /** The imports of the file of the template (cf. `KeptSource.imports`), e.g. to add those used to the file where the template is inserted */
    imports: string | undefined;
}

/** Runtime -> host: the user changed the selection in the page */
export interface RuntimeSelectionChanged extends EditorHostMessageBase {
    type: "selectionChanged";
    /** The ids (`data-compName`) of the selected elements */
    ids: string[];
}

/** Cf. `UI_UiEditorTad.feature_M_RMC_message_runtime_mode_changed`. Decided by the screen's code */
export type EditorMode = "preview" | "radEditor";

/**
 * Runtime -> host: the mode of the screen; after `ready`, then at each change (e.g. the screen's code edited). `undefined`: unknown (e.g. an
 * error, cf. `feature_ERR_errors_displayed`)
 */
export interface RuntimeModeChanged extends EditorHostMessageBase {
    type: "modeChanged";
    mode: EditorMode | undefined;
}

/** Cf. `UI_UiEditorTad.feature_M_RISA_message_runtime_illegal_select_attempt`: an element that can't be selected (no name, or a duplicate name) */
export interface IllegalElement {
    reason: "noName" | "duplicateName";
    /** E.g. `div`, `Button` */
    tag: string;
    /** `duplicateName`: the name */
    name?: string;
    /** `duplicateName`: how many elements have this name; `noName`: how many have no name */
    count: number;
    /** Which one of those `count` (from 0, in the order of the source) => the host finds it in the source, to name it */
    index: number;
}

/** Runtime -> host: the user clicked an illegal element (=> not selected) => the host tells why (a modal) */
export interface RuntimeIllegalSelectAttempt extends EditorHostMessageBase {
    type: "illegalSelectAttempt";
    element: IllegalElement;
}

/** px, integers. `left` / `top`: relative to the area (the root of the screen), as for `position: absolute`. Cf. `LayoutBox` of `MoveResizeLayer` */
export interface MoveResizeBox {
    left: number;
    top: number;
    width: number;
    height: number;
}

/** In the viewport of the page (`getBoundingClientRect()`); the host adds the offset of the iframe */
export interface ViewportRect {
    left: number;
    top: number;
    right: number;
    bottom: number;
}

/**
 * Cf. `UI_UiEditorTad.feature_M_RLE_message_runtime_layout_ended`. `direction`: of the handle used for a resize, e.g. `[-1, -1]` = top-left
 * (N + W), `[1, 0]` = E; `[0, 0]` for a move
 */
export interface MoveResizeOperation {
    kind: "move" | "resize";
    direction: [number, number];
}

/** Runtime -> host: a move / resize (by the mouse) started (the 1st movement; not at the mouse down) => the host hides the window */
export interface RuntimeLayoutStarted extends EditorHostMessageBase {
    type: "layoutStarted";
}

/** Runtime -> host: a move / resize (by the mouse) ended => the host shows the window */
export interface RuntimeLayoutEnded extends EditorHostMessageBase {
    type: "layoutEnded";
    operation: MoveResizeOperation;
    items: { id: string, before: MoveResizeBox, after: MoveResizeBox }[];
    /** The bounding box of the selection */
    selectionRect: ViewportRect;
    /** Where the mouse was at the end */
    mouse: { x: number, y: number };
}

/** Runtime -> host: a key while the window is open (cf. `HostMoveResizeWindow`), the focus being in the page (and not in an input) */
export interface RuntimeKeyDown extends EditorHostMessageBase {
    type: "keyDown";
    key: "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown" | "Enter" | "Escape";
    shiftKey: boolean;
}

/** Host -> runtime: set the boxes (fine tuning, `Reject`). Shown at once; not written anywhere by the page */
export interface HostSetLayout extends EditorHostMessageBase {
    type: "setLayout";
    boxes: { id: string, box: MoveResizeBox }[];
}

/** Host -> runtime: the window opened / closed => the page forwards the keys (`RuntimeKeyDown`), or not */
export interface HostMoveResizeWindow extends EditorHostMessageBase {
    type: "moveResizeWindow";
    opened: boolean;
}

/** Host -> runtime: select these elements (and only them) */
export interface HostSelect extends EditorHostMessageBase {
    type: "select";
    /** The ids (`data-compName`); the illegal elements are skipped (e.g. a duplicate id) */
    ids: string[];
}

// please always use these messages w/ `satisfies ...`; to have navigation from here w/ CTRL + click
export type RuntimeToHostMessage = RuntimeReady | RuntimeSelectionChanged | RuntimeModeChanged | RuntimeIllegalSelectAttempt | RuntimeLayoutStarted | RuntimeLayoutEnded
    | RuntimeKeyDown | RuntimeTemplateSource;
// idem; however CTRL + click won't work, being inter project w/ import via node_modules; but at least findable w/ a normal search
export type HostToRuntimeMessage = HostSelect | HostSetLayout | HostMoveResizeWindow;

/** Only the envelope (`protocol`); the sender is checked separately (`event.source`) */
export function isEditorHostMessage(data: unknown): data is RuntimeToHostMessage | HostToRuntimeMessage {
    return typeof data === "object" && data !== null && (data as EditorHostMessageBase).protocol === EDITOR_HOST_PROTOCOL;
}
