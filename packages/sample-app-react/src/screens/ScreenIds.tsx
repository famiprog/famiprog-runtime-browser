import { Button } from '@mantine/core';

/**
 * The ids (`data-compName`) linking the elements to the host, cf. `(ERP/M)`: 2 elements share `Button2` (e.g. a copy / paste) => selecting
 * one selects both; `No id` has none => not linked.
 */
export function ScreenIds() {
    return <div style={{ position: "relative", width: 600, height: 200, border: "1px solid #ced4da" }}>
        <Button data-compName="Button1" style={{ position: "absolute", left: 20, top: 20, width: 120, height: 40 }}>Button1</Button>
        <Button data-compName="Button2" style={{ position: "absolute", left: 160, top: 20, width: 120, height: 40 }}>Button2 a</Button>
        <Button data-compName="Button2" style={{ position: "absolute", left: 300, top: 20, width: 120, height: 40 }}>Button2 b</Button>
        <div style={{ position: "absolute", left: 440, top: 20, width: 120, height: 40, background: "#e7f5ff" }}>No id</div>
    </div>
}
