console.log("famiprog-runtime-tsrb/serviceWorkerBoot.js v2");

export async function ensureSwInstalledAndRun(callback) {
    const controller = navigator.serviceWorker.controller;
    // In VS Code web/serve from client, there is a SW on /preview/sw.js that kind of
    // extends/reuses this SW (for transpiling). This is because 2 SWs are not possible.
    // Hence detect /preview/sw.js, and if so don't try to register another SW.
    // A more advanced detection/handshake may be done. For the moment I don't see it necessary.
    // Using messaging. This would ask the installed
    // SW something, and based on the answer we'd say "aha, so you are the SW guy in preview".
    if (controller && new URL(controller.scriptURL).pathname === '/preview/sw.js') {
        callback();
        return;
    }

    await navigator.serviceWorker.register('./sw.js', { type: 'module' });
    if (!navigator.serviceWorker.controller) {
        // First load: SW just installed but not yet controlling; reload so it intercepts.
        await navigator.serviceWorker.ready;
        window.location.reload();
    } else {
        callback();
    }
}
