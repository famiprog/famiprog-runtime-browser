import { Button, Checkbox, TextInput, Group, Text } from '@mantine/core';

export function Screen1() {
    return <div style={{ position: "relative", width: 600, height: 400, border: "1px solid #ced4da" }}>
        <TextInput data-compName="Name" style={{ position: "absolute", left: 80, top: 280, width: 260, height: 60 }}
            label="Name" />
        <Checkbox data-compName="RememberMe" label="Remember me" style={{ position: "absolute", left: 20, top: 100, width: 160, height: 30 }} />
        <Button data-compName="Ok" style={{ position: "absolute", left: 20, top: 169, width: 120, height: 40 }}
            >OK</Button>
        <Button data-compName="Cancel" style={{ position: "absolute", left: 170, top: 168, width: 120, height: 40 }}
            variant="outline">Cancel</Button>
        <Button data-compName="my" style={{ position: "absolute", left: 175, top: 49 }}
            >Salut</Button>
        <div data-compName="ADiv" style={{ position: "absolute", left: 320, top: 20, width: 240, height: 170, background: "#e7f5ff" }}>A div</div>
        <Button data-compName="d" style={{ position: "absolute", left: 212, top: 218 }}
            variant="gradient"
            gradient={{ from: 'blue', to: 'cyan', deg: 90 }}
        >
            Gradient button
        </Button>
        <Button data-compName="mybytton" style={{ position: "absolute", left: 360, top: 263 }}
            >Push me!</Button>
        <Group data-compName="myGroup" style={{ position: "absolute", left: 50, top: 102 }}>
            <Button>Filled button</Button>
            <Button variant="light">
                Light button
            </Button>
            <Button variant="outline">
                Outline button
            </Button>
        </Group>
        <Button data-compName="Button1" style={{ position: "absolute", left: 79, top: 233 }}
            >Push me!</Button>
        <Button data-compName="Button2" variant="gradient"
            gradient={{ from: 'blue', to: 'cyan', deg: 90 }}
        >
            Gradient button
        </Button>
        <Button data-compName="Button3">Push me!</Button>
        <Checkbox.Card data-compName="CheckboxCard1" style={{ position: "absolute", left: 420, top: 206 }}
            p="xs" w={140}>
            <Group gap="xs">
                <Checkbox.Indicator />
                <Text size="sm">Card</Text>
            </Group>
        </Checkbox.Card>
    </div>
}
