import { Component, type ReactNode } from "react";

/**
 * Message + stack. Chrome: `stack` starts w/ the message. Firefox: `stack` w/o the message, and "" for a failed dynamic import
 * (=> `stack ?? message` showed nothing)
 */
export function errorText(e: Error) {
    const message = String(e);
    return !e.stack ? message : e.stack.startsWith(message) ? e.stack : message + "\n" + e.stack;
}

/** E.g. `throw "x"` => an `Error` */
export function toError(e: unknown): Error {
    return e instanceof Error ? e : new Error(String(e));
}

interface ErrorBoundaryProps {
    renderError: (error: Error) => ReactNode;
    children: ReactNode;
}

/**
 * An error while rendering `children` (e.g. `Button is not defined`: the module loads, the function fails when called) => `renderError` in
 * their place. W/o it, React unmounts the whole page. Logged in the console (w/ the stack) by React (cf. `onCaughtError` of `createRoot()`).
 * Cf. `ERP_EditorRuntimePartTad.feature_ERR_errors_displayed`.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, { error?: Error }> {

    state: { error?: Error } = {};

    static getDerivedStateFromError(error: unknown) {
        return { error: toError(error) };
    }

    render() {
        return this.state.error ? this.props.renderError(this.state.error) : this.props.children;
    }
}
