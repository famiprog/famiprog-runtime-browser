import { Button, Divider } from '@mantine/core';
import { DemoKeepSource } from './DemoKeepSource.tsx';

/** Editor mode links, cf. `(ERP/LC)`. The descriptions are rendered too => visible in the source and in the demo */
const EDIT_LINKS: [link: string, description: string][] = [
    ["?editScreenFile=src/DemoKeepSource.tsx&editScreenComp=DemoKeepSource", "an example from rtb-mantine + its source"],
    ["?editScreenFile=src/screens/Screen1.tsx&editScreenComp=Screen1", "a function"],
    ["?editScreenFile=src/screens/Screen2.tsx&editScreenComp=Screen2B", "a function; the file has several components"],
    ["?editScreenFile=src/screens/Screen2.tsx&editScreenComp=default",
        "a class. N.B. `export default class Screen2A` => its export is named \"default\", not \"Screen2A\""],
    ["?editScreenFile=src/screens/ScreenIds.tsx&editScreenComp=ScreenIds", "ids (`data-compName`), linking the elements to the host (e.g. the VS Code extension)"],
];

export function MainScreen() {
    return <>
        Editor mode links:
        <ul>
            {EDIT_LINKS.map(([link, description]) => <li key={link}><a href={link}>{link}</a> — {description}</li>)}
        </ul>
        <Divider my="md" />
        <Button>Hello world!</Button>
        <Divider my="md" />
        <DemoKeepSource />
    </>
}
