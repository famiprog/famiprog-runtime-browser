import { Button, Group, MantineProvider, Stack } from '@mantine/core';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Button_Basic, Button_Disabled, Button_Gradient, Buttons_Variants } from './src/ButtonExamples.tsx';

export default function App() {
    return <MantineProvider>
        <Stack>
            <Group>
                <Button_Basic />
            </Group>
            <Group>
                <Button_Gradient />
            </Group>
            <Group>
                <Button_Disabled />
            </Group>
            <Group>
                <Buttons_Variants />
            </Group>
        </Stack>
    </MantineProvider>
}

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <App />
    </StrictMode>,
);
