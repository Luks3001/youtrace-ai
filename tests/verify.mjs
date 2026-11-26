import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { metrics, scoreIncident, suggestedPriority, incidentImpact } from '../js/model.js';

const data = JSON.parse(await readFile(new URL('../data/incidents.json', import.meta.url)));
assert.deepEqual(metrics(data), { tickets: 52, incidents: 3, transactions: 50, exposure: 12500, commissions: 1800 });
assert.equal(new Set(data.tickets.map(t => t.id)).size, 52);
assert.equal(new Set(data.transactions.map(t => t.id)).size, 50);
assert.equal(new Set(data.commissions.map(t => t.id)).size, 30);
assert.deepEqual(data.incidents.map(i => incidentImpact(data, i.id).tickets.length), [35, 5, 12]);
assert.deepEqual(data.incidents.map(i => scoreIncident(i, data)), [25, 100, 66]);
assert.deepEqual(data.incidents.map(i => suggestedPriority(i, data)), ['medium', 'critical', 'high']);
assert.equal(scoreIncident({ ...data.incidents[1], tickets: 9999 }, data), 100);
for (const t of [...data.tickets, ...data.transactions, ...data.commissions]) assert(data.incidents.some(i => i.id === t.incidentId));
for (const t of data.tickets) {
  const incident = data.incidents.find(i=>i.id===t.incidentId);
  assert(Date.parse(t.openedAt)>=Date.parse(incident.signals.startedAt),`${t.id} não deve preceder o início do cenário`);
  assert(Date.parse(t.openedAt)<=Date.parse(data.snapshot),`${t.id} precisa estar dentro do recorte`);
}
for (const incident of data.incidents) for (const log of incident.logs) {
  const timestamp=`${data.snapshot.slice(0,10)}T${log.slice(0,8)}-03:00`;
  assert(Date.parse(timestamp)>=Date.parse(incident.signals.startedAt));
  assert(Date.parse(timestamp)<=Date.parse(data.snapshot));
}

// Integração em DOM mínimo: executa os handlers reais sem dependências de navegador.
// Não substitui inspeção de layout, foco ou console em navegador real.
const elements = new Map();
const element = selector => {
  if (!elements.has(selector)) elements.set(selector, { innerHTML: '', textContent: '', value: '', open: false, classList: { add() {}, remove() {}, toggle() {} }, focus() {}, showModal() { this.open = true; }, close() { this.open = false; }, querySelectorAll() { return []; } });
  return elements.get(selector);
};
const handlers = {};
const storage = new Map();
globalThis.document = { querySelector: element, querySelectorAll: () => [], addEventListener: (name, handler) => { handlers[name] = handler; } };
globalThis.window = { addEventListener: (name, handler) => { handlers[name] = handler; }, scrollTo() {} };
globalThis.location = { hash: '#overview' };
globalThis.localStorage = { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) };
globalThis.fetch = async () => ({ ok: true, json: async () => structuredClone(data) });
const click = (id, dataset = {}) => handlers.click({ target: { closest: () => ({ id, dataset }) } });
const navigate = page => { location.hash = `#${page}`; handlers.hashchange(); };
await import('../js/main.js');
assert.match(element('main').innerHTML, /Visão geral/);
assert.match(element('main').innerHTML, /12\.500/);
assert.match(element('main').innerHTML, /1\.800/);
navigate('tickets');
assert.equal((element('main').innerHTML.match(/data-ticket=/g) || []).length, 52);
element('#search').value = 'checkout';
handlers.input({ target: { id: 'search', value: 'checkout' } });
assert.match(element('#ticket-results').innerHTML, /1 de 52 chamados/);
handlers.change({ target: { id: 'category', value: 'Comissões' } });
assert.match(element('#ticket-results').innerHTML, /Nenhum chamado encontrado/);
click('clear-filters');
assert.equal((element('main').innerHTML.match(/data-ticket=/g) || []).length, 52);
navigate('analysis'); click('simulate');
assert.match(element('main').innerHTML, /Correlacionando os cenários/);
await new Promise(resolve => setTimeout(resolve, 1600));
assert.match(element('main').innerHTML, /Análise concluída/);
assert.equal((element('main').innerHTML.match(/class="panel incident-card"/g) || []).length, 3);
click('', { incident: 'INC-002' });
assert.match(element('#dialog-content').innerHTML, /HTTP 504/);
assert.match(element('#dialog-content').innerHTML, /não confirmada/);
assert.match(element('#dialog-content').innerHTML, /Por que esta prioridade/);
assert.match(element('#dialog-content').innerHTML, /Regra de proteção/);
assert.match(element('#dialog-content').innerHTML, /Cobertura das evidências/);
click('', { action: 'accept', id: 'INC-002' });
assert.match(element('#dialog-content').innerHTML, /Sugestão aceita/);
element('#manual-priority').value = 'medium';
click('', { action: 'change', id: 'INC-002' });
assert.match(element('#dialog-content').innerHTML, /badge medium/);
click('', { action: 'investigate', id: 'INC-002' });
assert.match(element('#dialog-content').innerHTML, /Encaminhado para investigação/);
const saved = JSON.parse(storage.get('youtrace-demo-v1'));
assert.equal(saved.decisions['INC-002'].priority, 'medium');
assert.equal(saved.decisions['INC-002'].investigating, true);
assert.equal(saved.history.length, 3);
assert.equal(saved.decisions['INC-002'].policyVersion, '2.0');
await import('../js/main.js?reload-verification');
click('', { incident: 'INC-002' });
assert.match(element('#dialog-content').innerHTML, /badge medium/);
assert.match(element('#dialog-content').innerHTML, /Encaminhado para investigação/);
navigate('incidents');
assert.match(element('main').innerHTML, /Prioridade ajustada de Crítica para Média/);
click('', { ticket: 'CH-1036' });
assert.match(element('#dialog-content').innerHTML, /Chamado CH-1036/);
click('reset'); assert.match(element('#dialog-content').innerHTML, /Reiniciar a demonstração/);
click('confirm-reset');
assert.deepEqual(JSON.parse(storage.get('youtrace-demo-v1')), { analyzed: false, decisions: {}, history: [] });
location.hash = '#inexistente'; handlers.hashchange();
assert.match(element('main').innerHTML, /Visão geral/);
// O atalho de acessibilidade mantém a área atual, sem alterar o hash.
navigate('tickets');
let skipFocused = false, skipPrevented = false;
element('main').focus = () => { skipFocused = true; };
element('main').scrollIntoView = () => {};
handlers.click({target:{closest: selector => selector === 'a.skip' ? {getAttribute:()=> '#main'} : null}, preventDefault(){skipPrevented=true;}});
assert.equal(location.hash,'#tickets');
assert.equal(skipFocused,true);assert.equal(skipPrevented,true);
assert.match(element('main').innerHTML,/Central de chamados/);
storage.set('youtrace-demo-v1', JSON.stringify({analyzed:false,decisions:{'INC-002':{priority:'medium',accepted:true}},history:[]}));
await import('../js/main.js?legacy-policy-verification');
click('', {incident:'INC-002'});
assert.match(element('#dialog-content').innerHTML,/Decisão de política anterior/);
assert.doesNotMatch(element('#dialog-content').innerHTML,/Sugestão aceita pelo avaliador/);
assert.match(element('#dialog-content').innerHTML,/badge medium/);
console.log('OK: dados, unicidade, associações, cálculos, scores, navegação, busca, filtros combinados, estado vazio, análise, evidências, aceitação, ajuste, encaminhamento, persistência, histórico e reinício.');
