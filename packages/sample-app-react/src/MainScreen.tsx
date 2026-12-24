import { Button, Code, Divider, Text } from '@mantine/core';
import { RuntimeBrowserReact } from '@famiprog/rtb-react';
import { DemoKeepSource } from './DemoKeepSource.tsx';
import { RadComponentDemo } from './RadComponentDemo.tsx';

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

/**
 * Template mode links, cf. `(RTB/BOOT)`: the registered templates (e.g. by rtb-mantine), + an unknown one (=> the error is shown).
 * Computed at render => templates registered after this module was loaded are listed too
 */
function templateLinks(): [link: string, description: string][] {
    return [
        ...RuntimeBrowserReact.templateCategories.flatMap(category => category.templates.map(template =>
            [`?templateId=${category.categoryId}.${template.templateShortId}`, `${category.label} / ${template.label}`] as [string, string])),
        ["?templateId=button.nope", "unknown template => error, w/ the available ones"],
    ];
}

export function MainScreen() {
    return <>
        Editor mode links:
        <ul>
            {EDIT_LINKS.map(([link, description]) => <li key={link}><a href={link}>{link}</a> — {description}</li>)}
        </ul>
        Template mode links:
        <ul>
            {templateLinks().map(([link, description]) => <li key={link}><a href={link}>{link}</a> — {description}</li>)}
        </ul>
        <Divider my="md" />
        <p>Demo <Code>@keepSource</Code></p>
        <DemoKeepSource />
        <Divider my="md" />
        <p>Demo <Code>RadComponent</Code></p>
        <RadComponentDemo />
    </>
}
