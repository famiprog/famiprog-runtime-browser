"@keepSource";

import { Button, Group, MantineProvider } from '@mantine/core';

export function Button_Basic() {
    return <Button>Push me!</Button>
}

export function Button_Gradient() {
    return <Button
        variant="gradient"
        gradient={{ from: 'blue', to: 'cyan', deg: 90 }}
    >
        Gradient button
    </Button>
}

export function Button_Disabled() {
    return <Button disabled>Disabled button</Button>
}

export function Buttons_Variants() {
    return (
        <Group>
            <Button>Filled button</Button>
            <Button variant="light">
                Light button
            </Button>
            <Button variant="outline">
                Outline button
            </Button>
        </Group>
    );
}