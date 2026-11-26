import { icon, hydrateIcons } from './icons.js';
import { withCurrentDemoDate, demoDateLabel } from './demo-date.js';
import { money, metrics, scoreIncident, suggestedPriority, priorityLabels, incidentImpact, assessIncident, compareIncidents, scorePolicy } from './model.js';

const main = document.querySelector('main');
const dialog = document.querySelector('dialog');
const storeKey = 'youtrace-demo-v1';
const titles = { overview: 'Visão geral', tickets: 'Central de chamados', analysis: 'Análise inteligente', incidents: 'Incidentes' };
let data, state, busy = false, timer, toastTimer, storageAvailable = true;
let filters = { search: '', user: '', category: '', status: '' };
const freshState = () => ({ analyzed: false, decisions: {}, history: [] });
const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const time = value => new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }).format(new Date(value));
const currentPage = () => Object.hasOwn(titles, location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
const priority = incident => state.decisions[incident.id]?.priority || suggestedPriority(incident, data);
const ordered = () => [...data.incidents].sort((a, b) => compareIncidents(a, b, data));
const badge = incident => `<span class="badge ${priority(incident)}">${priorityLabels[priority(incident)]}</span>`;
const status = incident => state.decisions[incident.id]?.investigating ? '<span class="status investigating">Em investigação</span>' : '<span class="status">Aguardando triagem</span>';

function save() { try { localStorage.setItem(storeKey, JSON.stringify(state)); } catch { storageAvailable = false; toast('Armazenamento indisponível. As decisões ficam apenas nesta sessão.'); } }
function read() {
  try {
    const parsed = JSON.parse(localStorage.getItem(storeKey));
    if (!parsed) return freshState();
    if (typeof parsed.analyzed !== 'boolean' || !parsed.decisions || !Array.isArray(parsed.history)) return freshState();
    const clean = freshState(); clean.analyzed = parsed.analyzed;
    for (const incident of data.incidents) {
      const d = parsed.decisions[incident.id];
      if (d && Object.hasOwn(priorityLabels, d.priority)) clean.decisions[incident.id] = { priority: d.priority, investigating: d.investigating === true, accepted: d.accepted === true && d.policyVersion === scorePolicy.version, policyVersion: d.policyVersion || '1.0', needsReview: d.policyVersion !== scorePolicy.version };
    }
    clean.history = parsed.history.filter(h => typeof h.text === 'string' && Number.isFinite(Date.parse(h.at))).slice(0, 100);
    return clean;
  } catch { storageAvailable = false; return freshState(); }
}
function toast(message) { const el = document.querySelector('#toast'); el.textContent = message; el.classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('visible'), 4500); }
function log(text) { state.history.unshift({ at: new Date().toISOString(), text }); state.history = state.history.slice(0, 100); save(); }
function heading(title, subtitle, actions = '') { return `<div class="page-heading"><div><h1>${title}</h1><p>${subtitle}</p></div><div class="heading-actions">${actions}</div></div>`; }
function impactValue(incident) { const a = assessIncident(incident, data); return a.financial.known ? a.financial.sales || a.financial.commissions : null; }
function impactLabel(incident) { const value = impactValue(incident); return value === null ? 'A validar' : money(value); }
function incidentTable() {
  return `<div class="table-scroll"><table><thead><tr><th>Incidente</th><th>Prioridade</th><th>Status</th><th>Usuários afetados</th><th>Impacto estimado</th><th><span class="muted">Detalhes</span></th></tr></thead><tbody>${ordered().map(incident => `<tr><td><div class="incident-name">${icon(incident.icon)}<div><strong>${incident.title}</strong><small>${incident.id} · ${incidentImpact(data, incident.id).tickets.length} chamados relacionados</small></div></div></td><td>${badge(incident)}</td><td>${status(incident)}</td><td>${incident.users} <span class="muted">usuários</span></td><td class="financial-cell"><strong>${impactLabel(incident)}</strong><small>${incident.id === 'INC-002' ? 'Vendas potencialmente em risco' : incident.id === 'INC-003' ? 'Comissões pendentes' : 'Exposição direta identificada'}</small></td><td><button class="icon-button" data-incident="${incident.id}" aria-label="Ver detalhes: ${incident.title}">${icon('chevron')}</button></td></tr>`).join('')}</tbody></table></div>`;
}
function lineChart() {
  const counts = Array.from({ length: 7 }, (_, i) => data.tickets.filter(t => { const minute = Number(t.openedAt.slice(11, 13)) * 60 + Number(t.openedAt.slice(14, 16)); return Math.floor((minute - 480) / 30) === i; }).length);
  const max = Math.max(5, Math.ceil(Math.max(...counts) / 5) * 5);
  const points = counts.map((n, i) => [40 + i * 73, 157 - n / max * 125]);
  const path = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
  return `<div class="line-chart"><svg viewBox="0 0 500 190" role="img" aria-labelledby="chart-title"><title id="chart-title">Chamados por intervalo de 30 minutos: ${counts.map((n, i) => `${8 + Math.floor(i / 2)}h${i % 2 ? '30' : '00'}: ${n}`).join('; ')}. Total: ${data.tickets.length}.</title><defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#a4ed14" stop-opacity=".17"/><stop offset="1" stop-color="#a4ed14" stop-opacity="0"/></linearGradient></defs>${[0, 1, 2, 3].map(i => `<line class="grid-line" x1="40" x2="480" y1="${157 - i * 42}" y2="${157 - i * 42}"/><text class="chart-text" x="12" y="${161 - i * 42}">${Math.round(max * i / 3)}</text>`).join('')}<path d="${path} L478 157 L40 157Z" fill="url(#area)"/><path d="${path}" fill="none" stroke="#a4ed14" stroke-width="2.5" stroke-linejoin="round"/>${points.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3" fill="#a4ed14"><title>${counts[i]} chamados</title></circle><text class="chart-text" text-anchor="middle" x="${x}" y="182">${String(8 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}</text>`).join('')}</svg></div>`;
}
function overview() {
  const m = metrics(data);
  const distribution = Object.entries(priorityLabels).map(([key,label])=>({key,label,count:data.incidents.filter(i=>suggestedPriority(i,data)===key).length,color:{critical:'#fb818b',high:'#f4c76c',medium:'#7fafff'}[key]}));
  let sweep = 0;
  const donut = distribution.filter(d=>d.count).map(d=>{const from=sweep;sweep+=d.count/m.incidents*100;return `${d.color} ${from}% ${sweep}%`;}).join(',');
  const cards = [ ['Chamados recebidos', m.tickets, 'inbox', '<em>3 categorias</em> de atendimento'], ['Incidentes identificados', m.incidents, 'layers', `<em>${data.incidents.filter(i=>suggestedPriority(i,data)==='critical').length} ${data.incidents.filter(i=>suggestedPriority(i,data)==='critical').length === 1 ? 'crítico' : 'críticos'}</em> na classificação sugerida`], ['Transações afetadas', m.transactions, 'cart', 'Tentativas únicas interrompidas'], ['Vendas em risco', money(m.exposure), 'wallet', 'Volume bruto potencial · não é prejuízo'] ];
  return heading('Visão geral', 'O que precisa da sua atenção, antes de se tornar um problema maior.', `<span class="date-label">${icon('clock')}${demoDateLabel(data.snapshot)} · 08h–11h</span><a class="button primary" href="#analysis">${icon('sparkles')}Analisar sinais</a>`)
    + `<section class="metrics" aria-label="Indicadores operacionais">${cards.map(([label, value, glyph, note]) => `<article class="metric"><div class="metric-label">${label}<span class="metric-icon">${icon(glyph)}</span></div><div class="metric-value">${value}</div><small>${note}</small></article>`).join('')}</section>
    <section class="insight">${icon('sparkles')}<div><h2>Menos chamados. Maior impacto no negócio.</h2><p>O checkout tem <strong>5 chamados e ${money(m.exposure)} em vendas em risco</strong>. O erro visual tem 35 relatos e nenhuma exposição direta identificada.</p></div><button class="text-button" data-incident="INC-002">Entender a prioridade</button></section>
    <div class="charts"><section class="panel"><div class="panel-head"><div><h2>Evolução dos chamados</h2><p>Volume recebido a cada 30 minutos</p></div><span class="legend"><span class="live-dot"></span>Chamados</span></div>${lineChart()}</section><section class="panel"><div class="panel-head"><div><h2>Distribuição de incidentes</h2><p>Por prioridade sugerida · ${m.incidents} identificados</p></div></div><div class="donut-wrap"><div class="donut" style="background:conic-gradient(${donut})" role="img" aria-label="${m.incidents} incidentes: ${distribution.map(d=>`${d.count} com prioridade ${d.label.toLowerCase()}`).join(', ')}"><div class="donut-text"><strong>${m.incidents}</strong><small>incidentes</small></div></div><div class="donut-legend">${Object.entries(priorityLabels).map(([key, label]) => `<div class="donut-row"><span class="swatch" style="background:var(--${key === 'critical' ? 'red' : key === 'high' ? 'yellow' : 'blue'})"></span>${label}<b>${data.incidents.filter(i => suggestedPriority(i, data) === key).length}</b></div>`).join('')}</div></div></section></div>
    <section class="panel"><div class="table-head"><div><h2>Incidentes prioritários</h2><p>Ordem sugerida pelo impacto no negócio, com validação humana</p></div><a class="text-button" href="#incidents">Ver incidentes</a></div>${incidentTable()}<div class="table-bottom"><span>${m.incidents} incidentes identificados · ${m.tickets} chamados correlacionados</span><span>Dados da demonstração</span></div></section><p class="bottom-note">${icon('file')}Comissões pendentes: ${money(m.commissions)} em 30 registros. Dimensão separada das vendas em risco; os valores não são somados.</p>`;
}
function ticketRows() {
  const search = filters.search.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const rows = data.tickets.filter(t => (!filters.user || t.userType === filters.user) && (!filters.category || t.category === filters.category) && (!filters.status || t.status === filters.status) && `${t.id} ${t.description} ${t.category} ${t.userType}`.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(search));
  return `<div class="table-scroll"><table><thead><tr><th>Chamado</th><th>Usuário</th><th>Descrição do problema</th><th>Abertura</th><th>Categoria</th><th>Status</th></tr></thead><tbody>${rows.map(t => `<tr><td><button class="ticket-link" data-ticket="${t.id}">${t.id}</button></td><td>${t.userType}</td><td class="description-cell">${t.description}</td><td>${time(t.openedAt)}</td><td>${t.category}</td><td><span class="status">${t.status}</span></td></tr>`).join('')}</tbody></table></div>${!rows.length ? '<div class="empty">Nenhum chamado encontrado. Tente ajustar a busca ou os filtros.</div>' : ''}<div class="table-bottom" role="status"><span>${rows.length} de ${data.tickets.length} chamados</span><span>${demoDateLabel(data.snapshot, true)} · horários de Brasília · dados sintéticos</span></div>`;
}
function tickets() {
  const select = (id, label, values) => `<select id="${id}" aria-label="${label}"><option value="">${label}</option>${values.map(v => `<option${filters[id] === v ? ' selected' : ''}>${v}</option>`).join('')}</select>`;
  return heading('Central de chamados', 'Cada relato é um sinal. Encontre os que contam a mesma história.', `<span class="date-label">${demoDateLabel(data.snapshot)} · dados sintéticos</span>`) + `<div class="filters"><label class="search-field">${icon('search')}<input id="search" type="search" placeholder="Buscar por ID, descrição ou categoria…" aria-label="Buscar chamados" value="${escape(filters.search)}"></label>${select('user', 'Todos os usuários', ['Comprador', 'Creator', 'Produtor'])}${select('category', 'Todas as categorias', ['Interface', 'Pagamentos', 'Comissões'])}${select('status', 'Todos os status', ['Aberto', 'Em triagem'])}<button class="button" id="clear-filters">Limpar filtros</button></div><section class="panel" id="ticket-results" aria-label="Chamados recebidos">${ticketRows()}</section>`;
}
function rules() {
  return `<details class="panel rules"><summary>Como a prioridade é calculada? · Política v${scorePolicy.version}</summary>
    <p>Primeiro calculamos o índice de impacto. Depois aplicamos regras de urgência e proteção. A cobertura das evidências aparece separada: não aumenta nem reduz a gravidade.</p>
    <div class="rules-grid">${[['Criticidade técnica',35],['Efeito no fluxo',25],['Exposição financeira',25],['Alcance entre usuários',15]].map(([label,weight])=>`<span><b>Até ${weight}</b>${label}</span>`).join('')}</div>
    <p><strong>Faixas:</strong> crítica a partir de 80 pontos, alta a partir de 50, média abaixo de 50. Indisponibilidade com interrupção de um fluxo essencial exige prioridade crítica, mesmo com poucos chamados ou valor desconhecido. Dados de impacto incompletos exigem validação e prioridade provisória no mínimo alta.</p>
    <p><strong>Financeiro:</strong> vendas em risco ≥ R$ 10.000: 25 pontos; ≥ R$ 2.500: 18; valor positivo: 10. Comissões pendentes ≥ R$ 1.500: 18; ≥ R$ 500: 12; valor positivo: 6. Zero identificado: 0. Cada dimensão tem sua faixa; usamos a maior contribuição, sem somar dinheiro.</p>
    <p><strong>Alcance:</strong> usuários afetados ÷ usuários ativos no mesmo fluxo. ≥ 50%: 15 pontos; ≥ 20%: 12; ≥ 5%: 8; acima de zero: 4. O número de chamados não entra no índice.</p>
    <p><strong>Urgência:</strong> referências de revisão de 30 min para fluxo interrompido, 60 min para atrasado e 240 min para consulta. Atraso ou interrupção atingindo a referência eleva a prioridade mínima para alta. Consulta visual não vira crítica pelo tempo. São referências fictícias, não SLAs da YouShop.</p>
    <p><strong>Cobertura:</strong> verificamos relatos, evidências técnicas e consulta financeira com até 120 min de idade em relação ao recorte. Cobertura não é probabilidade de acerto nem confirmação da causa.</p>
    <p>${ordered().map(i=>`${i.short}: ${scoreIncident(i,data)}/100`).join('; ')}. Estados do serviço, bases de 100 usuários ativos por fluxo e horários são sintéticos. Faixas e regras são demonstrativas e precisam de calibração.</p></details>`;
}
function scoreExplanation(i) {
  const a = assessIncident(i, data);
  return `<section class="detail-section score-explanation"><h3>${icon('activity')}Por que esta prioridade?</h3>
    <div class="score-summary"><div><span class="eyebrow">ÍNDICE DE IMPACTO</span><strong>${a.partial ? `${a.score}–${a.upperBound}` : a.score}<small>/100</small></strong><span>${a.partial ? 'Faixa parcial · dados incompletos' : 'Soma de quatro dimensões observadas'}</span></div><div><span class="eyebrow">PRIORIDADE SUGERIDA</span><strong class="${a.priority}">${priorityLabels[a.priority]}</strong><span>Política demonstrativa v${a.policyVersion}</span></div></div>
    <p class="score-thresholds">Faixa inicial: 80–100 = crítica · 50–79 = alta · 0–49 = média. As regras de proteção e urgência podem elevar essa prioridade.</p><div class="score-components">${a.components.map(c=>`<div class="score-component"><div><b>${c.label}</b><span>${c.points === null ? 'A validar' : `${c.points} / ${c.max} pontos`}</span></div>${c.points === null ? '<p>Informação desconhecida. Sem atribuição de zero.</p>' : `<meter min="0" max="${c.max}" value="${c.points}" aria-label="${c.label}: ${c.points} de ${c.max} pontos">${c.points}/${c.max}</meter>`}<p>${escape(c.reason)}</p></div>`).join('')}</div>
    <h3>Regras que sustentam a sugestão</h3><ul>${a.reasons.map(r=>`<li>${escape(r)}</li>`).join('')}</ul>
    <p class="score-time">${icon('clock')}${a.urgency.known ? `${a.urgency.elapsedMinutes} min desde o início observado · referência de revisão: ${a.urgency.targetMinutes ?? 'a validar'} min` : 'Início ou horário do recorte ausente/inconsistente: validar urgência.'}</p>
    <div class="evidence-coverage"><h3>Cobertura das evidências: ${a.evidence.label.toLowerCase()} (${a.evidence.count}/3)</h3>${a.evidence.sources.map(source=>`<p>${icon(source.available?'check':'alert')}${source.label}<span>${source.available?'Atual no recorte':'Ausente ou desatualizada'}</span></p>`).join('')}<small>Recorte simulado: ${demoDateLabel(data.snapshot)}, ${time(data.snapshot)} (Brasília). Cobertura não é confiança estatística. A causa continua não confirmada.</small></div></section>`;
}
function incidentCards() { return `<div class="incident-grid">${ordered().map(i => { const related = incidentImpact(data, i.id); const assessment = assessIncident(i, data); return `<article class="panel incident-card"><div class="incident-card-header"><i class="${priority(i)}">${icon(i.icon)}</i>${badge(i)}</div><span class="eyebrow">${i.id} · IMPACTO ${assessment.partial ? `${assessment.score}–${assessment.upperBound}` : assessment.score}/100</span><h2>${i.title}</h2><p>${i.id === 'INC-002' ? 'Poucos relatos, alto impacto. Investigue primeiro.' : i.id === 'INC-003' ? 'Atraso operacional com valores a conciliar.' : 'Alto volume de relatos, sem transações afetadas.'}</p><div class="card-stats"><div><strong>${related.tickets.length}</strong><small>chamados</small></div><div><strong>${related.transactions.length || related.commissions.length}</strong><small>${i.id === 'INC-003' ? 'comissões pendentes' : 'transações afetadas'}</small></div></div><div class="card-amount ${priority(i)}">${impactLabel(i)}</div><div class="card-dimension">${i.dimension}</div>${status(i)}<p class="card-score-note">${assessment.evidence.count}/3 fontes atuais · ${assessment.urgency.known ? `${assessment.urgency.elapsedMinutes} min de ocorrência` : 'urgência a validar'}</p><button class="button" data-incident="${i.id}">Ver evidências e validar</button></article>`; }).join('')}</div>`; }
function history() { return `<section class="panel history"><h2>Histórico de decisões</h2><p class="muted" style="font-size:12px;margin-bottom:14px">Registro local neste navegador · horários de Brasília</p>${state.history.length ? `<ul>${state.history.map(h => `<li><time datetime="${escape(h.at)}">${time(h.at)}</time>${escape(h.text)}</li>`).join('')}</ul>` : '<p class="muted" style="font-size:12px">Nenhuma decisão registrada. Abra um incidente para validar a prioridade ou encaminhar a investigação.</p>'}</section>`; }
function analysis() { return heading('Análise inteligente', 'Conecte relatos, evidências técnicas e impacto no negócio.') + `<section class="panel analysis-hero"><div><span class="eyebrow">DOS SINAIS À INVESTIGAÇÃO</span><h2>Encontre o que importa.<br>Entenda por que importa.</h2><p>A simulação correlaciona chamados com logs e registros de transações para sugerir uma ordem de investigação.</p><button class="button primary" id="simulate" aria-busy="${busy}" ${busy ? 'disabled' : ''}>${icon('sparkles')}${busy ? 'Analisando sinais…' : 'Simular análise com IA'}</button>${busy ? '<div class="progress" role="status"><span class="spinner"></span>Correlacionando os cenários predefinidos…</div>' : state.analyzed ? '<div class="progress" role="status">✓ Análise concluída · 3 grupos identificados</div>' : ''}</div><div class="signal-map"><div>${icon('inbox')}Chamados de atendimento<span>${data.tickets.length} relatos</span></div><div>${icon('activity')}Logs e evidências<span>3 cenários</span></div><div>${icon('cart')}Registros de transações<span>50 tentativas</span></div><div>${icon('wallet')}Registros de comissão<span>30 pendências</span></div></div></section><div class="notice">Esta é uma análise determinística com dados fictícios e respostas simuladas. Nenhum modelo de IA é executado. As hipóteses sugerem caminhos de investigação e não confirmam causas.</div>${state.analyzed && !busy ? `<div class="section-title"><div><h2>Prioridade orientada ao negócio</h2><p>Mesmas entradas, mesmos resultados. Revise cada sugestão.</p></div><span class="badge medium">Supervisão humana</span></div>${incidentCards()}` : ''}${rules()}`; }
function incidents() { return heading('Incidentes', 'Revise as evidências, valide a prioridade e conduza a investigação.', '<button class="button" id="ethics-inline">'+icon('shield')+'Ética e transparência</button>') + '<div class="notice">A ordem considera a prioridade sugerida, o impacto e o tempo de ocorrência. As prioridades ajustadas pelo avaliador aparecem nos selos e ficam registradas no histórico. Vendas em risco não representam prejuízo confirmado.</div>' + incidentCards() + rules() + history(); }
function render() {
  const page = currentPage();
  document.querySelector('#breadcrumb').textContent = titles[page];
  document.querySelectorAll('[data-page]').forEach(a => { a.classList.toggle('active', a.dataset.page === page); if (a.dataset.page === page) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  main.innerHTML = (!storageAvailable ? '<p class="storage-note">Armazenamento local indisponível: decisões mantidas apenas nesta sessão.</p>' : '') + ({ overview, tickets, analysis, incidents }[page])();
}
function showDialog(html) { document.querySelector('#dialog-content').innerHTML = html; if (!dialog.open) dialog.showModal(); }
function showIncident(id) {
  const i = data.incidents.find(i => i.id === id); if (!i) return;
  const related = incidentImpact(data, id); const decision = state.decisions[id];
  showDialog(`<h2 id="dialog-title">${i.title}</h2><div class="detail-meta"><span>${id}</span>${badge(i)}<span>Critérios v${scorePolicy.version}</span>${status(i)}</div>${scoreExplanation(i)}<div class="detail-section"><h3>${icon('check')}Fatos observáveis · dados simulados</h3><ul>${i.facts.map(f => `<li>${f}</li>`).join('')}</ul><pre>${i.logs.join('\n')}</pre></div><div class="detail-section hypothesis"><h3>${icon('alert')}Hipótese sugerida · não confirmada</h3><p>${i.hypothesis}</p></div><div class="detail-section"><h3>${icon('wallet')}Impacto estimado</h3><p><strong class="${priority(i)}">${impactLabel(i)}</strong> · ${i.dimension.toLowerCase()}.</p><p>${id === 'INC-002' ? `${related.transactions.length} transações únicas × ${money(related.transactions.length ? assessIncident(i,data).financial.sales / related.transactions.length : 0)} de valor médio. Exposição potencial, sem confirmação de perda financeira.` : id === 'INC-003' ? `${related.commissions.length} comissões × ${money(related.commissions.length ? assessIncident(i,data).financial.commissions / related.commissions.length : 0)} de valor médio. Valores pendentes, separados do volume de vendas em risco.` : 'Nenhuma transação afetada foi identificada nos dados sintéticos.'}</p><p>${i.users} usuários afetados no cenário sintético. Esta contagem é independente do volume de chamados.</p></div><div class="detail-section"><h3>${icon('search')}Recomendação de investigação</h3><p>${i.recommendation}</p></div><div class="detail-section"><h3>${icon('inbox')}Chamados relacionados · ${related.tickets.length}</h3><div class="related-list">${related.tickets.map(t => `<button data-ticket="${t.id}">${t.id} · ${t.userType} · ${t.description}</button>`).join('')}</div></div><div class="detail-section"><h3>${icon('shield')}Validação humana</h3><p>Prioridade sugerida: <strong>${priorityLabels[suggestedPriority(i, data)]}</strong>. ${decision?.accepted ? 'Sugestão aceita pelo avaliador.' : 'A decisão final é do avaliador.'} ${decision?.needsReview ? '<strong class="high">Decisão de política anterior: revise com os novos critérios.</strong>' : ''}</p><div class="detail-controls"><label for="manual-priority">Ajustar prioridade</label><select id="manual-priority">${Object.entries(priorityLabels).map(([key, label]) => `<option value="${key}" ${priority(i) === key ? 'selected' : ''}>${label}</option>`).join('')}</select><button class="button" data-action="change" data-id="${id}">Salvar ajuste</button></div><div class="detail-actions"><button class="button primary" data-action="accept" data-id="${id}">${icon('check')}Aceitar prioridade sugerida</button>${decision?.investigating ? `<span class="action-complete">${icon('check')}Encaminhado para investigação</span>` : `<button class="button" data-action="investigate" data-id="${id}">${icon('search')}Encaminhar para investigação</button>`}</div>${decision?.investigating ? '<p class="investigation-result" id="investigation-result" role="status" tabindex="-1">Encaminhamento concluído nesta demonstração. O incidente está em investigação e a ação foi registrada no histórico local.</p>' : ''}</div>`);
}
function showTicket(id) {
  const t = data.tickets.find(t => t.id === id); if (!t) return;
  showDialog(`<h2 id="dialog-title">Chamado ${t.id}</h2><div class="detail-meta"><span>${t.userType}</span><span>${t.category}</span><span>${time(t.openedAt)} · ${demoDateLabel(t.openedAt)}</span><span class="status">${t.status}</span></div><div class="detail-section"><h3>Relato recebido</h3><p>“${t.description}”</p></div><div class="detail-section"><h3>Associação predefinida</h3><p>Relacionado ao cenário ${t.incidentId}. A correlação é simulada e deve ser validada durante a investigação.</p><button class="button" style="margin-top:18px" data-incident="${t.incidentId}">Consultar incidente relacionado</button></div>`);
}
function ethics() { showDialog(`<h2 id="dialog-title">Ética e transparência</h2><p class="muted">Protótipo conceitual — dados sintéticos e análise de IA simulada.</p>${[['Supervisão humana','A prioridade é uma sugestão. Um avaliador pode aceitar, ajustar ou encaminhar cada incidente. Nenhuma ação altera transações, pagamentos ou comissões reais.'],['Proteção de dados e LGPD','Os relatos e registros foram criados para a demonstração e não contêm dados pessoais reais. Uma implantação real precisaria de minimização de dados, controle de acesso, base legal adequada e políticas de retenção.'],['Rastreabilidade das decisões','Aceites, ajustes e encaminhamentos são armazenados localmente neste navegador, com data e hora. O registro pode ser apagado ao reiniciar a demonstração e não constitui uma trilha de auditoria corporativa.'],['Falsos positivos e limitações','Relatos semelhantes podem ter origens diferentes. Correlações e hipóteses não comprovam causalidade. Esta demonstração usa associações e níveis predefinidos, sem modelo de IA, integrações ou detecção em tempo real.']].map(([title, text]) => `<section class="detail-section"><h3>${title}</h3><p>${text}</p></section>`).join('')}`); }
function resetDialog() { showDialog('<h2 id="dialog-title">Reiniciar a demonstração?</h2><p class="muted">O histórico local, os ajustes de prioridade e o resultado da análise serão apagados. Os dados sintéticos voltam ao estado inicial.</p><div class="detail-actions"><button class="button" id="cancel-reset">Cancelar</button><button class="button primary" id="confirm-reset">Reiniciar simulação</button></div>'); }

document.addEventListener('click', event => {
  const skip = event.target.closest('a.skip');
  if (skip?.getAttribute?.('href') === '#main') {
    event.preventDefault(); main.focus(); main.scrollIntoView({ block: 'start' }); return;
  }
  const el = event.target.closest('button'); if (!el) return;
  if (el.dataset.incident) showIncident(el.dataset.incident);
  else if (el.dataset.ticket) showTicket(el.dataset.ticket);
  else if (el.dataset.action) {
    const id = el.dataset.id, incident = data.incidents.find(i => i.id === id);
    const previous = state.decisions[id] || { priority: suggestedPriority(incident, data), investigating: false, accepted: false };
    if (el.dataset.action === 'investigate' && previous.investigating) return;
    const next = { ...previous, policyVersion: scorePolicy.version, needsReview: false };
    if (el.dataset.action === 'accept') { next.priority = suggestedPriority(incident, data); next.accepted = true; }
    if (el.dataset.action === 'change') { next.priority = document.querySelector('#manual-priority').value; next.accepted = false; }
    if (el.dataset.action === 'investigate') next.investigating = true;
    state.decisions[id] = next;
    log(`${id} · ${el.dataset.action === 'accept' ? 'Prioridade sugerida aceita' : el.dataset.action === 'change' ? `Prioridade ajustada de ${priorityLabels[previous.priority]} para ${priorityLabels[next.priority]}` : 'Encaminhado para investigação'}${el.dataset.action === 'accept' ? `: ${priorityLabels[next.priority]}` : ''}. Política v${scorePolicy.version}; impacto ${scoreIncident(incident, data)}/100.`);
    render(); showIncident(id);
    if (el.dataset.action === 'investigate') document.querySelector('#investigation-result')?.focus();
    toast(el.dataset.action === 'investigate' ? 'Encaminhamento concluído e registrado no histórico local.' : 'Decisão registrada nesta demonstração.');
  } else if (['ethics-button', 'ethics-inline'].includes(el.id)) ethics();
  else if (el.id === 'close-dialog' || el.id === 'cancel-reset') dialog.close();
  else if (el.id === 'reset') resetDialog();
  else if (el.id === 'confirm-reset') { clearTimeout(timer); busy = false; state = freshState(); filters = { search: '', user: '', category: '', status: '' }; save(); dialog.close(); render(); toast('Simulação reiniciada.'); }
  else if (el.id === 'clear-filters') { filters = { search: '', user: '', category: '', status: '' }; render(); document.querySelector('#search').focus(); }
  else if (el.id === 'simulate' && !busy) {
    busy = true; render();
    timer = setTimeout(() => { busy = false; state.analyzed = true; save(); render(); toast('Análise concluída: 52 chamados correlacionados em 3 incidentes.'); }, 1400);
  }
});
document.addEventListener('input', event => { if (event.target.id === 'search') { filters.search = event.target.value; document.querySelector('#ticket-results').innerHTML = ticketRows(); } });
document.addEventListener('change', event => { if (['user', 'category', 'status'].includes(event.target.id)) { filters[event.target.id] = event.target.value; document.querySelector('#ticket-results').innerHTML = ticketRows(); } });
window.addEventListener('hashchange', () => { if (data) { dialog.close(); render(); main.focus(); window.scrollTo(0, 0); } });
hydrateIcons();
try {
  const response = await fetch('./data/incidents.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('Dados indisponíveis');
  data = withCurrentDemoDate(await response.json()); state = read();
  document.querySelector('[data-page="tickets"] .nav-count').textContent = data.tickets.length;
  document.querySelector('[data-page="incidents"] .nav-count').textContent = data.incidents.length;
  render();
} catch {
  main.innerHTML = '<section class="panel empty"><h1>Não foi possível carregar os dados</h1><p>Execute o projeto por um servidor HTTP local, conforme o README, e recarregue a página.</p><button class="button" id="retry">Tentar novamente</button></section>';
  document.querySelector('#retry').onclick = () => location.reload();
}
