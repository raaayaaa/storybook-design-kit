// Journey, Node side: the code is read in a thread of its own. A big project takes a minute: Storybook keeps answering, and
// keeps running if the reading runs out of memory.
import { Worker } from 'node:worker_threads';

const CODE = `const { parentPort, workerData: d } = require('node:worker_threads');
import(d.url).then((m) => m.scanProject(d.root, d.index)).then((r) => parentPort.postMessage(r));`;

/** The answer of the module's own scanProject (url: that module). */
export const aside = (url, root, index) =>
  new Promise((done) => {
    const failed = (e) => done({ ok: false, root, error: String(e?.message ?? e).split('\n')[0] });
    try {
      const worker = new Worker(CODE, { eval: true, workerData: { url, root, index } });
      worker.once('message', (r) => {
        done(r);
        void worker.terminate();
      });
      worker.once('error', failed);
      worker.once('exit', () => failed('the code reader stopped'));
    } catch (e) {
      failed(e);
    }
  });
