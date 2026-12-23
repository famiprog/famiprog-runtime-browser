"@keepSource";

import { Checkbox, Group, Text } from '@mantine/core';

export function Checkbox_Basic() {
    return <Checkbox label="Checkbox" defaultChecked />
}

export function Checkbox_Indeterminate() {
    return <Checkbox label="Indeterminate" indeterminate />
}

export function Checkbox_Card() {
    return <Checkbox.Card p="xs" w={140}>
        <Group gap="xs">
            <Checkbox.Indicator />
            <Text size="sm">Card</Text>
        </Group>
    </Checkbox.Card>
}
