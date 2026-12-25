import { RadComponent } from "@famiprog/rtb-react";
import { AppShell, Burger, Group, NavLink } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { ReactNode } from "react";
import { ref } from "valtio";
import { ScreenBase } from "./ScreenBase";

export class MainComponentBase extends RadComponent<MainComponentBaseReactProps> {

    protected currentScreen?: ScreenBase;

    getCurrentScreen() {
        return this.currentScreen;
    }

    /** Adds it in the menu (navbar) */
    addScreen(screen: ScreenBase) {
        // `ref()`: otherwise valtio wraps the screen in a proxy => comparing w/ the current screen wouldn't work
        this.propsValtio.screens = [...(this.propsValtio.screens ?? []), ref(screen)];
    }

    setCurrentScreen(newScreen: ScreenBase) {
        this.currentScreen = newScreen;
        this.propsValtio.currentScreen = ref(newScreen);
        this.propsValtio.title = newScreen.getTitle();
        this.clearChildren();
        this.addChild(newScreen);
    }

    constructor() {
        super();
        this.wrapJsxTree(this.renderInitial());
    }

    protected renderInitial() {
        return <MainComponentBaseReact onScreenClick={screen => this.setCurrentScreen(screen)} />;
    }
}

interface MainComponentBaseReactProps {
    title?: ReactNode;
    screens?: ScreenBase[];
    currentScreen?: ScreenBase;
    onScreenClick?: (screen: ScreenBase) => void;
    children?: ReactNode;
}

function MainComponentBaseReact({ title, screens, currentScreen, onScreenClick, children }: MainComponentBaseReactProps) {
    const [opened, { toggle, close }] = useDisclosure();

    return (
        <AppShell
            header={{ height: 60 }}
            navbar={{ width: 300, breakpoint: 'sm', collapsed: { mobile: !opened } }}
            padding="md"
        >
            <AppShell.Header>
                <Group h="100%" px="md">
                    <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" />
                    {title ?? "No title"}
                </Group>
            </AppShell.Header>
            <AppShell.Navbar p="md">
                {screens?.map(screen =>
                    <NavLink key={screen.key} component="button" label={screen.getTitle()} active={screen === currentScreen}
                        onClick={() => {
                            onScreenClick?.(screen);
                            // on mobile, the navbar covers the screen
                            close();
                        }} />)}
            </AppShell.Navbar>
            <AppShell.Main>
                {children}
            </AppShell.Main>
        </AppShell>
    );
}