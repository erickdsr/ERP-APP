# Contexto da ERP API para o frontend

O backend é uma API REST para operar um ERP comercial. Ele centraliza autenticação de funcionários, cadastros, catálogo de produtos, compras, vendas, pagamentos e estoque. A compra recebida gera entrada no estoque e a venda finalizada gera saída. O backend valida os vínculos, calcula os totais e decide quando uma exclusão deve preservar o histórico.

Referência da branch `dev`, commit `4afb900`. O catálogo cobre os 52 endpoints de aplicação definidos nos controllers, além dos endpoints de suporte abaixo.

[Ambiente](#ambiente-e-convenções) · [Login e acesso](#login-sessão-e-permissões) · [Erros](#respostas-de-erro) · [Cadastros](#cadastros-e-catálogo) · [Exclusão](#exclusão-de-cadastros) · [Estoque](#estoque) · [Compras](#compras) · [Vendas](#vendas-e-pagamentos) · [Dependências entre telas](#dependências-entre-telas)

## Ambiente e convenções

- URL local `http://localhost:8080`. Os caminhos começam em `/auth`, `/products` etc., sem prefixo `/api` ou `/v1`. Configure a URL-base por ambiente no frontend.
- O backend usa Java 21, Spring Boot, Spring Security, JPA e PostgreSQL 17. `docker compose up --build` sobe a aplicação e o banco. Para execução direta, use `./mvnw.cmd spring-boot:run` com JDK 21, `SPRING_DATASOURCE_PASSWORD` e `JWT_SECRET`, e um PostgreSQL acessível pela URL JDBC. O Compose publica a porta da API. O banco fica na rede do Compose. [README](https://github.com/erickdsr/oficina-system/blob/4afb900/README.md) · [Compose](https://github.com/erickdsr/oficina-system/blob/4afb900/docker-compose.yml) · [Configuração da aplicação](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/resources/application.properties)
- CORS aceita por padrão `http://localhost:3000`, `http://localhost:5173`, `http://127.0.0.1:3000` e `http://127.0.0.1:5173`. Para outra origem, configure `APP_CORS_ALLOWED_ORIGINS` com origens exatas separadas por vírgula. O CORS permite `GET`, `POST`, `PUT`, `PATCH`, `DELETE` e `OPTIONS`. [Configuração de segurança](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/config/SecurityConfig.java)
- Envie JSON com `Content-Type: application/json` quando houver corpo. Os IDs são números. Datas são instantes em UTC (`Instant`, por exemplo `2026-12-11T14:30:00Z`). Valores monetários são números decimais no JSON e o PostgreSQL os armazena com duas casas decimais. Use valores em centavos ou aritmética decimal para comparar e somar quantias no frontend. [Esquema do banco](https://github.com/erickdsr/oficina-system/blob/4afb900/data/schema.sql)
- A listagem paginada é `GET /products`. As outras listagens retornam arrays simples. As listas de categorias, clientes, funcionários, fornecedores, produtos e compras aceitam `includeInactive`, com padrão `false`. `includeInactive=true` inclui ativos e inativos. Para mostrar somente inativos, filtre a resposta no frontend. A consulta por ID pode retornar um registro inativo.
- As tabelas abaixo mostram o status de sucesso e o tipo de retorno. Os contratos dos DTOs usam os nomes exatos do JSON. Campos opcionais e relações legadas podem aparecer como `null`.

### Endpoints de suporte

| Método e rota | Acesso e uso |
|---|---|
| `GET /actuator/health` | Público. Estado da aplicação, com `{"status":"UP"}` quando saudável. Subrotas `/actuator/health/**` são liberadas pelo filtro quando expostas pelo Actuator. |
| `GET /swagger-ui/index.html` | Público. Interface Swagger, com autenticação Bearer para experimentar rotas protegidas. |
| `GET /v3/api-docs` | Público. Definição OpenAPI em JSON gerada pelo Springdoc. |
| `OPTIONS /**` | Liberado para preflight CORS. A origem ainda precisa estar na configuração de CORS. |

`/error` é usado pelo Spring para tratamento de erros. A configuração de segurança libera `/login`, mas o controller de login atende em `POST /auth/login`. [Segurança](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/config/SecurityConfig.java) · [OpenAPI](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/OpenApiConfig.java)

## Login, sessão e permissões

| Método e rota | Entrada | Sucesso |
|---|---|---|
| `POST /auth/login` | Público. `{ "email": "usuario@exemplo.com", "password": "senha" }`. Os dois campos são obrigatórios e o e-mail tem validação de formato. | `200 LoginResponse`. A resposta inclui `Cache-Control: no-store`. |

```json
{
  "access_token": "<jwt>",
  "token_type": "Bearer",
  "expires_in": 86400,
  "employeeId": 1,
  "role": "ROLE_ADMIN",
  "name": "Nome do funcionário"
}
```

- Guarde `employeeId`, `name` e `role` da resposta para identificar a sessão e montar a navegação. Envie `Authorization: Bearer <access_token>` nas rotas protegidas. O token tem o e-mail em `sub`, o perfil em `role` e as autoridades em `authorities`. `expires_in` está em **segundos**. O backend aceita `JWT_EXPIRATION_MS` em milissegundos, com padrão de 24 horas. O segredo de assinatura fica no backend.
- O login valida a senha do funcionário e bloqueia contas desativadas. O backend usa as autoridades do JWT nas requisições seguintes. Mudanças de perfil ou desativação afetam novos logins e o JWT emitido pode continuar válido até expirar.
- O frontend encerra a sessão removendo token e dados locais. A API atual oferece login com JWT e exige novo login após expiração. Não há endpoints de refresh, logout, sessão atual (`/me`), cadastro público ou recuperação de senha.
- O banco inicial cria os cinco perfis e uma conta administradora de desenvolvimento. A referência de acesso local está no `schema.sql`. Os rótulos dos perfis podem ser exibidos como Administrador, Gerente, Vendedor, Estoquista e Comprador. [Login](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/auth/controller/AuthController.java) · [JWT](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/security/JwtService.java) · [Dados iniciais](https://github.com/erickdsr/oficina-system/blob/4afb900/data/schema.sql#L241)

### Matriz de acesso

Cada célula vale para as rotas existentes na seção correspondente. Os nomes abaixo correspondem aos valores de `role` retornados no login com o prefixo `ROLE_`, como `ROLE_SALESPERSON`.

| Módulo ou ação | ADMIN | MANAGER | SALESPERSON | STOCK | BUYER |
|---|---|---|---|---|---|
| Funcionários `/employees` | Todas | — | — | — | — |
| Clientes `/clients` | Todas | Todas | Todas | — | — |
| Fornecedores `/suppliers` | Todas | Todas | — | Todas | Todas |
| Categorias `/categories` | Todas | Todas | — | GET | — |
| Produtos `/products` | Todas | Todas | GET | Todas | GET |
| Estoque `/stock` | Todas | Todas | — | Todas | GET |
| Compras `/purchases` | Todas | Todas | — | Todas, exceto DELETE | Todas, exceto DELETE |
| Vendas `/sales` | Todas | Todas | Todas | — | — |
| Formas de pagamento `/payment-methods` | GET | GET | GET | — | — |

`GET` inclui as subrotas de leitura, como relatórios de exclusão, resumo de clientes e movimentações. Ter acesso ao relatório de um produto ou de uma categoria não libera a exclusão. As permissões são por método e caminho. Compras e vendas retornam os registros do módulo para os perfis autorizados, sem filtro automático por funcionário. O backend decide a autorização em cada chamada, mesmo quando a interface já esconde uma ação. [Matriz no Spring Security](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/config/SecurityConfig.java) · [Permissão extra no DELETE de compras](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/purchase/controller/PurchaseController.java)

### Respostas de erro

| HTTP | Como interpretar na integração |
|---|---|
| `400` | Corpo, parâmetro ou campo inválido, ou regra de negócio. Exemplos incluem transição de status inválida, saldo insuficiente e venda abaixo do custo sem confirmação. `ResponseStatusException` com esse status usa `BAD_REQUEST`. |
| `401` | No login, `INVALID_CREDENTIALS` para falha na autenticação. Nas rotas protegidas, sessão ausente, token inválido ou expirado. O tratamento de autenticação usa `UNAUTHENTICATED` quando há corpo JSON. |
| `403` | Acesso negado pelo perfil, com `ACCESS_DENIED` quando tratado pelo filtro de acesso. Preserve a sessão e mostre o estado de acesso negado. |
| `404` | `NOT_FOUND` para ID inexistente, incluindo relações como produto, cliente, fornecedor ou cadastro de estoque. Quando a rota está disponível para o perfil, também pode indicar um caminho inexistente. |
| `409` | `CONFLICT` para duplicidades tratadas no serviço. `RESOURCE_IN_USE` pode aparecer em violações de integridade do banco em geral. O texto desse erro menciona vínculos e exclusão mesmo quando a violação ocorreu em outro tipo de operação. |

Quando usado, `ApiErrorResponse` contém `status`, `code`, `message` e pode trazer `resource`, `dependencies` e `details`. Em erros com dependências, `details` repete `dependencies`. Erros de validação dos DTOs e de conversão de parâmetros podem seguir o formato padrão do Spring. Trate pelo status HTTP e use `message` quando vier preenchido. Um `204` de sucesso tem corpo vazio. [Tratamento global](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/config/GlobalExceptionHandler.java) · [DTO de erro](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/config/ApiErrorResponse.java)

## Cadastros e catálogo

### Clientes

| Método e rota | Entrada e comportamento | Sucesso |
|---|---|---|
| `GET /clients` | Lista resumida. Aceita `includeInactive`. | `200 ClientListResponse[]` |
| `GET /clients/summary` | Conta a base inteira por situação. | `200 { activeCount, inactiveCount, totalCount }` |
| `GET /clients/filter-options/cities` | Opções agrupadas por UF e cidade. Aceita `states=SP,RJ` e `status=all`, `active` ou `inactive`. | `200 { estado, cidade, quantidadeClientes }[]` |
| `GET /clients/{id}` | Busca o cadastro completo. | `200 ClientDetailsResponse` |
| `POST /clients` | Cria com `ClientRequest`. | `201 ClientDetailsResponse` |
| `PUT /clients/{id}` | Atualiza com `ClientRequest`. | `200 ClientDetailsResponse` |
| `GET /clients/{id}/deletion-report` | Consulta vínculos de vendas. | `200 DeletionReport` |
| `DELETE /clients/{id}` | Exclui ou desativa conforme os vínculos. | `200 DeletionResult` |

**`ClientRequest`**

| Campos | Regras |
|---|---|
| `name`, `cpfCnpj`, `clientType`, `phone`, `status` | Obrigatórios. Nome até 150. Documento único com 11/14 dígitos sem máscara. Envie `PF` ou `PJ`, valores aceitos pelo banco. Telefone até 20 caracteres e armazenado só com dígitos. `status` é booleano. |
| `email`, `secondaryPhone`, `address`, `notes` | Opcionais. Limites de 254, 20, 255 e 1000 caracteres respectivamente. Telefone secundário também é normalizado para dígitos. `address` é o campo legado de endereço completo. |
| `zipCode`, `street`, `number`, `complement`, `district`, `city`, `state` | Opcionais. CEP com 8 dígitos sem máscara, rua até 150, número até 20, complemento até 120, bairro e cidade até 100. Envie uma UF brasileira em maiúsculas. |

- `ClientListResponse` traz `id`, `name`, `cpfCnpj`, `clientType`, `email`, `phone`, `city`, `state`, `status`, `createdAt`, `updatedAt`. `ClientDetailsResponse` também inclui `secondaryPhone`, `address`, `zipCode`, `street`, `number`, `complement`, `district` e `notes`.
- No `PUT`, envie todos os obrigatórios. O mapper preserva o valor de opcionais omitidos ou `null`. Envie `""` nos opcionais de texto para limpar um valor existente.
- Em cidades, a ausência de `states` abrange todas as UFs. O filtro normaliza a lista de UFs, ignora cadastros sem cidade ou UF e ordena por UF e cidade. `status` desconhecido cai no comportamento de `all`. Esse endpoint entrega opções e contagens, enquanto `GET /clients` só aceita `includeInactive`. O filtro da tabela por cidade, UF ou texto é feito sobre a lista no frontend. [Controller](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/client/controller/ClientController.java) · [DTOs](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/client/dto)

### Funcionários

| Método e rota | Entrada e comportamento | Sucesso |
|---|---|---|
| `GET /employees` | Lista contas. Aceita `includeInactive`. | `200 EmployeeResponse[]` |
| `GET /employees/{id}` | Consulta uma conta. | `200 EmployeeResponse` |
| `POST /employees` | Cria a conta de acesso com `EmployeeRequest`. | `201 EmployeeResponse` |
| `PUT /employees/{id}` | Atualiza cadastro, perfil, situação e senha opcional com `EmployeeRequest`. | `200 EmployeeResponse` |
| `GET /employees/{id}/deletion-report` | Consulta vínculos com compras, vendas e movimentações. | `200 DeletionReport` |
| `DELETE /employees/{id}` | Exclui ou desativa a conta conforme seus vínculos. | `200 DeletionResult` |

- `EmployeeRequest` exige `name` (até 150), `cpf` (até 11, envie sem máscara), `email` (até 254), `roleName` e `status` booleano. `phone` é opcional (até 20). CPF e e-mail são únicos. Use e-mail válido para que a conta consiga passar pela validação do login.
- `password` é obrigatória na criação e deve ter de 6 a 100 caracteres. No `PUT`, a omissão, `null` ou valor em branco preserva a senha. A resposta contém `id`, `name`, `cpf`, `email`, `phone`, `roleName`, `status`, `createdAt` e `updatedAt`.
- Envie em `roleName` um perfil cadastrado, preferencialmente `ADMIN`, `MANAGER`, `SALESPERSON`, `STOCK` ou `BUYER`. O servidor normaliza nomes como `Gerente` e `ROLE_MANAGER`. `EmployeeResponse.roleName` é o nome gravado no banco. `LoginResponse.role` é a autoridade normalizada com `ROLE_`. O seletor pode usar os cinco perfis do seed, pois não há endpoint de consulta a perfis.
- A API protege o último administrador ativo contra exclusão, desativação ou troca de perfil. Essa regra pode barrar o `DELETE` mesmo com `physicalDeletionAllowed=true` no relatório. [Controller](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/employee/controller/EmployeeController.java) · [Validador](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/employee/validator/EmployeeValidator.java) · [Perfis](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/role/RoleNameNormalizer.java)

### Fornecedores

| Método e rota | Entrada e comportamento | Sucesso |
|---|---|---|
| `GET /suppliers` | Lista ordenada por `name`. Aceita `includeInactive`. | `200 SupplierResponse[]` |
| `GET /suppliers/{id}` | Consulta um fornecedor. | `200 SupplierResponse` |
| `POST /suppliers` | Cria com `SupplierRequest`. | `201 SupplierResponse` |
| `PUT /suppliers/{id}` | Atualiza com `SupplierRequest`. | `200 SupplierResponse` |
| `GET /suppliers/{id}/deletion-report` | Consulta vínculos de produtos, compras e seus registros relacionados. | `200 DeletionReport` |
| `DELETE /suppliers/{id}` | Exclui ou desativa conforme os vínculos. | `200 DeletionResult` |

**`SupplierRequest`**

| Campos | Regras |
|---|---|
| `name`, `legalName`, `tradeName`, `contactName` | Obrigatórios. Limites de 150, 180, 150 e 120 caracteres, respectivamente. |
| `cnpj`, `email`, `phone` | Obrigatórios. CNPJ único de 14 dígitos (até 18 caracteres com máscara), e-mail válido até 254 e telefone com DDD de 10/11 dígitos (até 20 caracteres com máscara). |
| `zipCode`, `street`, `number`, `district`, `city`, `state`, `status` | Obrigatórios. CEP de 8 dígitos (até 9 caracteres com máscara), rua até 150, número até 20, bairro e cidade até 100, UF brasileira em maiúsculas e situação booleana. |
| `stateRegistration`, `address`, `complement` | Opcionais, até 30, 255 e 120 caracteres. Quando omitido, `address` é montado a partir de rua, número e bairro. |

`SupplierResponse` contém os mesmos campos mais `id`, `createdAt` e `updatedAt`. O servidor devolve CNPJ, telefone e CEP sem máscara. O `PUT` mapeia o corpo inteiro, então inclua os opcionais existentes que devem ser preservados. [Controller](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/supplier/controller/SupplierController.java) · [DTOs](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/supplier/dto)

### Categorias

| Método e rota | Entrada e comportamento | Sucesso |
|---|---|---|
| `GET /categories` | Lista categorias. Aceita `includeInactive`. | `200 CategoryResponse[]` |
| `GET /categories/{id}` | Consulta uma categoria. | `200 CategoryResponse` |
| `POST /categories` | Cria com `CategoryRequest`. | `201 CategoryResponse` |
| `PUT /categories/{id}` | Atualiza com `CategoryRequest`. | `200 CategoryResponse` |
| `GET /categories/{id}/deletion-report` | Consulta vínculos de produtos e registros associados. | `200 DeletionReport` |
| `DELETE /categories/{id}` | Exclui ou desativa conforme os vínculos. | `200 DeletionResult` |

`CategoryRequest` recebe `name` obrigatório (até 100), `description` opcional (até 255) e `status` booleano opcional. A omissão de `status` assume `true` tanto no `POST` quanto no `PUT`. `CategoryResponse` contém `id`, `name`, `description`, `status` e `createdAt`. [Controller](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/category/controller/CategoryController.java) · [DTOs](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/category/dto)

### Produtos

| Método e rota | Entrada e comportamento | Sucesso |
|---|---|---|
| `GET /products` | Lista paginada com `includeInactive`, `page`, `size` e `sort`. | `200 Page<ProductResponse>` |
| `GET /products/{id}` | Consulta um produto. | `200 ProductResponse` |
| `POST /products` | Cria com `ProductRequest`. | `201 ProductResponse` |
| `PUT /products/{id}` | Atualiza com `ProductRequest`. | `200 ProductResponse` |
| `GET /products/{id}/deletion-report` | Consulta vínculos de estoque, compras e vendas. | `200 DeletionReport` |
| `DELETE /products/{id}` | Exclui ou desativa conforme os vínculos. | `204`, corpo vazio |

**Paginação.** `page` começa em `0`, `size` tem padrão `20` e a ordenação padrão é `id,asc`. Exemplo `GET /products?page=0&size=20&sort=name,asc&includeInactive=true`. A rota retorna o `Page` do Spring Data diretamente. Use `content` para os registros e `number`, `size`, `totalElements` e `totalPages` para a navegação. Não há parâmetro de busca por nome, categoria, fornecedor, peça ou código de barras. Filtrar só `content` abrange apenas a página carregada.

| Campos de `ProductRequest` | Regras |
|---|---|
| `name`, `partNumber`, `brand` | Obrigatórios. Nome até 150, número da peça até 50, marca até 80. `partNumber` é único sem distinção entre maiúsculas e minúsculas. |
| `categoryId`, `supplierId` | IDs positivos de cadastros existentes, obrigatórios no `POST` e no `PUT`. |
| `costPrice`, `salePrice`, `unit` | Obrigatórios. Preços maiores ou iguais a zero. Unidades aceitas `UN`, `CX`, `KT`. |
| `description`, `barCode` | Opcionais. Descrição até 255. Código de barras com até 14 dígitos, único quando preenchido. Preserve zeros à esquerda usando string. |
| `allowSaleBelowCost` | Booleano opcional. Para salvar com `salePrice < costPrice`, envie `true` depois da confirmação na interface. |
| `status` | Envie explicitamente `true` ou `false`. O DTO usa um booleano primitivo e assume `false` quando omitido. |

`ProductResponse` contém `id`, `name`, `description`, `partNumber`, `barCode`, `brand`, `categoryId`, `categoryName`, `supplierId`, `supplierName`, `costPrice`, `salePrice`, `unit`, `status`, `createdAt` e `updatedAt`. Fornecedor pode vir `null` em dados legados. A criação do produto é independente do cadastro de estoque. [Controller](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/product/controller/ProductController.java) · [DTOs](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/product/dto)

## Exclusão de cadastros

Para categorias, clientes, funcionários, fornecedores e produtos, consultar `GET /{recurso}/{id}/deletion-report` permite explicar o resultado antes de pedir a confirmação. O backend reavalia os vínculos na hora do `DELETE`. Com vínculos, desativa o registro e preserva o histórico. Sem vínculos, remove o registro. O relatório aponta vínculos existentes, inclusive em registros inativos, e não autoriza o usuário a excluir.

- `DeletionReport` tem `{ entity, id, hasDependencies, physicalDeletionAllowed, dependencies }`. `entity` pode ser `CATEGORY`, `CLIENT`, `EMPLOYEE`, `PRODUCT` ou `SUPPLIER`. `dependencies` mapeia chave para contagem.
- `DeletionResult` tem `{ entity, id, mode, message, detail, report }`. `mode` é `SOFT_DELETE` ou `PHYSICAL_DELETE`. O retorno é `200` em categorias, clientes, funcionários e fornecedores. Produtos retornam `204` para ambos os resultados. Use o relatório para antecipar o efeito em produtos e atualize os dados após excluir.
- Uma desativação permite reativar um cadastro existente via `PUT` com `status: true` e os demais campos obrigatórios, respeitando permissões. A exclusão de compras tem contrato próprio e vendas oferecem cancelamento.

| `entity` | Chaves de `dependencies` |
|---|---|
| `CATEGORY` | `products`, `stock`, `movements`, `purchaseItems`, `sales`, `saleItems` |
| `CLIENT` | `sales`, `saleItems`, `salePayments` |
| `EMPLOYEE` | `purchases`, `sales`, `movements` |
| `PRODUCT` | `stock`, `movements`, `purchaseItems`, `sales`, `saleItems` |
| `SUPPLIER` | `products`, `purchases`, `purchaseItems`, `stock`, `movements`, `sales`, `saleItems` |

No relatório de fornecedor, `purchaseItems` soma itens de compras do fornecedor e itens associados a seus produtos. É uma contagem de vínculos e pode contar o mesmo item pelos dois caminhos. [Serviço de exclusão](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/deletion/DeletionService.java)

## Estoque

| Método e rota | Entrada e comportamento | Sucesso |
|---|---|---|
| `GET /stock` | Lista os cadastros de estoque. Use `productId` na resposta para cruzar com os produtos. | `200 StockResponse[]` |
| `GET /stock/{id}` | Busca pelo ID do **cadastro de estoque**. | `200 StockResponse` |
| `GET /stock/low` | Lista cadastros com `quantity < minQuantity`. | `200 StockResponse[]` |
| `POST /stock` | Cria um cadastro de estoque com `StockRequest`. O banco mantém um cadastro por produto. | `201 StockResponse` |
| `PATCH /stock/{id}` | Atualiza por ID do estoque usando o `StockRequest` completo. | `200 StockResponse` |
| `GET /stock/movements` | Lista o histórico de movimentações. | `200 StockMovement[]` |
| `GET /stock/movements/{productId}` | Lista o histórico por ID do **produto**. Sem histórico, retorna array vazio. | `200 StockMovement[]` |

- `StockRequest` exige `productId` positivo de produto existente e `quantity` inteira maior ou igual a zero. `minQuantity` é inteiro opcional maior ou igual a zero e, quando omitido, passa a `5` inclusive no `PATCH`. `location` é opcional (até 50). O `PATCH` substitui a quantidade pela informada e limpa `location` quando omitida.
- `StockResponse` contém `id`, `productId`, `quantity`, `minQuantity`, `location`, `updatedAt`. `StockMovement` contém `id`, `product`, `employee`, `type`, `reason`, `quantity`, `previousBalance`, `currentBalance`, `createdAt`. `product` e `employee` são IDs numéricos.
- Os tipos são `ENTRADA`, `SAIDA` e `AJUSTE`. Os fluxos públicos de compra e venda geram `ENTRADA` e `SAIDA`. A criação e edição direta do estoque alteram o saldo sem inserir movimento. As rotas de movimentações são somente leitura e o módulo não expõe remoção de estoque.
- Para confirmar uma compra ou finalizar uma venda, cada produto precisa de cadastro em `/stock`. Essa operação devolve `404` se faltar cadastro. Para uma saída, saldo insuficiente devolve `400`. Após receber ou finalizar, atualize as telas que exibem saldo, estoque baixo e histórico. [Controller](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/stock/controller/StockController.java) · [Serviço](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/stock/service/StockService.java)

## Compras

| Método e rota | Entrada e comportamento | Sucesso |
|---|---|---|
| `GET /purchases` | Lista compras com itens. Aceita `includeInactive`. | `200 PurchaseResponse[]` |
| `GET /purchases/{id}` | Consulta compra com seus itens. | `200 PurchaseResponse` |
| `POST /purchases` | Registra compra ativa e `PENDENTE` com `PurchaseRequest`. | `201 PurchaseResponse` |
| `PATCH /purchases/confirm/{id}` | Sem corpo. Muda `PENDENTE` para `RECEBIDA` e registra entrada de estoque por item. | `200 PurchaseResponse` |
| `PATCH /purchases/cancel/{id}` | Sem corpo. Muda `PENDENTE` para `CANCELADA`. | `200 PurchaseResponse` |
| `DELETE /purchases/{id}` | Exclusivo para `ADMIN` e `MANAGER`. Exclui ou desativa a compra conforme estado e histórico. | `200 PurchaseDeletionResponse` |

**`PurchaseRequest`**

```json
{
  "supplierId": 2,
  "employeeId": 7,
  "notes": "Reposição de estoque",
  "items": [{ "productId": 5, "quantity": 10, "unitCost": 12.50 }]
}
```

- `supplierId` e `employeeId` são obrigatórios, positivos e devem existir. `notes` é opcional e tem até 255 caracteres. `items` exige pelo menos um item, com `productId` existente, `quantity` inteira positiva e `unitCost` positivo. O servidor calcula `subtotal = quantity × unitCost` e `total = soma dos subtotais`. `subtotal` pode ser omitido na entrada. O recebimento altera estoque e preserva o preço de custo do catálogo.
- `PurchaseResponse` contém `id`, `supplierId`, `supplierName`, `employeeId`, `employeeName`, `total`, `status`, `active`, `notes`, `createdAt`, `updatedAt`, `items`. Cada item contém `productId`, `quantity`, `unitCost`, `subtotal`.
- Mostrar **Receber** e **Cancelar** apenas para compras `PENDENTE`. Receber exige cadastro de estoque para cada produto e gera movimentos com motivo `Compra #<id> recebida`. O cancelamento de uma compra recebida ou já cancelada é rejeitado. A criação ou o cancelamento de uma compra pendente não movimenta estoque.
- `status` é a etapa comercial (`PENDENTE`, `RECEBIDA`, `CANCELADA`). `active` é a visibilidade na listagem padrão. Uma compra cancelada continua na lista padrão se estiver ativa. Uma compra recebida continua `RECEBIDA` depois de desativada.
- `PurchaseDeletionResponse` contém `{ success, action, message, dependencies }`, com `dependencies.purchaseItems` e `dependencies.stockMovements`. Compras `PENDENTE` ou `CANCELADA` sem histórico de movimentação são removidas com seus itens (`DELETED`). Nos demais casos passam a `active: false` (`DEACTIVATED`). `BLOCKED` existe no enum, mas o serviço atual só produz `DELETED` ou `DEACTIVATED` com `success: true`. Erros seguem o fluxo HTTP. A desativação preserva estoque e histórico.
- A API oferece criação, recebimento, cancelamento e exclusão. O contrato atual não oferece edição de itens, reativação de compras ou relatório prévio de exclusão. [Controller](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/purchase/controller/PurchaseController.java) · [DTOs](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/purchase/dto) · [Serviço](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/purchase/service/PurchaseService.java)

## Vendas e pagamentos

| Método e rota | Entrada e comportamento | Sucesso |
|---|---|---|
| `GET /sales` | Lista as vendas com itens e pagamentos. | `200 SaleResponse[]` |
| `GET /sales/{id}` | Consulta venda com itens e pagamentos. | `200 SaleResponse` |
| `POST /sales` | Cria venda `PENDENTE` com `SaleRequest`. | `201 SaleResponse` |
| `PATCH /sales/finalize/{id}` | Sem corpo. Muda `PENDENTE` para `FINALIZADA` e registra saída de estoque por item. | `200 SaleResponse` |
| `PATCH /sales/cancel/{id}` | Sem corpo. Muda `PENDENTE` para `CANCELADA`. | `200 SaleResponse` |
| `GET /payment-methods` | Lista as formas de pagamento cadastradas, como `Pix` no seed. Use os IDs retornados. | `200 { id, name }[]` |

**`SaleRequest`**

```json
{
  "clientId": 3,
  "employeeId": 7,
  "discount": 2.00,
  "notes": "Venda balcão",
  "items": [{ "productId": 5, "quantity": 2, "discount": 1.00 }],
  "payments": [{ "paymentMethodId": 1, "amount": 37.00 }]
}
```

O exemplo supõe um produto com `salePrice` de `20.00` e IDs já existentes. Consulte `/products` para os preços e `/payment-methods` para os IDs reais das formas de pagamento.

- `clientId` e `employeeId` são obrigatórios, positivos e devem existir. `notes` é opcional (até 255). O desconto geral `discount` é opcional, maior ou igual a zero e vale zero quando omitido. `items` e `payments` exigem pelo menos um elemento cada.
- Cada item exige `productId` existente e `quantity` inteira positiva. `discount` é o desconto total da linha, maior ou igual a zero, com padrão zero. Omita `unitPrice` e `subtotal` na entrada. O servidor lê `salePrice` do produto para definir `unitPrice` e calcula o subtotal. Se enviados, `unitPrice` e `subtotal` ainda passam pela validação do DTO.
- Cada pagamento exige `paymentMethodId` positivo de uma forma existente e `amount` positivo. O backend calcula `subtotal = salePrice × quantity − desconto do item` e `total = soma dos subtotais − desconto geral`. Mantenha subtotais e total maiores ou iguais a zero. A soma dos pagamentos deve cobrir o total. O backend aceita valor pago acima do total e não devolve um campo de troco.
- `SaleResponse` contém `id`, `clientId`, `clientName`, `employeeId`, `employeeName`, `total`, `discount`, `status`, `notes`, `createdAt`, `updatedAt`, `items`, `payments`. Cada item da resposta tem `productId`, `quantity`, `unitPrice`, `discount`, `subtotal`. Cada pagamento tem `paymentMethodId` e `amount`.
- Mostrar **Finalizar** e **Cancelar** apenas para `PENDENTE`. A criação não reserva nem baixa estoque. A finalização exige saldo e registro de estoque para cada produto, com movimentos cujo motivo é `Venda #<id>`. O cancelamento de pendente não altera estoque. Vendas `FINALIZADA` ou `CANCELADA` não podem ser canceladas. A API oferece consulta e transições de status, sem endpoint de edição, exclusão ou estorno de venda finalizada. As formas de pagamento são somente leitura. [Controller de vendas](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/sale/controller/SaleController.java) · [DTOs](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/sale/dto) · [Controller de pagamentos](https://github.com/erickdsr/oficina-system/blob/4afb900/src/main/java/com/example/system_erp/paymentMethod/controller/PaymentMethodController.java)

## Dependências entre telas

| Tela | Dados disponíveis e dependências |
|---|---|
| Cadastro de produto | `GET /categories` e `GET /suppliers` preenchem os seletores. `STOCK` pode associar categorias existentes e administrar fornecedores. A criação ou edição de categorias é restrita a `ADMIN` e `MANAGER`. |
| Cadastro de estoque | Use `GET /products` para selecionar o produto. A lista de estoque retorna o ID do produto, enquanto o saldo e a localização pertencem ao `id` do estoque. |
| Registrar compra | Fornecedores e produtos estão disponíveis a todos os perfis que podem registrar compras. `BUYER` pode consultar estoque, receber compras e gerar entradas pelo fluxo de recebimento. O cadastro inicial de estoque exige `ADMIN`, `MANAGER` ou `STOCK`. |
| Registrar venda | Use `GET /clients`, `GET /products` e `GET /payment-methods`. `SALESPERSON` pode criar e finalizar vendas, mas não pode consultar `/stock`. Nesse perfil, a confirmação de saldo vem do resultado da finalização. |
| Identificar o responsável | Preencha `employeeId` da compra ou venda com o ID retornado pelo login. O backend lê esse campo do payload e verifica se o funcionário existe. Só `ADMIN` pode acessar `/employees`, então o cadastro de compras e vendas dos demais perfis não deve depender de um seletor de funcionários. Os retornos trazem `employeeName`. |
| Histórico | Compras e vendas trazem nomes de fornecedor ou cliente e de funcionário, mas itens trazem `productId`. Formas de pagamento no histórico vêm pelo `paymentMethodId`. Use os catálogos para rótulos adicionais e mantenha um fallback pelo ID se o rótulo estiver indisponível. |
| Indicadores | Há resumo de clientes em `/clients/summary` e estoque baixo em `/stock/low`. Indicadores de compra ou venda podem ser derivados das listas acessíveis ao perfil. Não há rotas específicas para dashboard, relatórios financeiros, faturamento ou exportação. |

As listagens de ativos servem para novos vínculos. Em telas de histórico, um vínculo pode apontar a um cadastro atualmente inativo. Para detalhes, use os nomes já retornados pela operação ou consulte o ID quando o perfil tiver acesso.
