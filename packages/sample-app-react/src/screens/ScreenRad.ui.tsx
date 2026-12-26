import { RadComponent } from "@famiprog/rtb-react";
import { Button } from "@mantine/core";

/** Fixture for the tests of rtb-react. `Button2` intentionally has no field: the editor should still show the screen */
export class ScreenRadUi extends RadComponent {

    Button1 = RadComponent.createPlaceholder(Button<"button">);

    constructor() {
        super();
        this.wrapJsxTree(this.renderInitial());
    }

    protected renderInitial() {
        return <div style={{ position: "relative", height: 300 }}>
            <Button data-compName="Button1" style={{ position: "absolute", left: 20, top: 20, width: 120, height: 40 }}
                onClick={this.onButton1Click.bind(this)}>Button1</Button>
            <Button data-compName="Button2" style={{ position: "absolute", left: 200, top: 20, width: 120, height: 40 }}>Button2</Button>
        </div>;
    }

    protected onButton1Click() {
    }
}
