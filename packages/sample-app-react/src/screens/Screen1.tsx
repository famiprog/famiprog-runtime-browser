import { Button, Checkbox, TextInput } from '@mantine/core';

export function Screen1() {
    return <div style={{ width: 600, height: 400, border: "1px solid #ced4da" }}>
        <TextInput label="Name" style={{ position: "absolute", left: 20, top: 20, width: 260, height: 60 }} />
        <Checkbox label="Remember me" style={{ position: "absolute", left: 20, top: 100, width: 160, height: 30 }} />
        <Button style={{ position: "absolute", left: 20, top: 150, width: 120, height: 40 }}>OK</Button>
        <Button variant="outline" style={{ position: "absolute", left: 160, top: 150, width: 120, height: 40 }}>Cancel</Button>
        <div style={{ position: "absolute", left: 320, top: 20, width: 240, height: 170, background: "#e7f5ff" }}>A div</div>
    </div>
}
