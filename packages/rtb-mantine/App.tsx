import { Button, Center, Group, MantineProvider, Stack } from '@mantine/core';
import { StrictMode, useEffect, type FC } from 'react';
import { createRoot } from 'react-dom/client';
import { Button_Basic, Button_Disabled, Button_Gradient, Buttons_Variants } from './src/ButtonExamples.tsx';
import { sourceOf } from "../runtime-browser/src/serviceWorker/keepSource.js";

const EXAMPLES: Record<string, FC> = {
    Button_Basic,
    Button_Gradient,
    Button_Disabled,
    Button_Variants: Buttons_Variants,
};

/** The message posted to the parent frame (when embedded, e.g. as a preview) w/ the source code of the shown example. */
export interface ExampleSourceMessage {
    type: "rtbExampleSource";
    example: string;
    source: string | undefined;
    imports: string | undefined;
}

/** Renders one example; if in a frame: posts its source code to the parent. */
function Example({ name, Component }: { name: string, Component: FC }) {
    useEffect(() => {
        if (window.parent === window) {
            return;
        }
        const message: ExampleSourceMessage = { type: "rtbExampleSource", example: name, source: sourceOf(Component)?.text, imports: sourceOf(Component)?.imports };
        // "*": the source code is not secret; the parent filters by `event.source`
        window.parent.postMessage(message, "*");
    }, [name, Component]);
    return <Component />;
}

export default function App1() {
    const example = new URLSearchParams(location.search).get("example");
    const Component = example ? EXAMPLES[example] : undefined;
    if (example && Component) {
        return <Example name={example} Component={Component} />;
    }
    return <Stack>
        {Object.entries(EXAMPLES).map(([name, Component]) =>
            <Group key={name}>
                <Component />
            </Group>)}
    </Stack>;
}

function App() {
    const example = new URLSearchParams(location.search).has("example");
    return <MantineProvider>
        {example ? <Center h="100vh"><App1 /></Center> : <App1 />}
    </MantineProvider>
}

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <App />
    </StrictMode>,
);
