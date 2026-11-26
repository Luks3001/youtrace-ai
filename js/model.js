export const priorityLabels = { critical: 'Crítica', high: 'Alta', medium: 'Média' };
export const money = value => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(value);
// Política demonstrativa v2. Não é um modelo treinado nem um SLA da YouShop.
export const scorePolicy = Object.freeze({
  version: '2.0', critical: 80, high: 50, evidenceMaxAgeMinutes: 120,
  technical: { presentation: 8, degraded: 22, unavailable: 35 },
  operational: { informational: 5, delayed: 18, stopped: 25 },
  reviewMinutes: { informational: 240, delayed: 60, stopped: 30 },
  salesBands: [[10000, 25], [2500, 18], [0.01, 10]],
  commissionBands: [[1500, 18], [500, 12], [0.01, 6]],
  reachBands: [[0.5, 15], [0.2, 12], [0.05, 8], [Number.MIN_VALUE, 4]],
});
const bandPoints = (value, bands) => bands.find(([min]) => value >= min)?.[1] ?? 0;
const sumAmounts = rows => Math.round(rows.reduce((sum, row) => sum + Math.round(row.amount * 100), 0)) / 100;
const validDate = value => typeof value === 'string' && Number.isFinite(Date.parse(value));

// IDs repetidos não aumentam impacto. Conflitos são sinalizados para validação.
function ledger(rows) {
  const ids = new Map(); let valid = Array.isArray(rows);
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row || typeof row.id !== 'string' || !Number.isFinite(row.amount) || row.amount < 0) { valid = false; continue; }
    const previous = ids.get(row.id);
    if (previous && (previous.amount !== row.amount || previous.incidentId !== row.incidentId || previous.status !== row.status)) valid = false;
    if (!previous) ids.set(row.id, row);
  }
  return { rows: [...ids.values()], valid };
}
export function incidentImpact(data, id) {
  return {
    transactions: ledger(data.transactions).rows.filter(t => t.incidentId === id && t.status === 'interrompida'),
    commissions: ledger(data.commissions).rows.filter(c => c.incidentId === id && c.status === 'pendente'),
    tickets: (data.tickets || []).filter(t => t.incidentId === id),
  };
}
export function metrics(data) {
  const interrupted = ledger(data.transactions).rows.filter(t => t.status === 'interrompida');
  const pending = ledger(data.commissions).rows.filter(c => c.status === 'pendente');
  return { tickets: (data.tickets || []).length, incidents: (data.incidents || []).length, transactions: interrupted.length, exposure: sumAmounts(interrupted), commissions: sumAmounts(pending) };
}

export function assessIncident(incident, data) {
  const signals = incident.signals || {};
  const related = incidentImpact(data, incident.id);
  const sales = sumAmounts(related.transactions), commissions = sumAmounts(related.commissions);
  const financialKnown = signals.financialDataComplete === true && ledger(data.transactions).valid && ledger(data.commissions).valid;
  const technical = Object.hasOwn(scorePolicy.technical, signals.technicalState) ? scorePolicy.technical[signals.technicalState] : null;
  const operational = Object.hasOwn(scorePolicy.operational, signals.operationalState) ? scorePolicy.operational[signals.operationalState] : null;
  const populationKnown = Number.isFinite(signals.activeUsers) && signals.activeUsers > 0 && Number.isFinite(incident.users) && incident.users >= 0 && incident.users <= signals.activeUsers;
  const reach = populationKnown ? incident.users / signals.activeUsers : null;
  // Cada dimensão financeira tem faixas próprias. Usa-se a maior contribuição, sem somar dinheiro.
  const financial = financialKnown ? Math.max(bandPoints(sales, scorePolicy.salesBands), bandPoints(commissions, scorePolicy.commissionBands)) : null;
  const components = [
    { key: 'technical', label: 'Criticidade técnica', max: 35, points: technical, reason: ({ presentation: 'Falha de apresentação', degraded: 'Serviço degradado', unavailable: 'Serviço indisponível' })[signals.technicalState] || 'Estado técnico não informado' },
    { key: 'operational', label: 'Efeito no fluxo', max: 25, points: operational, reason: ({ informational: 'Consulta de informações afetada', delayed: 'Processamento atrasado', stopped: 'Fluxo interrompido' })[signals.operationalState] || 'Efeito operacional não informado' },
    { key: 'financial', label: 'Exposição financeira', max: 25, points: financial, reason: financialKnown ? `${money(sales)} em vendas em risco; ${money(commissions)} em comissões pendentes. Faixas separadas, maior contribuição.` : 'Base financeira incompleta ou inconsistente; valor desconhecido não equivale a zero' },
    { key: 'reach', label: 'Alcance entre usuários', max: 15, points: reach === null ? null : bandPoints(reach, scorePolicy.reachBands), reason: reach === null ? 'Base de usuários ativos ausente ou inconsistente' : `${incident.users} de ${signals.activeUsers} usuários ativos no fluxo (${Math.round(reach * 100)}%)` },
  ];
  const partial = components.some(c => c.points === null);
  const score = components.reduce((total, c) => total + (c.points ?? 0), 0);
  const upperBound = score + components.filter(c => c.points === null).reduce((total, c) => total + c.max, 0);
  const targetMinutes = Object.hasOwn(scorePolicy.reviewMinutes, signals.operationalState) ? scorePolicy.reviewMinutes[signals.operationalState] : null;
  const timeKnown = validDate(data.snapshot) && validDate(signals.startedAt) && Date.parse(signals.startedAt) <= Date.parse(data.snapshot);
  const elapsedMinutes = timeKnown ? Math.floor((Date.parse(data.snapshot) - Date.parse(signals.startedAt)) / 60000) : null;
  const overdue = timeKnown && targetMinutes !== null && elapsedMinutes >= targetMinutes;
  const rank = { medium: 0, high: 1, critical: 2 };
  let priority = score >= scorePolicy.critical ? 'critical' : score >= scorePolicy.high ? 'high' : 'medium';
  const reasons = [`Impacto ${partial ? 'parcial ' : ''}de ${score}/100 (${priorityLabels[priority].toLowerCase()} pela faixa do score).`];
  function floor(value, reason) { if (rank[value] > rank[priority]) priority = value; reasons.push(reason); }
  if (signals.essentialFlow === true && signals.operationalState === 'stopped' && signals.technicalState === 'unavailable') floor('critical', 'Regra de proteção: fluxo essencial indisponível e interrompido exige prioridade crítica, independentemente do valor ou da quantidade de chamados.');
  if (overdue && ['delayed', 'stopped'].includes(signals.operationalState)) floor('high', `Urgência: ${elapsedMinutes} min de ocorrência, atingindo a referência demonstrativa de ${targetMinutes} min. Prioridade mínima alta.`);
  if (partial) floor('high', 'Dados de impacto incompletos: prioridade provisória, no mínimo alta, até validação das informações ausentes.');
  const latestTicket = related.tickets.map(t => t.openedAt).filter(validDate).sort((a, b) => Date.parse(b) - Date.parse(a))[0];
  const isFresh = date => validDate(date) && validDate(data.snapshot) && Date.parse(date) <= Date.parse(data.snapshot) && (Date.parse(data.snapshot) - Date.parse(date)) / 60000 <= scorePolicy.evidenceMaxAgeMinutes;
  const evidenceSources = [
    { label: 'Relatos de atendimento', available: related.tickets.length > 0 && isFresh(latestTicket) },
    { label: 'Evidências técnicas', available: (incident.logs || []).length > 0 && isFresh(signals.technicalObservedAt) },
    { label: 'Consulta dos registros financeiros', available: financialKnown && isFresh(signals.financialObservedAt) },
  ];
  const sourceCount = evidenceSources.filter(s => s.available).length;
  return {
    policyVersion: scorePolicy.version, score, upperBound, partial, priority, reasons, components,
    financial: { sales, commissions, known: financialKnown }, reach,
    urgency: { elapsedMinutes, targetMinutes, overdue, known: timeKnown },
    evidence: { sources: evidenceSources, count: sourceCount, label: sourceCount === 3 ? 'Completa' : sourceCount === 2 ? 'Parcial' : 'Limitada' },
  };
}
export function scoreIncident(incident, data) { return assessIncident(incident, data).score; }
export function suggestedPriority(incident, data) { return assessIncident(incident, data).priority; }
export function compareIncidents(a, b, data) {
  const rank = { critical: 3, high: 2, medium: 1 };
  const x = assessIncident(a, data), y = assessIncident(b, data);
  return rank[y.priority] - rank[x.priority] || y.upperBound - x.upperBound || (y.urgency.elapsedMinutes ?? -1) - (x.urgency.elapsedMinutes ?? -1) || a.id.localeCompare(b.id);
}
