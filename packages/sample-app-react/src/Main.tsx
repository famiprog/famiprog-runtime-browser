import { RuntimeBrowserReact } from '@famiprog/rtb-react';
import { MainScreen } from './MainScreen.tsx';

export default class Main {
    static main() {
        RuntimeBrowserReact.renderInRootComponent(<MainScreen />);
    }
}