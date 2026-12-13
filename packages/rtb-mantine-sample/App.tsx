import { Button, Group, MantineProvider, Stack } from '@mantine/core';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import * as a from "rtb-mantine-examples";
import { sourceOf } from "../../src/serviceWorker/keepSource.js";

export default function App() {
    const A = a.Button_Basic;
    console.log(A)
    console.log(sourceOf(A));

    return <MantineProvider>
        <Stack>
            {Object.entries(a as Record<string, any>).map(e => {
                const C = e[1];
                return <Group>
                    <Stack>
                        {e[0]}
                        <C />
                        <code style={{ whiteSpace: "pre-wrap"}}>{sourceOf(C)?.text}</code>
                    </Stack>
                </Group>
            })}
        </Stack>
    </MantineProvider>
}

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <App />
    </StrictMode>,
);

console.log(a);
