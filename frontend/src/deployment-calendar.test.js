import test from 'node:test';
import assert from 'node:assert/strict';
import {conflictingIds, intersectingWindows} from './deployment-calendar.js';

const at = time => new Date('2027-03-' + time + ':00Z');
const window = (id, start, end) => ({id, deploymentStartAt:at(start).toISOString(), deploymentEndAt:at(end).toISOString()});

test('flags overlapping windows across midnight and ignores adjacent boundaries', () => {
  const windows = [
    window('overnight', '01T22:00', '02T02:00'),
    window('short', '01T23:00', '02T00:00'),
    window('touching', '02T02:00', '02T03:00'),
    window('next morning', '02T01:00', '02T01:30')
  ];
  assert.deepEqual(conflictingIds(windows, at('01T00:00'), at('02T00:00')), new Set(['short', 'overnight']));
  assert.deepEqual(conflictingIds(windows, at('02T00:00'), at('03T00:00')), new Set(['next morning', 'overnight']));
  assert.deepEqual(intersectingWindows(windows, at('02T02:00'), at('03T00:00')).map(item => item.id), ['touching']);
});
