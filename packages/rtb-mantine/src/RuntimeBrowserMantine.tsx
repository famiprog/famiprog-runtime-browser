import { MantineProvider } from '@mantine/core';
import { ReactNode } from "react";
import { RuntimeBrowserReact } from "@famiprog/rtb-react";
import { Button_Basic, Button_Gradient, Buttons_Variants } from './ButtonExamples.tsx';

export class RuntimeBrowserMantine {
    static {
        const OldRootComponent = RuntimeBrowserReact.rootComponent;
        RuntimeBrowserReact.rootComponent = ({ children }: { children: ReactNode }) => <OldRootComponent>
            <MantineProvider>{children}</MantineProvider>
        </OldRootComponent>
    }
}

const CATEG_BUTTON = "button";

RuntimeBrowserReact.addTemplateCategory("button", "Button1");
RuntimeBrowserReact.addTemplateCategory("checkbox", "Checkbox1");

RuntimeBrowserReact.addTemplate(CATEG_BUTTON, Button_Basic);
RuntimeBrowserReact.addTemplate(CATEG_BUTTON, Button_Gradient, "With gradient");
RuntimeBrowserReact.addTemplate(CATEG_BUTTON, Buttons_Variants);
