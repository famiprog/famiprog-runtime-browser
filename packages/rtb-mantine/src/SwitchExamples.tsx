"@keepSource";

import { Switch } from '@mantine/core';

export function Switch_Basic() {
    return <Switch label="Switch" defaultChecked />
}

export function Switch_WithLabels() {
    return <Switch onLabel="ON" offLabel="OFF" size="lg" />
}
