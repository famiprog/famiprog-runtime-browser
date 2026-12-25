import { MainComponentBase } from "@famiprog/rtb-mantine";
import { myScreen1 } from "./MyScreen1.tsx";

export class MainComponent extends MainComponentBase {
    constructor() {
        super();
        this.addScreen(myScreen1);
        this.setCurrentScreen(myScreen1);
    }
}

export const mainComponent = new MainComponent();