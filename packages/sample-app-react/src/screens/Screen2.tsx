import { Button } from '@mantine/core';
import { Component } from 'react';

export default class Screen2A extends Component {
    render() {
        return <div style={{ width: 600, height: 200, border: "1px solid #ced4da" }}>
            <Button color="red" style={{ position: "absolute", left: 20, top: 20, width: 120, height: 40 }}>Red</Button>
            <Button color="yellow" style={{ position: "absolute", left: 160, top: 20, width: 120, height: 40 }}>Yellow</Button>
            <Button color="blue" style={{ position: "absolute", left: 300, top: 20, width: 120, height: 40 }}>Blue</Button>
        </div>;
    }
}

export function Screen2B() {
    return <div style={{ width: 600, height: 200, border: "1px solid #ced4da" }}>
        <Button variant="outline" style={{ position: "absolute", left: 20, top: 20, width: 160, height: 40 }}>Screen2B button</Button>
        <div style={{ position: "absolute", left: 220, top: 20, width: 200, height: 120, background: "#fff9db" }}>A div</div>
    </div>;
}
