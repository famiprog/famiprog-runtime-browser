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
        return <div style={{ position: "relative", height: 400 }}>
            <Text data-compName="text1" style={{ position: "absolute", left: 20, top: 20, width: 400, height: 30 }}>
                Hello world 1!
            </Text>
            <TextInput data-compName="textInput1" style={{ position: "absolute", left: 20, top: 60, width: 250, height: 60 }}
                label="What's your name" value="John Doe" onChange={e => this.textInput1.propsValtio.value = e.currentTarget.value} />
            <Button data-compName="button1" style={{ position: "absolute", left: 20, top: 140, width: 120, height: 40 }}
                onClick={this.onButton1Click.bind(this)}>Say hello</Button>
        </div>
    }

    protected onButton1Click(event: MouseEvent<HTMLButtonElement, globalThis.MouseEvent>): void {
    }

}