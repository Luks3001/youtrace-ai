# YouTrace AI

**Transformando sinais em decisões.** Protótipo de inteligência operacional para o Desafio de Inovação do Programa de Estágio YouShop 2027.

A proposta conecta chamados, evidências técnicas e registros operacionais para ajudar a equipe a investigar primeiro os incidentes com maior impacto potencial no negócio.

> Dados sintéticos e análise de IA simulada. Nenhum modelo de IA é executado e nenhuma ação altera pagamentos ou transações reais.

## O que o protótipo faz

- Apresenta indicadores e gráficos calculados a partir dos dados.
- Permite pesquisar e filtrar chamados, consultando seus detalhes.
- Simula o agrupamento de relatos com evidências e hipóteses de investigação.
- Permite aceitar ou ajustar prioridades, encaminhar a investigação e consultar o histórico local.

O exemplo central mostra por que cinco chamados de checkout podem ser mais urgentes que 35 relatos sobre um erro visual:

| Incidente | Chamados | Impacto sintético | Prioridade sugerida |
| --- | ---: | --- | --- |
| Checkout | 5 | 50 transações; R$ 12.500 em vendas em risco | Crítica |
| Comissões | 12 | 30 registros; R$ 1.800 pendentes | Alta |
| Painel de creators | 35 | Nenhuma transação afetada identificada | Média |

Vendas em risco e comissões pendentes são dimensões separadas. Os valores não são somados e não representam prejuízo confirmado.

## Tecnologias e execução

HTML5, CSS3, JavaScript Vanilla, JSON e ícones Lucide. Gráficos em SVG/CSS. Sem framework, backend, banco de dados ou pacotes a instalar.

Na pasta que contém `index.html`, execute com Python 3:

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

Abra [localhost:8765](http://localhost:8765). Use um servidor HTTP para carregar o JSON e os módulos JavaScript.

## Como a prioridade funciona

A simulação usa associações predefinidas e reproduzíveis. O índice soma impacto técnico (até 35 pontos), efeito no fluxo (25), exposição financeira (25) e proporção de usuários afetados (15). Chamados não entram na soma.

Faixa inicial: **crítica a partir de 80**, **alta a partir de 50** e **média abaixo de 50**. Urgência e regras de proteção podem elevar a prioridade. Um fluxo essencial indisponível e interrompido exige prioridade crítica. A cobertura das evidências é exibida separadamente.

Pesos, faixas, dados incompletos e limitações estão explicados na [documentação técnica](docs/DETALHES.md#priorização-demonstrativa-v20). São critérios demonstrativos que precisam de validação com a operação.

## Testar e publicar

Com Node.js 22 ou superior:

```powershell
node tests/score.mjs
node tests/verify.mjs
node scripts/build.mjs
```

O build copia somente os arquivos públicos para `dist/`. Na Vercel, importe o repositório com o preset **Other**. O `vercel.json` já define o comando `node scripts/build.mjs` e a saída `dist`. Não há variáveis de ambiente.

Antes de enviar o endereço de produção, teste as quatro áreas em janela anônima e confirme que o acesso não exige login. Veja as [instruções completas de publicação](docs/DETALHES.md#publicar-na-vercel).

## Limitações e documentação

As hipóteses precisam de investigação humana. Os dados não comprovam problemas internos da YouShop nem ganhos operacionais reais. Decisões ficam no `localStorage` deste navegador e podem ser apagadas ao reiniciar a demonstração.

Uma implementação real exigiria integrações autorizadas, IA conectada às evidências, controle de acesso, proteção de dados conforme LGPD e auditoria persistente. Consulte a [documentação completa](docs/DETALHES.md) para conhecer as regras, o roteiro de demonstração, os testes e a evolução proposta.

Ícones sob [licença Lucide](assets/LUCIDE-LICENSE.txt). Tipografia com Google Fonts e alternativa de sistema.
