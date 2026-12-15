import { Button, Checkbox, TextInput } from '@mantine/core';

/**
 * A screen w/ absolute positioning (RAD / Delphi style). Open w/ the editor mode: `index.html?editScreen=src/DemoEditorScreen.tsx`
 * => select (click, shift + click, marquee), move, resize the elements.
 */
export function DemoEditorScreen() {
    return <div style={{ width: 600, height: 400, border: "1px solid #ced4da" }}>
        <TextInput label="Name" style={{ position: "absolute", left: 20, top: 20, width: 260, height: 60 }} />
        <Checkbox label="Remember me" style={{ position: "absolute", left: 20, top: 100, width: 160, height: 30 }} />
        <Button style={{ position: "absolute", left: 20, top: 150, width: 120, height: 40 }}>OK</Button>
        <Button variant="outline" style={{ position: "absolute", left: 160, top: 150, width: 120, height: 40 }}>Cancel</Button>
        <div style={{ position: "absolute", left: 320, top: 20, width: 240, height: 170, background: "#e7f5ff" }}>A div</div>
    </div>
}
