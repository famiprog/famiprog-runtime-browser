// Registered by serviceWorkerBoot.js as './sw.js', i.e. relative to index.html; its scope is /packages/runtime-browser/demo/.
// Import maps don't work inside service workers, hence the relative path.

import { run } from '../src/serviceWorker/serviceWorker.js';
// import { run } from 'https://esm.sh/gh/famiprog/famiprog-runtime-browser@v0.1.0/packages/runtime-browser/src/serviceWorker/serviceWorker.js?raw';
// import { run } from 'https://cdn.jsdelivr.net/gh/famiprog/famiprog-runtime-browser@v0.1.0/packages/runtime-browser/src/serviceWorker/serviceWorker.js';

run();
