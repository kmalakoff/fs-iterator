import type { BigIntStats, Dirent, Stats } from 'fs';
import fs from 'fs';
import path from 'path';
import StackBaseIterator from 'stack-base-iterator';
import depthFirst from './depth-first/index.ts';
import fsCompat from './fs-compat/index.ts';
import type { Entry, IteratorOptions } from './types.ts';

const bigint = process.platform === 'win32' || /^(msys|cygwin)$/.test(process.env.OSTYPE ?? '');

function defaultError(err: NodeJS.ErrnoException): boolean {
  return FSIterator.EXPECTED_ERRORS.indexOf(err.code ?? '') >= 0; // skip known issues
}

export default class FSIterator extends StackBaseIterator<Entry, Entry> {
  static EXPECTED_ERRORS = ['ENOENT', 'EPERM', 'EACCES', 'ELOOP'];
  root: string;
  depth: number;
  readdirOptions: { encoding: 'buffer'; withFileTypes: true; recursive?: boolean };
  statOptions = { bigint };

  constructor(root: string, options: IteratorOptions = {}) {
    super(options);
    this.options.error = options.error || defaultError;
    this.depth = options.depth === undefined ? Infinity : options.depth;
    this.readdirOptions = { encoding: 'utf8', withFileTypes: fs.Dirent && !options.alwaysStat } as unknown as { encoding: 'buffer'; withFileTypes: true; recursive?: boolean };

    this.root = path.resolve(root);
    let cancelled = false;
    function setup(): void {
      cancelled = true;
    }
    this.processing.push(setup);
    fsCompat.readdir(this.root, this.readdirOptions, (err, files) => {
      this.processing.remove(setup);
      if (this.done || cancelled) return;
      if (err) return this.end(err);
      if (files.length) {
        const stackItems = files.map((x) => depthFirst.bind(undefined, { path: undefined, depth: 0, basename: x as unknown as string | Stats | BigIntStats | Dirent })).reverse();
        this.pushList(stackItems);
      }
    });
  }

  // A directory listing can exceed the engine's argument limit, so only the last item goes through push.
  // The earlier ones go straight on the stack, so no processor runs before the whole list is there.
  pushList(items: unknown[]): void {
    const fns = items as Parameters<FSIterator['push']>[0][];
    for (let i = 0; i < fns.length - 1; i++) this.stack.push(fns[i]);
    this.push(fns[fns.length - 1]);
  }
}
