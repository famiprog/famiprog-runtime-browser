import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { hello } from './hello.ts'

interface CounterProps {
    label: string;
    step?: number;
}

function Counter({ label, step = 1 }: CounterProps) {
    const [count, setCount] = useState<number>(0);
    return (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span>{label}: <b>{count}</b></span>
            <button onClick={() => setCount(c => c - step)}>-{step}</button>
            <button onClick={() => setCount(c => c + step)}>+{step}</button>
        </div>
    );
}

export default function App() {
    return (
        <div style={{ fontFamily: 'sans-serif', padding: 16 }}>
            <h1>famiprog-runtime-browser demo</h1>
            <p>This <code>.tsx</code> file is transpiled in the browser by the service worker (SWC WASM).</p>
            <p data-testid="hello">{hello("world")}</p>
            <Counter label="By one" />
            <Counter label="By ten" step={10} />
        </div>
    );
}

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <App />
    </StrictMode>,
);
