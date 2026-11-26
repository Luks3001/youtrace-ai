import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { withCurrentDemoDate, demoDateLabel } from '../js/demo-date.js';
import { assessIncident, metrics } from '../js/model.js';
const source = JSON.parse(await readFile(new URL('../data/incidents.json', import.meta.url)));
const today = withCurrentDemoDate(source, new Date('2026-11-27T01:30:00Z'));
assert.equal(today.snapshot, '2026-11-26T11:00:00-03:00');
assert.equal(withCurrentDemoDate(source, new Date('2026-11-27T03:01:00Z')).snapshot, '2026-11-27T11:00:00-03:00');
assert.equal(source.snapshot, '2027-02-18T11:00:00-03:00');
assert.deepEqual(metrics(today), metrics(source));
assert.deepEqual(today.incidents.map(i=>assessIncident(i,today)), source.incidents.map(i=>assessIncident(i,source)));
for(let n=0;n<today.tickets.length;n++) {
  assert.equal(today.tickets[n].openedAt.slice(0,10),'2026-11-26');
  assert.equal(today.tickets[n].openedAt.slice(10),source.tickets[n].openedAt.slice(10));
}
const previousDay = structuredClone(source);
previousDay.incidents[0].signals.startedAt='2027-02-17T08:00:00-03:00';
assert.equal(withCurrentDemoDate(previousDay,new Date('2026-11-26T12:00:00Z')).incidents[0].signals.startedAt,'2026-11-25T08:00:00-03:00');
assert.equal(demoDateLabel(today.snapshot), '26 nov. 2026');
assert.equal(demoDateLabel(today.snapshot,true), '26 de novembro de 2026');
console.log('OK: data de São Paulo, virada do dia, intervalos, registros e scores preservados.');
