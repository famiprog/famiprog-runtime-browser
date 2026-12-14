import { MantineProvider } from '@mantine/core';
import { ReactNode } from "react";
import { RuntimeBrowserReact } from "@famiprog/rtb-react";

export class RuntimeBrowserMantine {
    static {
        const OldRootComponent = RuntimeBrowserReact.rootComponent;
        RuntimeBrowserReact.rootComponent = ({ children }: { children: ReactNode }) => <OldRootComponent>
            <MantineProvider>{children}</MantineProvider>
        </OldRootComponent>
    }
}