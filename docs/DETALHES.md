# YouTrace AI - Documentação técnica

**Transformando sinais em decisões.** Protótipo para o Desafio de Inovação do Programa de Estágio YouShop 2027.

## Problema e proposta

Um grande volume de chamados pode desviar a atenção de um incidente com maior impacto no negócio. O YouTrace AI reúne atendimento, evidências técnicas e registros operacionais para sugerir uma ordem de investigação com supervisão humana.

Na demonstração, 35 chamados sobre apresentação do painel ficam atrás de 5 chamados sobre checkout: estes estão associados a 50 transações interrompidas, com R$ 12.500 de volume bruto potencialmente em risco. Outros 12 chamados se relacionam a 30 comissões pendentes de R$ 60, totalizando R$ 1.800. **Vendas em risco e comissões pendentes não são somadas. Exposição não representa prejuízo confirmado.**

## Executar localmente

Requer Python 3 para servir os arquivos; nenhuma instalação de pacotes é necessária.

```powershell
cd youtrace-ai
python -m http.server 8765 --bind 127.0.0.1
```

Acesse [http://localhost:8765](http://localhost:8765). Encerre com `Ctrl+C`. Se a porta estiver ocupada, escolha outra. Abrir `index.html` diretamente pelo protocolo `file://` pode bloquear o carregamento do JSON e dos módulos.

## Tecnologias e arquivos

HTML5, CSS3 e JavaScript Vanilla com módulos ES. Dados em JSON; gráficos feitos com SVG e CSS, sem Chart.js. Ícones Lucide incorporados como caminhos SVG, sob licença ISC (https://lucide.dev/license). Tipografia DM Sans e Manrope carregada pelo Google Fonts, com fontes de sistema como alternativa. A operação do protótipo não depende de APIs externas.

```text
index.html                 Estrutura, navegação e modal acessível
css/styles.css             Tema escuro e adaptação para desktop/mobile
js/main.js                 Views, filtros, análise e decisões locais
js/model.js                Métricas, associações e regras de priorização
js/icons.js                Subconjunto local de ícones Lucide
data/incidents.json        3 incidentes, 52 chamados, 50 transações e 30 comissões
assets/favicon.svg         Identidade do protótipo
tests/verify.mjs           Verificações reproduzíveis de dados e integração
tests/score.mjs            Testes de limites e regras de prioridade
scripts/build.mjs          Prepara somente os arquivos públicos em dist/
vercel.json                Configuração de build e publicação na Vercel
```

As pastas `dist/`, `tmp/`, `output/` e `.vercel/` ficam fora do Git. O material de apresentação e o guia de estudo em `output/` permanecem separados do código do aplicativo. Não é necessário executar `npm install`.

## Roteiro de demonstração · aproximadamente 2 minutos

1. **Visão geral (25 s):** apresente os indicadores e a comparação entre quantidade de chamados e impacto.
2. **Central de chamados (20 s):** filtre por Pagamentos e abra um relato para consultar o incidente relacionado.
3. **Análise inteligente (30 s):** clique em “Simular análise com IA”. Após 1,4 segundo, aparecem os três grupos na ordem sugerida.
4. **Incidentes (45 s):** abra o checkout, veja fatos, logs e hipótese, aceite ou ajuste a prioridade e encaminhe para investigação. Consulte o histórico. O botão circular no cabeçalho permite reiniciar a demonstração, após confirmação.

## Como a simulação funciona

Cada chamado possui um `incidentId` predefinido, assim como cada transação e comissão. A análise usa essas associações, sem inferência de linguagem natural e sem executar um modelo de IA. O intervalo de processamento serve apenas para demonstrar o estado de carregamento. Repetir a análise produz os mesmos grupos e scores e preserva as decisões humanas.

Os indicadores são calculados do JSON. Transações afetadas usam IDs únicos. O conjunto inclui apenas transações interrompidas com identificadores distintos. Usuários afetados são contagens sintéticas explícitas por cenário; não devem ser confundidos com o número de relatos nem interpretados como pessoas únicas entre incidentes. Os gráficos de chamados usam intervalos de 30 minutos do recorte fictício das 08h às 11h, aplicado ao dia atual de São Paulo ao carregar a demonstração. A distribuição de incidentes representa a prioridade sugerida; ajustes humanos alteram os selos, sem reordenar a investigação sugerida.

## Priorização demonstrativa v2.0

A sugestão tem três partes separadas: **índice de impacto**, **urgência** e **cobertura das evidências**. O índice é uma política explicável, não uma probabilidade ou score de IA. Estados e população são observações sintéticas em `signals`; a exposição é calculada dos registros únicos. Pesos, faixas e tempos estão centralizados em `scorePolicy` e precisam ser calibrados com a operação.

### Índice de impacto de 0 a 100

| Dimensão | Regra | Máximo |
| --- | --- | ---: |
| Técnica | apresentação: 8; degradado: 22; indisponível: 35 | 35 |
| Fluxo | consulta afetada: 5; atrasado: 18; interrompido: 25 | 25 |
| Financeiro | faixas próprias por dimensão, abaixo | 25 |
| Alcance | usuários afetados / usuários ativos do mesmo fluxo | 15 |

Faixas de vendas em risco: ≥ R$ 10.000 = 25 pontos; ≥ R$ 2.500 = 18; valor positivo = 10; zero identificado = 0. Faixas de comissões pendentes: ≥ R$ 1.500 = 18; ≥ R$ 500 = 12; valor positivo = 6; zero identificado = 0. Se as duas dimensões existirem, usa-se a **maior contribuição de pontos**, mantendo os valores monetários separados. Não se somam vendas e comissões.

Alcance: ≥ 50% = 15 pontos; ≥ 20% = 12; ≥ 5% = 8; acima de zero = 4; zero = 0. Há uma base sintética de 100 usuários ativos por fluxo. As populações não são somadas entre incidentes e não representam pessoas únicas da plataforma.

| Incidente | Técnica | Fluxo | Financeiro | Alcance | Índice |
| --- | ---: | ---: | ---: | ---: | ---: |
| Painel | 8 | 5 | 0 | 12 | **25** |
| Checkout | 35 | 25 | 25 | 15 | **100** |
| Comissões | 22 | 18 | 18 | 8 | **66** |

Faixa inicial: crítica ≥ 80, alta ≥ 50, média abaixo de 50. Chamados não entram no índice. Alterar valores ou registros válidos ou a população altera automaticamente a contribuição correspondente.

### Urgência, proteção e dados incompletos

Um fluxo essencial observado como indisponível e interrompido exige prioridade crítica, independentemente de valor ou volume de chamados. Isso impede que uma falha relevante seja diluída na média. A identificação do estado técnico ainda depende de uma observação correta; não há detecção automática de indisponibilidade.

O tempo é calculado entre `signals.startedAt` e o recorte `snapshot`, sem avançar o relógio dos incidentes. Ao carregar, `js/demo-date.js` aplica a data atual de São Paulo a todos os timestamps sintéticos, preservando os horários, intervalos e resultados. O JSON mantém a data-base para os testes reproduzíveis. Referências demonstrativas: fluxo interrompido 30 min, atrasado 60 min, consulta 240 min. Atrasos ou interrupções atingindo a referência recebem prioridade mínima alta. Falha de consulta não vira crítica apenas por envelhecer. Não são SLAs da YouShop.

Estados técnicos, efeito operacional, financeiro ou população ausentes/inconsistentes geram um **intervalo parcial**: mínimo observado até o máximo das dimensões desconhecidas. A prioridade é provisória, no mínimo alta, para validar as lacunas. Desconhecido não significa zero. Datas inválidas ou futuras deixam a urgência a validar. O índice é limitado a 100.

IDs repetidos idênticos não aumentam valores nem contagens financeiras. São considerados apenas transações `interrompida` e comissões `pendente`. Valores negativos, não numéricos, não finitos e IDs conflitantes sinalizam base incompleta. A primeira ocorrência válida é mantida para inspeção; não representa reconciliação financeira definitiva.

### Cobertura das evidências e ordenação

Verifica-se a disponibilidade de três fontes com até 120 min de idade no recorte: relatos, logs e consulta financeira. Os horários de observação e a completude financeira são explícitos no JSON. A interface mostra quais fontes faltam ou estão desatualizadas. Cobertura completa não comprova a causa e não é confiança estatística. Evidências escassas não reduzem a gravidade de uma interrupção observada.

Ordenação: prioridade sugerida, maior limite de impacto (superior quando parcial), maior tempo de ocorrência e ID em caso de empate. Ajustes humanos aparecem no selo e no histórico e não mudam a ordem sugerida. A decisão registra a versão da política. Decisões anteriores continuam visíveis e recebem indicação de revisão, sem aceite automático dos novos critérios.

Todos os limiares são escolhas desta demonstração, não padrões de mercado ou recomendações financeiras. Em um piloto, devem ser avaliados com incidentes históricos, falsos positivos, incidentes críticos ignorados e tempo de triagem. O modelo não deve ser calibrado apenas para preservar a ordem destes três exemplos.

## Validação humana, privacidade e persistência

É possível consultar evidências e chamados, aceitar a sugestão, salvar um ajuste manual e encaminhar um incidente. Essas ações registram horário, incidente e decisão no `localStorage` do navegador (`youtrace-demo-v1`), com até 100 entradas. Um ajuste registra a prioridade anterior e a nova. O estado persiste entre recargas. O aceite aplica novamente a prioridade sugerida, inclusive após ajuste manual.

Se o navegador bloquear o armazenamento, as ações permanecem apenas em memória e a interface informa a limitação. Reiniciar apaga o histórico e ajustes da demonstração. Não há login, dados pessoais reais, alterações financeiras nem comunicação com sistemas da YouShop. A seção “Ética e transparência”, acessível no menu desktop e na área Incidentes em todas as telas, explica supervisão, LGPD, rastreabilidade e falsos positivos.

## Verificação

Com Node.js 22 ou superior:

```powershell
node tests/demo-date.mjs
node tests/score.mjs
node tests/verify.mjs
node --check js/main.js
node --check js/model.js
node --check js/icons.js
```

O teste verifica totais e separação financeira, IDs únicos, associações, scores, navegação, pesquisa, filtros combinados, estado vazio, processamento e conclusão, detalhes, validações humanas, persistência e reinício. Os handlers reais são executados em um DOM mínimo, sem dependências. Isso não substitui testes em navegador para foco, renderização, console e responsividade.

O CSS inclui adaptações em 1200, 980 e 640 px, tabelas com rolagem local, modais nativos, foco visível, link para pular ao conteúdo e suporte à preferência de movimento reduzido. Na revisão da política v2.0, foram inspecionados no navegador o detalhe do checkout em desktop e viewport mobile de 390 px, a navegação entre visão geral e incidentes e o fechamento do modal com Escape. A visão geral e o modal não apresentaram transbordamento horizontal do documento na largura testada. O console não registrou erros nem avisos durante esse percurso. Isso não constitui uma auditoria completa de acessibilidade ou testes em todos os dispositivos. As demais interações têm cobertura pelo teste de integração com DOM mínimo.

## Publicar na Vercel

A aplicação continua totalmente estática, sem backend ou dependências a instalar. A preparação de publicação só copia os arquivos públicos para `dist/`, deixando guia de estudo, slides, testes e arquivos temporários fora do conteúdo servido.

1. Envie o projeto a um repositório Git e importe-o na Vercel.
2. Selecione **Other** como Framework Preset. O Root Directory é a pasta que contém `index.html` e `vercel.json`.
3. O `vercel.json` já define Build Command `node scripts/build.mjs` e Output Directory `dist`. Não configure comando de desenvolvimento, variáveis de ambiente ou backend.
4. Publique e use o domínio de produção retornado pela Vercel. A navegação usa hashes e não precisa de rewrite.
5. Abra o domínio em uma janela anônima e em outro dispositivo. Confira que o recrutador não precisa fazer login na Vercel para acessar. Verifique a configuração de Deployment Protection do ambiente antes de enviar o endereço.
6. Teste as quatro áreas, a busca, a análise simulada e os detalhes do checkout. Abra também `/#analysis` diretamente e recarregue.
7. Inclua o endereço de produção no material de envio. O link `127.0.0.1` é somente para uso local.

Para preparar e conferir o pacote localmente, com Node.js 22 ou superior:

```powershell
node scripts/build.mjs
python -m http.server 8766 --directory dist --bind 127.0.0.1
```

Abra `http://127.0.0.1:8766`. Para a banca, exporte a apresentação em PDF ou configure e teste o acesso do documento online. O guia de estudo é um material separado, não parte dos 12 slides. Nenhum deploy foi executado automaticamente.

Documentação consultada: [Builds](https://vercel.com/docs/builds/configure-a-build), [configuração](https://vercel.com/docs/project-configuration) e [proteção de deploys](https://vercel.com/docs/deployment-protection).

## Limitações e evolução real

Não há backend, autenticação, autorização, deduplicação de relatos, ingestão de logs ou IA real. O armazenamento local pode ser editado/apagado pelo navegador e não serve como auditoria corporativa. A simulação não confirma causas, perda financeira, cobrança ou liquidação. Os dados são um retrato fixo, sem atualização em tempo real.

Uma implementação real poderia ingerir chamados, logs e eventos de transações por conectores autenticados; normalizar e deduplicar eventos por ID; usar correlações temporais e rastreamento distribuído; e apresentar sugestões de IA fundamentadas em evidências consultáveis. Exigiria minimização e proteção de dados conforme LGPD, gestão de acesso, retenção, auditoria persistente, avaliação de falsos positivos, níveis de confiança e aprovação humana. Métricas financeiras precisariam distinguir tentativa, venda aprovada, comissão e perda efetiva, preservando suas unidades e evitando contagem duplicada.
