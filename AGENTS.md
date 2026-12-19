# ERP App

Frontend do ERP em Angular. O workspace npm e o projeto Angular `app` ficam na raiz do repositório. O código está em `src/`, e o backend `erp-api` é executado separadamente.

## Tecnologias e versões

Use Node.js **24.15.0**, indicado em `.nvmrc`, e npm **11.12.1**, declarado em `package.json`. As versões exatas abaixo vêm de `package-lock.json`. Use `npm ci` para instalar as dependências conforme o lockfile.

| Dependências diretas | Versão no lockfile | Uso |
| --- | --- | --- |
| `@angular/common`, `@angular/compiler`, `@angular/core`, `@angular/forms`, `@angular/platform-browser`, `@angular/router` | 22.3.3 | Framework, HTTP, inicialização no navegador, formulários e roteamento |
| `@angular/cli`, `@angular/build` | 22.3.1 | CLI e execução dos alvos de build, desenvolvimento e testes |
| `@angular/compiler-cli` | 22.3.3 | Compilação Angular |
| `typescript` | 6.0.3 | TypeScript com alvo ES2022 e módulos em modo `preserve` |
| `rxjs` | 7.8.2 | Observables nas requisições HTTP e no fluxo de autenticação |
| `tslib` | 2.9.1 | Helpers do TypeScript |
| `tailwindcss`, `@tailwindcss/postcss` | 4.3.5 | Estilos utilitários e integração com PostCSS |
| `postcss` | 8.5.34 | Processamento de CSS |
| `vitest` | 5.1.2 | Testes unitários |
| `jsdom` | 30.1.3 | Ambiente DOM para testes |
| `prettier` | 3.10.2 | Formatação de código |

## Comandos

Execute os comandos na raiz do repositório.

| Tarefa | Comando |
| --- | --- |
| Instalar dependências | `npm ci` |
| Servir em desenvolvimento em `http://localhost:4200` | `npm start` |
| Gerar o build de produção em `dist/app/browser/` | `npm run build` |
| Gerar o build de desenvolvimento a cada mudança | `npm run watch` |
| Executar os testes unitários | `npm test` |
| Executar os testes uma vez | `npm test -- --watch=false` |
| Checar a formatação de `src/` | `npm exec --offline -- prettier --check src` |
| Construir e subir o frontend com Docker Compose | `docker compose up -d --build frontend` |

Os alvos em `angular.json` são `build`, `serve` e `test`. O repositório está sem configuração de linter, sem script `npm run lint` e sem alvo `lint` para `ng lint`. O Prettier checa formatação. O alvo `test` usa `@angular/build:unit-test` com Vitest. O arquivo `src/app/app.spec.ts` usa `TestBed` para verificar a criação do componente raiz e a renderização do `router-outlet`.

## Estrutura e componentes

- `src/main.ts` inicializa o componente standalone `App` com `bootstrapApplication`. `src/index.html` define o documento em português do Brasil e monta `app-root`. `src/app/app.config.ts` registra o roteador, o cliente HTTP, os interceptors e os listeners globais de erro do navegador.
- `src/app/app.ts` hospeda o `router-outlet` raiz. `src/app/app.routes.ts` carrega páginas e layout sob demanda com `loadComponent` e redireciona rotas desconhecidas para `/`.
- `src/app/features/auth/login/` contém `LoginPage` e seu template. A rota `/login` usa `guestGuard`. O formulário reativo tipado valida e-mail e senha, impede envios simultâneos, mostra mensagens de erro e navega para o destino interno indicado por `returnUrl` ou para `/`.
- `src/app/layout/workspace.layout.ts` contém `WorkspaceLayout`, que exibe o nome da pessoa autenticada, a ação **Sair** e o outlet das rotas filhas protegidas por `authGuard`.
- `src/app/features/home/` contém `HomePage`, que exibe o perfil de acesso na rota `/`. `src/app/features/access-denied/` contém `AccessDeniedPage`, que exibe a mensagem de acesso negado e um link para o início em `/acesso-negado`.
- `src/app/core/api/` concentra a configuração comum de HTTP. `src/app/core/auth/` concentra os modelos e a validação de sessão, o serviço, os guards e os interceptors de autenticação.
- `src/styles.css` carrega o Tailwind via `@import 'tailwindcss'`. `.postcssrc.json` registra o plugin `@tailwindcss/postcss`. `public/` fornece os arquivos estáticos, incluindo o favicon.
- `angular.json` configura o workspace. `tsconfig.app.json` separa a compilação da aplicação dos testes, e `tsconfig.spec.json` inclui os globais do Vitest. `.vscode/` contém as tarefas npm, as configurações de depuração e a recomendação da extensão Angular Language Service.
- `README.md` descreve a execução local e com Docker. `.gitignore` exclui dependências, builds, caches e arquivos locais de ambiente. `.dockerignore` exclui artefatos locais do contexto de build.

## API e sessão

- Use `API_BASE_PATH` de `src/app/core/api/api.config.ts` para acessar a API na mesma origem, sob `/api`. Tanto o proxy do Angular quanto o do Nginx removem esse prefixo ao encaminhar a requisição.
- `AuthService` envia `POST /api/auth/login` com `email` e `password`, e usa `SKIP_AUTH` para omitir a autenticação dessa chamada. A resposta fornece `access_token`, `token_type`, `expires_in` em segundos, `employeeId`, `role` e `name`.
- O serviço valida e guarda a sessão em um signal, com persistência por aba em `sessionStorage` sob a chave `erp.auth.session`. A sessão continua em memória quando o armazenamento está indisponível. Logout, expiração ou invalidação limpam a sessão. O nome e o perfil vêm do estado autenticado.
- `authTokenInterceptor` inclui `Authorization: Bearer …` nas chamadas protegidas da API e preserva cabeçalhos explícitos. `authErrorInterceptor` invalida a sessão se uma chamada que usou seu token retornar `401`.
- Para novas páginas autenticadas, use rotas filhas de `WorkspaceLayout` em `app.routes.ts`. Quando houver restrição por perfil, declare `data.roles` com os perfis aceitos pela API. O guard trata a navegação no frontend, e o backend aplica a autorização das operações.

## Padrões de desenvolvimento

- As páginas ficam em `features/<área>/`. O projeto usa componentes standalone com dependências de template no array `imports`, injeção com `inject()` e guards e interceptors funcionais.
- O estado de interface usa `signal` e os valores derivados usam `computed`. O fluxo HTTP usa RxJS. No login, `takeUntilDestroyed` vincula a assinatura à vida do componente, e `finalize` encerra o estado de envio.
- Os templates usam classes utilitárias do Tailwind e controle de fluxo Angular como `@if` e `@let`. A interface usa textos em português do Brasil. O formulário de login associa rótulos aos campos e vincula as mensagens de erro por atributos ARIA.
- `.editorconfig` define UTF-8, recuo de dois espaços e quebra de linha final. `.prettierrc` configura largura de 100 colunas, aspas simples e parser Angular para HTML.

## Ambiente local e Docker

- Em desenvolvimento, `proxy.conf.mjs` encaminha `/api/**` para `http://127.0.0.1:8080` por padrão. Defina `ERP_API_TARGET` antes de rodar `npm start` se a API estiver em outro endereço.
- O `Dockerfile` usa `node:24.15.0-bookworm-slim` para o build e `nginx:stable-alpine` para servir os arquivos estáticos. `docker/nginx.conf.template` resolve as rotas da SPA via `index.html` e encaminha as chamadas de API.
- `compose.yaml` sobe o serviço `frontend` com a imagem local `erp-app-frontend:local`. A porta padrão é `http://127.0.0.1:8081`. Defina `FRONTEND_PORT` para trocar a porta e `ERP_API_UPSTREAM` para apontar para outra API no formato `host:porta`. O upstream padrão é `host.docker.internal:8080`.
- Inicie o backend separadamente e use uma conta de funcionário cadastrada para testar o login.

## Visual Identity and UI/UX Guidelines

### Design Philosophy

O projeto é um ERP destinado à gestão empresarial e operacional. Sua interface deve transmitir profissionalismo, organização, confiabilidade e eficiência.

Atue como um engenheiro frontend com conhecimento em design de sistemas empresariais, priorizando produtividade, usabilidade, consistência visual e manutenibilidade.

A interface deve possuir identidade própria, evitando a aparência genérica de interfaces produzidas por inteligência artificial.

### Design System

- Analise os componentes, estilos, layouts e padrões visuais existentes antes de criar novas interfaces.
- Preserve a identidade visual estabelecida pelo projeto.
- Reutilize componentes compartilhados sempre que apropriado.
- Centralize cores, tipografia, espaçamentos, bordas e sombras em tokens de design ou mecanismos equivalentes.
- Quando um padrão visual ainda não existir, estabeleça uma solução consistente e reutilizável.
- Não crie um novo padrão visual para cada página.
- Não introduza bibliotecas de componentes sem autorização.
- Não confunda inovação visual com complexidade ou excesso de decoração.

### Color Palette

- Priorize uma paleta sóbria, neutra e profissional.
- Utilize a cor primária do projeto de maneira intencional.
- Prefira cores sólidas a gradientes.
- Reserve cores semânticas para sucesso, erro, alerta e informação.
- Não atribua cores arbitrárias a módulos, cards, ícones ou seções.
- Evite cores neon, combinações excessivamente saturadas e fundos decorativos.
- Garanta contraste adequado entre textos, superfícies e elementos interativos.
- Preserve a consistência da paleta entre todas as funcionalidades.

### Typography

- Preserve a família tipográfica definida pelo projeto.
- Estabeleça uma hierarquia clara entre títulos, subtítulos, textos, labels e informações secundárias.
- Utilize tamanhos de fonte proporcionais à finalidade de cada elemento.
- Evite títulos exageradamente grandes, excesso de negrito e textos decorativos.
- Evite subtítulos redundantes que apenas repetem o título da página.
- Priorize legibilidade durante períodos prolongados de utilização.
- Utilize alinhamento e formatação adequados para valores monetários, quantidades, datas e informações numéricas.

### Layout and Information Density

- Priorize layouts funcionais, organizados e adequados a sistemas empresariais.
- Utilize densidade de informação moderada, sem comprometer a legibilidade.
- Evite espaços vazios excessivos e elementos desnecessariamente grandes.
- Priorize tabelas, listas, formulários e seções estruturadas quando apropriado.
- Utilize cards somente quando representarem agrupamentos relevantes de informações.
- Evite cards aninhados, grids repetitivos e containers sem finalidade funcional.
- Mantenha alinhamentos, espaçamentos e dimensões consistentes entre páginas.
- Preserve a estrutura de navegação existente.
- Adapte o layout a diferentes resoluções sem prejudicar a produtividade.

### Components

- Reutilize componentes existentes antes de implementar novos.
- Padronize botões, inputs, selects, modais, tabelas, dropdowns, tooltips e mensagens de feedback.
- Utilize bordas discretas e raios de arredondamento moderados.
- Evite botões em formato de cápsula como padrão universal.
- Diferencie claramente ações primárias, secundárias e destrutivas.
- Utilize ícones da biblioteca já adotada pelo projeto.
- Não utilize emojis como substitutos de ícones.
- Evite containers coloridos envolvendo ícones sem necessidade.
- Utilize badges apenas quando comunicarem estados, classificações ou informações relevantes.
- Não transforme textos comuns em badges ou elementos decorativos.
- Crie componentes compartilhados quando houver reutilização concreta, evitando abstrações prematuras.

### Enterprise and ERP Patterns

- Priorize a execução eficiente de tarefas recorrentes.
- Organize listagens com títulos, ações principais, pesquisa, filtros e tabelas quando necessários.
- Mantenha ações relacionadas aos registros próximas dos respectivos registros.
- Alinhe valores numéricos e monetários de maneira consistente.
- Organize formulários por grupos lógicos de informações.
- Utilize labels visíveis e mensagens de validação claras.
- Diferencie informações editáveis de informações somente para leitura.
- Utilize confirmações em operações destrutivas ou de impacto relevante.
- Implemente paginação, ordenação e filtros conforme os contratos disponíveis da API.
- Utilize dashboards apenas para apresentar indicadores relevantes ao negócio.
- Não invente métricas, dados estatísticos ou informações para preencher espaços visuais.

### Anti-AI Design Patterns

Não utilize os seguintes padrões como escolhas visuais automáticas:

- Gradientes decorativos em botões, textos, backgrounds e cards.
- Glassmorphism, fundos translúcidos e efeitos de desfoque sem finalidade funcional.
- Efeitos neon, brilhos e sombras coloridas.
- Bordas excessivamente arredondadas.
- Cards dentro de cards.
- Grids de cards idênticos utilizados indiscriminadamente.
- Ícones decorativos dentro de quadrados coloridos.
- Excesso de badges, chips e elementos em formato de cápsula.
- Ilustrações genéricas e elementos gráficos sem função.
- Títulos gigantes e layouts semelhantes a landing pages.
- Centralização indiscriminada de textos e componentes.
- Espaçamentos exagerados que reduzam a área útil da aplicação.
- Animações contínuas, efeitos de flutuação e transições chamativas.
- Textos promocionais, motivacionais ou excessivamente elaborados.
- Saudações genéricas e mensagens de boas-vindas sem relevância operacional.
- Informações redundantes adicionadas apenas para preencher a interface.
- Cores, fontes e espaçamentos arbitrários definidos individualmente em cada componente.

Essas restrições não devem impedir escolhas justificadas pela identidade visual existente, pela acessibilidade ou por necessidades funcionais reais.

### User Experience and Accessibility

- Priorize eficiência, previsibilidade e facilidade de utilização.
- Garanta navegação por teclado e indicadores de foco visíveis.
- Utilize elementos HTML semanticamente apropriados.
- Não dependa exclusivamente de cores para comunicar estados.
- Implemente estados de carregamento, erro, sucesso e ausência de dados.
- Forneça feedback adequado para ações realizadas pelo usuário.
- Utilize mensagens objetivas, específicas e contextualizadas.
- Evite modais desnecessários e etapas excessivas em operações simples.
- Preserve a responsividade e o comportamento esperado dos componentes.
- Não sacrifique usabilidade em favor de aparência visual.

### Functional Integrity

- Não implemente botões, filtros ou controles meramente decorativos.
- Não simule funcionalidades inexistentes como se estivessem implementadas.
- Não invente endpoints, propriedades ou contratos da API.
- Não utilize dados fictícios em ambientes de produção.
- Caso uma funcionalidade dependa de uma implementação futura do backend, comunique essa dependência explicitamente.
- Preserve funcionalidades existentes durante alterações visuais.

### Implementation Workflow

Antes de criar ou modificar uma interface:

1. Analise a estrutura atual do projeto.
2. Identifique páginas e componentes semelhantes.
3. Compreenda o objetivo operacional da funcionalidade.
4. Identifique os padrões visuais e técnicos reutilizáveis.
5. Defina a solução mais simples, consistente e adequada.

Após a implementação:

1. Revise a consistência visual com as demais páginas.
2. Verifique alinhamento, tipografia, espaçamento e contraste.
3. Verifique a presença de padrões visuais genéricos associados à geração por IA.
4. Valide os estados e comportamentos dos componentes.
5. Verifique a responsividade e a acessibilidade.
6. Execute as verificações técnicas disponíveis.
7. Informe limitações e dependências não resolvidas.

### Final Design Principle

A interface deve parecer parte de um ERP desenvolvido de maneira intencional e consistente, não uma coleção de páginas geradas independentemente.

Cada decisão visual deve possuir uma finalidade funcional. Em caso de dúvida entre uma solução decorativa e uma solução funcional, priorize a funcional.

Não confunda minimalismo com ausência de identidade, nem modernidade com excesso de efeitos visuais.