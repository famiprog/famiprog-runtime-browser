import { Button, Checkbox, TextInput } from '@mantine/core';

export function Screen1() {
    return <div style={{ position: "relative", width: 600, height: 400, border: "1px solid #ced4da" }}>
        <TextInput data-compName="Name" label="Name" style={{ position: "absolute", left: 20, top: 20, width: 260, height: 60 }} />
        <Checkbox data-compName="RememberMe" label="Remember me" style={{ position: "absolute", left: 20, top: 100, width: 160, height: 30 }} />
        <Button data-compName="Ok" style={{ position: "absolute", left: 20, top: 150, width: 120, height: 40 }}>OK</Button>
        <Button data-compName="Cancel" variant="outline" style={{ position: "absolute", left: 160, top: 150, width: 120, height: 40 }}>Cancel</Button>
        <div data-compName="ADiv" style={{ position: "absolute", left: 320, top: 20, width: 240, height: 170, background: "#e7f5ff" }}>A div</div>
    </div>
}
