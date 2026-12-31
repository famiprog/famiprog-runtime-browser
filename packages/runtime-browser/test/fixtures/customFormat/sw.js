import { addCustomInterceptionForFormat, run } from '../../../src/serviceWorker/serviceWorker.js';

addCustomInterceptionForFormat('test', async (request, url, swc) => {
    const original = await (await fetch(request)).text();
    const { code } = await swc.transform(original, { jsc: { parser: { syntax: 'typescript' }, target: 'esnext' } });
    return Response.json({ path: url.pathname, code });
});
run();
