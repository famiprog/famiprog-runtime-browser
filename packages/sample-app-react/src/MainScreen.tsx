import { Button, Divider } from '@mantine/core';
import { DemoKeepSource } from './DemoKeepSource.tsx';

/**
 * Editor mode links, cf. `(ERP/LC)`. The descriptions are rendered too => visible in the source and in the demo. The mode (cf. `(ERP/MODE)`):
 * `RAD Editor` if the root has `style={{ position: "relative" }}`, otherwise `Preview`
 */
const EDIT_LINKS: [link: string, description: string][] = [
    ["?editScreenFile=src/DemoKeepSource.tsx&editScreenComp=DemoKeepSource", "an example from rtb-mantine + its source; Preview mode"],
    ["?editScreenFile=src/screens/Screen1.tsx&editScreenComp=Screen1", "a function; RAD Editor mode"],
    ["?editScreenFile=src/screens/Screen2.tsx&editScreenComp=Screen2B", "a function; the file has several components; Preview mode (no `position: relative`)"],
    ["?editScreenFile=src/screens/Screen2.tsx&editScreenComp=default",
        "a class. N.B. `export default class Screen2A` => its export is named \"default\", not \"Screen2A\". Ids (`data-compName`), linking the elements to the host (e.g. the VS Code extension); illegal elements (duplicate id, no id)"],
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
