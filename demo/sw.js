// Registered by serviceWorkerBoot.js as './sw.js', i.e. relative to index.html; its scope is /demo/.
// Import maps don't work inside service workers, hence the relative path.
import { run } from '../src/serviceWorker/serviceWorker.js';

run();
