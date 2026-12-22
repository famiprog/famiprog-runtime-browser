import { Button } from '@mantine/core';
import { Component } from 'react';

/**
 * Mode `RAD Editor` (cf. `(ERP/MODE)`). The ids (`data-compName`) link the elements to the host, cf. `(ERP/M)`. "Illegal" elements (cf.
 * `UI_UiEditorTad.feature_M_RISA_message_runtime_illegal_select_attempt`), not selectable: 2 elements share `Button3` (e.g. a copy / paste); `No id` has none.
 */
export default class Screen2A extends Component {
    render() {
        return <div style={{ position: "relative", width: 600, height: 200, border: "1px solid #ced4da" }}>
            <Button data-compName="Button1" style={{ position: "absolute", left: 20, top: 20, width: 120, height: 40 }}>Button1</Button>
            <Button data-compName="Button2" style={{ position: "absolute", left: 160, top: 20, width: 120, height: 40 }}>Button2</Button>
            <Button data-compName="Button3" style={{ position: "absolute", left: 300, top: 20, width: 120, height: 40 }}>Button3 a</Button>
            <Button data-compName="Button3" style={{ position: "absolute", left: 440, top: 20, width: 120, height: 40 }}>Button3 b</Button>
            <div style={{ position: "absolute", left: 20, top: 100, width: 120, height: 40, background: "#e7f5ff" }}>No id</div>
        </div>;
    }
}

/** Mode `Preview` (cf. `(ERP/MODE)`): the root has no `position: "relative"` => as is, nothing editable */
export function Screen2B() {
    return <div>
        <Button variant="outline">Screen2B button</Button>
        <div style={{ background: "#fff9db" }}>A div</div>
    </div>;
}
