import { ComponentProps } from "react";
import { RadComponent } from "../../rtb-react/src/RadComponent.tsx";
import { Button, Code, Paper, Text } from '@mantine/core';

export function RadComponentDemo() {
    return <>
        {progr.reactElement}
        {wJsx.reactElement}
    </>
}

function createProgrammatically() {
    const root: RadComponent<ComponentProps<typeof Paper<"div">>> = new RadComponent();
    root.init(Paper);
    root.propsValtio.p = "xs";
    root.propsValtio.shadow = "md";
    root.propsValtio.withBorder = true;
    root.propsValtio.w = 300;
    root.propsValtio.h = 80;

    const text: RadComponent<ComponentProps<typeof Text<"p">>> = new RadComponent();
    text.wrapReactComponent(Text);
    text.propsValtio.children = ["Created via "];

    const code: RadComponent<ComponentProps<typeof Code>> = new RadComponent();
    code.wrapReactComponent(Code);
    code.propsValtio.children = "wrapReactComponent()";

    text.addChild(code);
    root.addChild(text);

    const button: RadComponent<ComponentProps<typeof Button<"button">>> = new RadComponent();
    button.wrapReactComponent(Button);
    button.propsValtio.children = "Toggle color";

    button.propsValtio.onClick = () => {
        console.log(button.propsValtio.color)
        if (button.propsValtio.color === "green") {
            button.propsValtio.color = "blue";
        } else {
            button.propsValtio.color = "green";
        }
    };

    root.addChild(button);

    return root;
}

function createWithJsx() {
    const root = new RadComponent();

    const compRefs = {
        button: RadComponent.createPlaceholder(Button<"button">)
    }

    root.wrapJsxTree(<Paper p="xs" shadow="md" withBorder w={300} h={80}>
        <Text>Created via <Code>wrapJsxTree()</Code></Text>
        <Button data-compName="button" color="teal" onClick={() => {
            const button = compRefs.button;
            console.log(button.propsValtio.color)
            if (button.propsValtio.color === "orange") {
                button.propsValtio.color = "teal";
            } else {
                button.propsValtio.color = "orange";
            }
        }}>Toggle color</Button>
    </Paper>, compRefs);

    return root;
}

const progr = createProgrammatically();
const wJsx = createWithJsx();