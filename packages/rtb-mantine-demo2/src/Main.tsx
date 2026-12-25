import { RuntimeBrowserReact } from '@famiprog/rtb-react';
import { mainComponent } from './MainComponent.tsx';

export default class Main {
    static main() {
        RuntimeBrowserReact.renderInRootComponent(mainComponent.reactElement);
    }
}