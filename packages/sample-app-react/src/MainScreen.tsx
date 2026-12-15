import { Button, Divider } from '@mantine/core';
import { DemoKeepSource } from './DemoKeepSource.tsx';

export function MainScreen() {
    return <>
        Other links: <a href="?editScreen=src/DemoKeepSource.tsx">?editScreen=src/DemoKeepSource.tsx</a>,
            <a href="?editScreen=src/DemoEditorScreen.tsx">?editScreen=src/DemoEditorScreen.tsx</a>
        <Divider my="md" />
        <Button>Hello world!</Button>
        <Divider my="md" />
        <DemoKeepSource />
    </>
}