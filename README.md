# ERP-APP

Front-end do ERP feito com Angular. O projeto Angular fica na raiz do repositório e o código da aplicação fica em `src/`.

Inicie o backend `erp-api` na porta `8080` antes de usar as funções que dependem da API. O front-end usa o caminho `/api` na mesma origem da página. O proxy repassa as requisições ao backend removendo esse prefixo. Por exemplo, `/api/auth/login` chega ao backend como `/auth/login`.

## Desenvolvimento local

Use o Node.js indicado no arquivo `.nvmrc` e o npm 11.12.1. Na raiz do repositório, execute:

```sh
npm ci
npm start
```

Acesse [localhost:4200](http://localhost:4200). O servidor de desenvolvimento recarrega a aplicação a cada alteração no código.

Se o backend estiver em outro endereço, defina `ERP_API_TARGET` antes de executar `npm start`, com um valor como `http://127.0.0.1:8090`.

## Build e testes

`npm run build` gera o build de produção em `dist/app/browser/`. `npm test` executa os testes unitários com Vitest.

Use `npm exec -- ng generate component nome-do-componente` para gerar um componente. O Angular CLI exige a configuração de um executor de testes de ponta a ponta para rodar `ng e2e`. [Referência do Angular CLI](https://angular.dev/tools/cli)

## Docker Compose

Com o Docker Desktop aberto e configurado para containers Linux, execute na raiz:

```sh
docker compose up -d --build frontend
```

Acesse [localhost:8081](http://localhost:8081). O arquivo `compose.override.yaml` ativa o servidor de desenvolvimento do Angular no Docker. Alterações em `src/` e `public/` são refletidas automaticamente no navegador, sem gerar uma nova imagem ou executar `docker compose up` a cada edição. O proxy encaminha `/api` para `host.docker.internal:8080` por padrão.

Para alterar os endereços no Docker, defina `FRONTEND_PORT` para a porta local do front-end e `ERP_API_UPSTREAM` para o host e a porta HTTP do backend, sem `http://`, em um arquivo `.env` na raiz. Se alterar as dependências do npm, reconstrua a imagem e renove o volume de dependências.

Para voltar ao Docker normal com build de produção e Nginx, apague `compose.override.yaml` e execute `docker compose up -d --build frontend`. O arquivo `compose.yaml` mantém a configuração de produção.

Use `docker compose ps` para ver o estado do serviço e `docker compose down` para encerrá-lo.

## Autenticação

Use uma conta de funcionário cadastrada no backend para entrar. A sessão fica armazenada na aba até sair ou até o JWT expirar. Se a API responder `401` a uma requisição enviada com o token da sessão atual, o front-end encerra a sessão e volta ao login.

O serviço de sessão, os interceptors e os guards ficam em `src/app/core/`. Adicione as rotas dos próximos módulos como filhas da área autenticada em `src/app/app.routes.ts`. Quando a rota exigir algum perfil, configure `data: { roles: ['ROLE_ADMIN'] }` com os perfis aceitos pelo backend. A permissão de cada operação continua sendo verificada pela API.
