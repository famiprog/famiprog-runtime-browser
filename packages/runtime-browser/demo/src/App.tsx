import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { sourceOf } from '../../src/serviceWorker/keepSource.js'
import { DEFAULT_NAME, hello } from './hello.ts'

interface CounterProps {
    label: string;
    step?: number;
}

/** @keepSource – its source is shown below, read at runtime w/ `sourceOf(Counter)` */
function Counter({ label, step = 1 }: CounterProps) {
    // This comment will be seen in the browser
    const [count, setCount] = useState<number>(0);
    return (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span>{label}: <b>{count}</b></span>
            <button onClick={() => setCount(c => c - step)}>-{step}</button>
            <button onClick={() => setCount(c => c + step)}>+{step}</button>
        </div>
    );
}

/** The original source of `Counter` (TS, w/ comments), not the transpiled one (cf. `Counter.toString()`) */
function CounterSource() {
    const source = sourceOf(Counter);
    if (!source) {
        return <p>The source of <code>Counter</code> is not available (a SW version w/o <code>@keepSource</code>?)</p>;
    }
    return <>
        <p>Source of <code>Counter</code>, kept by <code>@keepSource</code>: <code data-testid="counter-source-location">{source.url}:{source.line}</code></p>
        <p>The imports of its file:</p>
        <pre data-testid="counter-source-imports" style={{ background: '#f4f4f4', padding: 8 }}>{source.imports}</pre>
        <pre data-testid="counter-source" style={{ background: '#f4f4f4', padding: 8 }}>{source.text}</pre>
    </>;
}

export default function App() {
    return (
        <div style={{ fontFamily: 'sans-serif', padding: 16 }}>
            <h1>famiprog-runtime-browser demo</h1>
            <p>This <code>.tsx</code> file is transpiled in the browser by the service worker (SWC WASM).</p>
            <p data-testid="hello">{hello(DEFAULT_NAME)}</p>
            <Counter label="By one" />
            <Counter label="By ten" step={10} />
            <CounterSource />
        </div>
    );
}

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <App />
    </StrictMode>,
);
