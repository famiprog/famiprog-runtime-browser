import { ScreenBase } from "@famiprog/rtb-mantine";
import { RadComponent } from "@famiprog/rtb-react";
import { Button, Text, TextInput } from "@mantine/core";
import { MouseEvent } from "react";

export class MyScreen1Ui extends ScreenBase {

    text1 = RadComponent.createPlaceholder(Text<"p">);
    textInput1 = RadComponent.createPlaceholder(TextInput);
    button1 = RadComponent.createPlaceholder(Button<"button">);
    button2 = RadComponent.createPlaceholder(Button<"button">);

    constructor() {
        super();
        this.wrapJsxTree(this.renderInitial());
    }

    protected renderInitial() {
        return <div>
            <Text data-compName="text1">Hello world 1!</Text>
            <TextInput data-compName="textInput1" label="What's your name" value="John Doe" onChange={e => this.textInput1.propsValtio.value = e.currentTarget.value} />
            <Button data-compName="button1" onClick={this.onButton1Click.bind(this)}>Say hello</Button>
        </div>
    }

    protected onButton1Click(event: MouseEvent<HTMLButtonElement, globalThis.MouseEvent>): void {
    }

}