"@keepSource";

import { Group, Radio } from '@mantine/core';

export function Radio_Basic() {
    return <Radio label="Radio" defaultChecked />
}

export function Radio_Group() {
    return <Radio.Group defaultValue="a">
        <Group>
            <Radio value="a" label="A" />
            <Radio value="b" label="B" />
        </Group>
    </Radio.Group>
}
