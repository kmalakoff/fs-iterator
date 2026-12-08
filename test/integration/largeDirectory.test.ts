import assert from 'assert';
import fs from 'fs';
import generate from 'fs-generate';
import Iterator, { type Entry } from 'fs-iterator';
import { safeRm } from 'fs-remove-compat';
import path from 'path';
import url from 'url';

const __dirname = path.dirname(typeof __filename !== 'undefined' ? __filename : url.fileURLToPath(import.meta.url));
const TEST_DIR = path.join(__dirname, '..', '..', '.tmp', 'large');
const LARGE_DIR = path.join(TEST_DIR, 'large');
// more entries than one call can take as arguments (about 124000 on Node 26)
const COUNT = 150000;

function count(root: string, callback: (err?: Error | null, total?: number) => void): void {
  let total = 0;
  new Iterator(root).forEach(
    (_entry: Entry): void => {
      total++;
    },
    (err?: Error | null) => callback(err, total)
  );
}

describe('large directory', () => {
  before((done) => {
    safeRm(TEST_DIR, () => {
      generate(TEST_DIR, { large: null }, (err) => {
        if (err) return done(err);
        for (let i = 0; i < COUNT; i++) fs.closeSync(fs.openSync(path.join(LARGE_DIR, `${i}`), 'w'));
        done();
      });
    });
  });
  after((done) => safeRm(TEST_DIR, done));

  it('iterates it as the root', (done) => {
    count(LARGE_DIR, (err, total) => {
      if (err) return done(err);
      assert.equal(total, COUNT);
      done();
    });
  });

  it('iterates it below the root', (done) => {
    count(TEST_DIR, (err, total) => {
      if (err) return done(err);
      assert.equal(total, COUNT + 1);
      done();
    });
  });
});
