import type { ComponentDescriptor } from "@famiprog/rtb-react";

export const buttonComponentDescriptor: ComponentDescriptor = {
    tag: "Button",
    properties: {
        variant: { enum: ["default", "filled", "gradient", "light", "outline", "subtle", "transparent", "white"], default: "filled" },
        color: { type: "string", default: "blue", editor: "color" },
        size: { type: "string", default: "sm", editor: "size" },
        radius: { type: ["string", "number"], default: "md", editor: "size" }
    }
};
