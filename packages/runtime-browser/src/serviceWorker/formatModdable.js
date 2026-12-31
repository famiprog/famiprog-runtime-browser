/**
 * `?format=moddable`: for code that runs on a device, not in this page. Registered in `serviceWorker.js`, via `addCustomInterceptionForFormat()`.
 * GET: the file from the server. POST: the content is the one sent by the page; for files that aren't on the server, e.g. chosen by the user.
 * For `.ts`, `.tsx`, and `.js` (to find its syntax errors) => JSON, see `transpileForModdable()`. Other files: served unchanged.
 *
 * @type {import('./serviceWorker.js').InterceptCallback}
 */
export async function interceptModdable(request, url, swc) {
    const response = request.method === 'POST' ? new Response(await request.text()) : await fetch(request);
    if (!response.ok || !/\.(ts|tsx|js)$/.test(url.pathname)) return response;
    return Response.json(await transpileForModdable(url.pathname, await response.text(), swc));
}

/**
 * Unlike `transpile()` from `serviceWorker.js`: modern JS (only the types and JSX are transformed), nothing added to the code, w/ source map.
 * @param {string} pathname
 * @param {string} original
 * @param {import('./serviceWorker.js').Swc} swc
 * @returns {Promise<{ original: string; code: string; map: string } | { original: string; error: string }>}  `error`: a syntax error, as given by SWC
 */
async function transpileForModdable(pathname, original, swc) {
    const filename = pathname.split('/').pop();
    try {
        const { code, map } = await swc.transform(original, {
            filename,
            sourceMaps: true,
            jsc: {
                parser: filename.endsWith('.js') ? { syntax: 'ecmascript' } : { syntax: 'typescript', tsx: filename.endsWith('.tsx') },
                transform: { react: { runtime: 'automatic', importSource: 'react' } },
                target: 'esnext'
            },
            module: { type: 'es6' }
        });
        return { original, code, map };
    } catch (e) {
        return { original, error: String(e?.message ?? e).replace(/\s*Caused by:[\s\S]*$/, '') };
    }
}
