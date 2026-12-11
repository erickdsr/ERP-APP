# ERP-APP

Front-end do ERP feito com Angular. O código da aplicação fica em `app/`.

## Desenvolvimento local

Use o Node.js indicado no arquivo `.nvmrc` e o npm 11.12.1. Na raiz do repositório, execute:

```sh
cd app
npm ci
npm start
```

Acesse [localhost:4200](http://localhost:4200). O servidor de desenvolvimento recarrega a aplicação a cada alteração no código.

## Docker Compose

Com o Docker Desktop aberto e configurado para containers Linux, execute na raiz:

```sh
docker compose up --build -d
```

Acesse [localhost:8080](http://localhost:8080). O Compose gera a imagem local `erp-app-frontend:local` e serve o build de produção com Nginx. Para usar outra porta, defina `FRONTEND_PORT` em um arquivo `.env` na raiz, por exemplo `FRONTEND_PORT=8081`.

Use `docker compose ps` para ver o estado do serviço e `docker compose down` para encerrá-lo.
