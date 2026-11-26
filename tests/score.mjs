import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { assessIncident, compareIncidents, metrics, scorePolicy } from '../js/model.js';
const base = JSON.parse(await readFile(new URL('../data/incidents.json', import.meta.url)));
const test = (name, action) => { action(); console.log(`OK: ${name}`); };
const clone = () => structuredClone(base);
const assess = (d, id = 'INC-002') => assessIncident(d.incidents.find(i => i.id === id), d);
test('Scores são derivados e a ordenação é reproduzível', () => {
  assert.deepEqual(base.incidents.map(i => assessIncident(i, base).score), [25, 100, 66]);
  assert.deepEqual([...base.incidents].sort((a,b)=>compareIncidents(a,b,base)).map(i=>i.id), ['INC-002','INC-003','INC-001']);
  assert.deepEqual(assess(base), assess(clone()));
});
test('Dimensões financeiras respondem a alterações nos registros', () => {
  const d = clone(); d.transactions.forEach(t=>{t.amount=20;});
  assert.equal(assess(d).financial.sales, 1000);
  assert.equal(assess(d).components.find(c=>c.key==='financial').points, 10);
  assert.equal(assess(d).score, 85);
});
test('Faixas financeiras de vendas respeitam fronteiras', () => {
  for (const [amount, expected] of [[0,0],[0.01,10],[2499.99,10],[2500,18],[9999.99,18],[10000,25]]) {
    const d=clone(); d.transactions=[{...d.transactions[0],amount}];
    assert.equal(assess(d).components.find(c=>c.key==='financial').points,expected);
  }
});
test('Faixas próprias de comissão e separação entre valores', () => {
  for (const [amount, expected] of [[0,0],[0.01,6],[499.99,6],[500,12],[1499.99,12],[1500,18]]) {
    const d=clone(); d.commissions=[{...d.commissions[0],amount}];
    assert.equal(assess(d,'INC-003').components.find(c=>c.key==='financial').points,expected);
  }
  const d=clone();d.commissions.push({...d.commissions[0],id:'COM-mixed',incidentId:'INC-002',amount:100000});
  assert.equal(assess(d).components.find(c=>c.key==='financial').points,25);
  assert.equal(assess(d).financial.sales,12500);assert.equal(assess(d).financial.commissions,100000);
});
test('Alcance usa proporção do fluxo e valida denominador', () => {
  for (const [users,expected] of [[0,0],[1,4],[5,8],[19,8],[20,12],[49,12],[50,15]]) {
    const d=clone();d.incidents[1].users=users;
    assert.equal(assess(d).components.find(c=>c.key==='reach').points,expected);
  }
  const d=clone();d.incidents[1].signals.activeUsers=0;
  assert.equal(assess(d).reach,null);assert.equal(assess(d).partial,true);
});
test('Volume de chamados não altera impacto nem urgência', () => {
  const d=clone();d.tickets.push(...Array.from({length:100},(_,n)=>({...d.tickets[0],id:`extra-${n}`})));
  assert.equal(assess(d,'INC-001').score,25);assert.equal(assess(d,'INC-001').priority,'medium');
});
test('Menor cobertura não reduz a prioridade de um fluxo interrompido', () => {
  const d=clone();d.incidents[1].logs=[];d.tickets=[];
  assert.equal(assess(d).evidence.count,1);assert.equal(assess(d).score,100);assert.equal(assess(d).priority,'critical');
});
test('Regra de proteção opera mesmo com zero financeiro identificado', () => {
  const d=clone();d.transactions=[];d.incidents[1].users=1;
  assert.equal(assess(d).score,64);assert.equal(assess(d).priority,'critical');
  assert(assess(d).reasons.some(r=>r.includes('Regra de proteção')));
});
test('Dados ausentes não são tratados como zero observado', () => {
  const d=clone();delete d.transactions;
  assert.equal(assess(d).financial.known,false);assert.equal(assess(d).partial,true);
  assert.equal(assess(d).score,75);assert.equal(assess(d).upperBound,100);assert.equal(assess(d).priority,'critical');
  d.incidents[0].signals.activeUsers=null;
  assert.equal(assess(d,'INC-001').priority,'high');
});
test('IDs repetidos não inflam dinheiro ou quantidade de transações', () => {
  const d=clone();d.transactions.push({...d.transactions[0]});d.commissions.push({...d.commissions[0]});
  assert.deepEqual(metrics(d),metrics(base));assert.equal(assess(d).score,100);
});
test('Valores inválidos e IDs em conflito exigem validação', () => {
  for(const amount of [-1,NaN,Infinity]){const d=clone();d.transactions[0].amount=amount;assert.equal(assess(d).partial,true);}
  const d=clone();d.transactions.push({...d.transactions[0],amount:999});assert.equal(assess(d).financial.known,false);
});
test('Registros concluídos não entram na exposição atual', () => {
  const d=clone();d.transactions[0].status='concluida';d.commissions[0].status='paga';
  assert.equal(metrics(d).transactions,49);assert.equal(metrics(d).exposure,12250);assert.equal(metrics(d).commissions,1740);
});
test('O tempo eleva atraso de menor impacto para alta, sem alterar índice', () => {
  const d=clone();const i=d.incidents[2];i.signals.technicalState='presentation';i.users=1;d.commissions=[];i.signals.startedAt='2027-02-18T10:30:00-03:00';
  assert.equal(assess(d,'INC-003').score,30);assert.equal(assess(d,'INC-003').priority,'medium');
  i.signals.startedAt='2027-02-18T10:00:00-03:00';
  assert.equal(assess(d,'INC-003').priority,'high');assert.equal(assess(d,'INC-003').score,30);
});
test('Idade sozinha não transforma erro visual em crítico', () => {
  const d=clone();d.incidents[0].signals.startedAt='2027-02-17T08:00:00-03:00';
  assert.equal(assess(d,'INC-001').priority,'medium');
});
test('Datas futuras ou inválidas não produzem tempos negativos', () => {
  for(const date of ['inválido','2027-02-18T12:00:00-03:00']){const d=clone();d.incidents[1].signals.startedAt=date;assert.equal(assess(d).urgency.elapsedMinutes,null);}
});
test('Evidências vencidas mudam cobertura, sem alterar gravidade', () => {
  const d=clone();d.incidents[1].signals.technicalObservedAt='2027-02-18T08:00:00-03:00';
  assert.equal(assess(d).evidence.count,2);assert.equal(assess(d).priority,'critical');
});
test('Faixas de prioridade e limite total do índice', () => {
  assert.equal(scorePolicy.critical,80);assert.equal(scorePolicy.high,50);
  for(const i of base.incidents){const a=assessIncident(i,base);assert(a.score>=0&&a.upperBound<=100);}
  const d=clone(); const i=d.incidents[1]; i.signals.essentialFlow=false;
  i.signals.technicalState='presentation';i.signals.operationalState='informational';i.users=20;
  assert.equal(assess(d).score,50);assert.equal(assess(d).priority,'high');
  i.users=5;assert.equal(assess(d).score,46);assert.equal(assess(d).priority,'medium');
  i.signals.technicalState='degraded';i.signals.operationalState='stopped';
  assert.equal(assess(d).score,80);assert.equal(assess(d).priority,'critical');
  i.signals.technicalState='unavailable';i.signals.operationalState='delayed';d.transactions.forEach(t=>{t.amount=100;});
  assert.equal(assess(d).score,79);assert.equal(assess(d).priority,'high');
});
