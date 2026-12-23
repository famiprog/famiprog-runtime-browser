"@keepSource";

import { Button, Group, MantineProvider } from '@mantine/core';
import { PlusIcon } from '@phosphor-icons/react';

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

export function Button_Filled() {
    return <Button>Button</Button>
}

export function Button_Light() {
    return <Button variant="light">Button</Button>
}

export function Button_Outline() {
    return <Button variant="outline">Button</Button>
}

export function Button_Subtle() {
    return <Button variant="subtle">Button</Button>
}

export function Button_Default() {
    return <Button variant="default">Button</Button>
}

export function Button_WithIcon() {
    return <Button leftSection={<PlusIcon />}>Add</Button>
}

export function Button_Loading() {
    return <Button loading>Button</Button>
}

export function Button_Group() {
    return <Button.Group>
        <Button variant="default">First</Button>
        <Button variant="default">Second</Button>
    </Button.Group>
}
