import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { Blob as NodeBlob } from 'node:buffer';

// jsdom implementa Blob sin arrayBuffer() y fake-indexeddb no lo clona bien; el Blob de Node sí.
globalThis.Blob = NodeBlob as unknown as typeof Blob;

import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
afterEach(() => cleanup());
