import { RadComponent } from "@famiprog/rtb-react";
import { ReactNode } from "react";

export class ScreenBase extends RadComponent {
    title?: ReactNode;

    getTitle() {
        return this.title;
    }
}