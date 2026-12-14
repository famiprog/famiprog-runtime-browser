import { Group, Stack } from '@mantine/core';
import { Button_Basic } from '@famiprog/rtb-mantine';
import { sourceOf } from '../../runtime-browser/src/serviceWorker/keepSource.js';

/**
 * One example (from `@famiprog/rtb-mantine`, marked "@keepSource") + its source code.
 * Open w/ the editor mode: `index.html?editScreen=src/DemoKeepSource.tsx`.
 */
export function DemoKeepSource() {
    return <Stack>
        <Group>
            <Button_Basic />
        </Group>
        <pre>{sourceOf(Button_Basic)?.text}</pre>
    </Stack>
}
