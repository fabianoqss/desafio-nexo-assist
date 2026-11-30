# Nexo Assist

AI service desk agent for Nexo's IT support: employees describe their problem in a chat, and the agent checks their tickets, searches the help center, opens or updates tickets, and hands off to an analyst when needed.

Work in progress. Setup instructions, architecture overview and design decisions will be documented here.

## Rodando localmente

Pré-requisitos: Node 26 (`.nvmrc`), pnpm 12 e Docker com Compose.

1. Instale as dependências: `pnpm install`.
2. Crie o `.env` a partir do exemplo e troque todos os valores que começam com `change-me` por segredos reais. Gere o token de serviço com `openssl rand -hex 32` e as senhas do banco com `openssl rand -hex 24`. Para `SEED_DEMO_PASSWORD`, escolha uma senha exclusiva da demonstração com 12 a 200 caracteres, incluindo maiúscula, minúscula, número e caractere especial. O seed recusa senhas que começam com `change-me`.

   ```bash
   cp .env.example .env
   ```

3. Suba o Postgres, o serviço de chamados e a API (as migrações de cada serviço rodam sozinhas antes dele):

   ```bash
   pnpm infra:up
   ```

4. Popule os dados do Anexo B. O comando `. ./.env` interpreta o arquivo como código de shell. No `.env`, envolva em aspas simples os valores que contêm espaços, cifrão (`$`), crase (\`), barra invertida (`\`) ou aspas duplas (`"`), inclusive o de `SEED_DEMO_PASSWORD`. As datas da demonstração são relativas ao momento da execução.

   ```bash
   set -a && . ./.env && set +a
   DATABASE_URL="postgres://nexo_tickets_app:${TICKETS_DB_PASSWORD}@127.0.0.1:5432/nexo_tickets" \
     pnpm --filter @nexo/ticket-service db:seed
   DATABASE_URL="postgres://nexo_api_app:${API_DB_PASSWORD}@127.0.0.1:5432/nexo_api" \
     pnpm --filter @nexo/api db:seed
   ```

5. Confira: `curl -s localhost:4000/ready` e `curl -s localhost:4001/ready` devem responder `{"status":"ok"}`. O `/ready` da API só responde `ok` quando o banco dela e o serviço de chamados estão prontos.

6. Suba o front com `pnpm --filter @nexo/web dev` e abra http://localhost:5173, a mesma origem configurada em `WEB_ORIGIN`. A API recusa requisições de qualquer outra origem.

### Login de demonstração

Depois do seed, envie o e-mail de um usuário de demonstração, como `ana.souza@nexo.com.br`, e o valor de `SEED_DEMO_PASSWORD` para `POST /auth/login`. O comando abaixo usa as variáveis exportadas no passo 4 e exibe apenas o status HTTP. Um login válido retorna 200 e envia o cookie de sessão. Ao migrar um banco existente, rode o seed para definir a senha das contas de demonstração. Cada nova execução atualiza a senha dessas contas.

```bash
node -e 'process.stdout.write(JSON.stringify({email: "ana.souza@nexo.com.br", password: process.env.SEED_DEMO_PASSWORD}))' |
  curl -sS -o /dev/null -w '%{http_code}\n' -H "Origin: ${WEB_ORIGIN}" \
    -H 'Content-Type: application/json' --data-binary @- http://localhost:4000/auth/login
```

Para desenvolver a API com recarga automática, pare o container (`docker compose --env-file .env -f infra/docker-compose.yml stop api`) e rode `pnpm --filter @nexo/api dev` com `DATABASE_URL` (o mesmo do passo 4), `TICKET_SERVICE_URL=http://127.0.0.1:4001`, `TICKET_SERVICE_API_TOKEN`, `WEB_ORIGIN` e `HOST=127.0.0.1` exportados.

O script de init do Postgres só roda quando o volume é criado. Se o seu volume é anterior a uma mudança nos papéis ou bancos (por exemplo, a criação de `nexo_api_owner`), recrie-o com `pnpm infra:down -v` e `pnpm infra:up`, depois rode os seeds de novo. Isso apaga os dados locais.

Comandos úteis: `pnpm infra:logs`, `pnpm infra:down`, `pnpm test` (os testes de banco usam Testcontainers e precisam do Docker rodando).

Para simular o sistema legado instável, ajuste `FAILURE_RATE` (0 a 1) e `EXTRA_LATENCY_MS` no `.env` e rode `pnpm infra:up` de novo.

As portas são publicadas só em `127.0.0.1`. Cada serviço tem seu próprio banco (`nexo_tickets`, `nexo_api`), sem acesso ao banco do outro. Nos dois bancos, as migrações rodam com o papel dono (`nexo_tickets_owner`, `nexo_api_owner`) e o serviço roda com um papel de aplicação (`nexo_tickets_app`, `nexo_api_app`) que só pode ler, inserir e atualizar: sem DDL, `DELETE` ou `TRUNCATE`. A única exceção é `DELETE` na tabela `sessions` da API, concedido por uma migração, para encerrar sessões no logout e apagar as expiradas.

## Decisões

- **Argon2id para senhas.** O custo de memória dificulta tentativas em massa após um vazamento. Usamos os parâmetros mínimos recomendados pela OWASP para Argon2id, com 19 MiB de memória, duas passagens e paralelismo 1. Cada conta recebe um salt aleatório de 16 bytes. O formato PHC armazena os parâmetros, o salt e o resultado de 32 bytes. A API verifica a senha de forma assíncrona, fora da transação do banco.
- **Política de composição.** O projeto exige de 12 a 200 caracteres, com maiúscula, minúscula, número e um caractere especial ao definir a senha. No login, senhas antigas continuam elegíveis. A NIST SP 800-63B prioriza comprimento mínimo e checagem contra senhas conhecidas ou vazadas. Essa checagem fica como evolução.
- **Proteção contra enumeração e tentativas repetidas.** Contas ausentes ou sem senha passam por um hash fictício criado na inicialização e recebem a mesma resposta de credenciais inválidas. O login tem armazenamento próprio, separado dos limites das outras rotas. Cada e-mail normalizado tem um limite de cinco tentativas por janela fixa de 15 minutos, somando falhas e verificações em andamento, inclusive de outros IPs. Cada instância admite até 16 verificações simultâneas no total. O limite adicional de dez tentativas por minuto por IP protege contra tentativas distribuídas entre contas. Alguém que conheça o e-mail de outra pessoa pode impedir seu login por até 15 minutos. CAPTCHA ou MFA são opções para evoluir essa proteção.
- **Sessão em cookie, com hash no banco.** O login gera um token aleatório que vai para o navegador num cookie `__Host-` httpOnly e `SameSite=Lax`. O banco guarda só o hash SHA-256 do token, então um vazamento do banco não entrega sessões válidas. Logout e expiração apagam a linha. A migração para senhas reais revoga todas as sessões existentes. Cada reexecução do seed revoga as sessões das contas de demonstração na mesma transação que atualiza suas senhas.
- **Checagem de `Origin` contra CSRF.** Toda requisição que altera estado precisa vir com `Origin` igual a `WEB_ORIGIN` e, quando tem corpo, com `Content-Type: application/json`. Somado ao `SameSite=Lax`, isso fecha CSRF sem token extra no front.
- **Idempotência derivada do rascunho.** Confirmar um rascunho de chamado envia ao serviço de chamados uma chave de idempotência derivada do próprio rascunho. Repetir a confirmação, por clique duplo ou retry de rede, não cria um segundo chamado.
- **Cliente com retry e circuit breaker.** As chamadas ao serviço de chamados têm timeout, retry com backoff só em falhas transitórias e circuit breaker. Quando o legado está fora, a API responde rápido com erro tratado em vez de acumular requisições presas.
- **Bus de eventos em memória.** O SSE do chat usa um bus em memória, o que exige uma única instância da API. Para escalar horizontalmente, o adapter troca por `LISTEN/NOTIFY` do Postgres (ou um broker) sem mudar os casos de uso.
- **Rate limit em memória.** O limite de tentativas de login também vale por instância. Com mais de uma instância, o adapter troca por Redis.
- **Privilégio mínimo no banco.** Cada serviço tem seu banco, um papel dono só para migrações e um papel de aplicação sem DDL nem `DELETE`. A API e o serviço de chamados não alcançam o banco um do outro.
