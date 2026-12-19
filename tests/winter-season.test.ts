import { test } from 'node:test';
import assert from 'node:assert/strict';
import { winterSchedule } from '../src/lib/winter-season';

test('each winter change occurs at local midnight and finishes after January 1', () => {
  const dates = [[11,1,'advent'], [11,24,'eve'], [11,25,'christmas'], [11,26,'countdown'],
    [11,31,'party'], [0,1,'new-year'], [0,2,null]] as const;
  let previous: string | null = null;
  for (const [month, day, current] of dates) {
    const midnight = new Date(month === 0 ? 2027 : 2026, month, day);
    assert.deepEqual(winterSchedule(new Date(+midnight - 1)), { phase: previous, delay: 1 });
    assert.equal(winterSchedule(midnight).phase, current);
    previous = current;
  }
  assert.deepEqual(winterSchedule(new Date(2027, 11, 25)), { phase: null, delay: null });
  assert.equal(winterSchedule(new Date(2026, 11, 1)).delay, 3600000);
});
