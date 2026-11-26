const zone = 'America/Sao_Paulo';

// Atualiza apenas o calendário da demonstração. Horários e intervalos são preservados.
export function withCurrentDemoDate(source, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = type => parts.find(p => p.type === type).value;
  const today = `${part('year')}-${part('month')}-${part('day')}`;
  const originalDay = source.snapshot.slice(0, 10);
  const offset = Date.parse(`${today}T00:00:00Z`) - Date.parse(`${originalDay}T00:00:00Z`);
  if (!Number.isFinite(offset)) throw new Error('Recorte da demonstração inválido');
  const shift = value => {
    if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) return value;
    const day = new Date(Date.parse(`${value.slice(0, 10)}T00:00:00Z`) + offset).toISOString().slice(0, 10);
    return day + value.slice(10);
  };
  const data = structuredClone(source);
  data.snapshot = shift(data.snapshot);
  for (const ticket of data.tickets) ticket.openedAt = shift(ticket.openedAt);
  for (const incident of data.incidents) {
    for (const key of ['startedAt', 'technicalObservedAt', 'financialObservedAt']) {
      if (incident.signals) incident.signals[key] = shift(incident.signals[key]);
    }
  }
  return data;
}

export function demoDateLabel(value, long = false) {
  const parts = new Intl.DateTimeFormat('pt-BR', { timeZone: zone, day: '2-digit', month: long ? 'long' : 'short', year: 'numeric' }).formatToParts(new Date(value));
  const part = type => parts.find(p => p.type === type).value;
  return long ? `${part('day')} de ${part('month')} de ${part('year')}` : `${part('day')} ${part('month')} ${part('year')}`;
}
