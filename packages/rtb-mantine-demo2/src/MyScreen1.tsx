import { MouseEvent } from "react";
import { MyScreen1Ui } from "./MyScreen1.ui.tsx";

export class MyScreen1 extends MyScreen1Ui {

    constructor() {
        super();
        this.title = "My screen 1";
    }

    protected onButton1Click(event: MouseEvent<HTMLButtonElement, globalThis.MouseEvent>): void {
        this.text1.propsValtio.children += " Hello " + this.textInput1.propsValtio.value + "!";
    }

}

export const myScreen1 = new MyScreen1();