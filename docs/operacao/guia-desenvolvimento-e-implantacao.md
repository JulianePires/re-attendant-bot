# Operação · Guia de desenvolvimento e implantação

**Parte de:** [Especificação do Sistema](../especificacao-do-sistema.md), seções 9 e 10.

## 1. Pré-requisitos

- Node.js ≥ 20 e pnpm ≥ 10 (versão fixada em `packageManager` no `package.json`)
- Podman ou Docker, para o PostgreSQL local
- Projeto Supabase (banco de produção e Realtime) e projeto Vercel (deploy)

## 2. Ambiente local

```bash
pnpm install                     # também roda prisma generate (postinstall)
cp .env.example .env.local       # preencha (seção 3)
pnpm prepare                     # instala os git hooks (Husky)
pnpm podman:up                   # PostgreSQL 16 local (docker-compose.yml)
pnpm db:migrate                  # aplica as migrations versionadas
pnpm db:seed                     # cria o admin inicial se o banco estiver vazio
pnpm dev                         # http://localhost:3000
```

Com o banco local, use:

```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/re_attendant"
DIRECT_URL="postgresql://postgres:postgres@localhost:5432/re_attendant"
```

O banco local não tem Realtime. Para desenvolver a TV, o monitor ou o painel em tempo real, aponte `NEXT_PUBLIC_SUPABASE_*` para um projeto Supabase de desenvolvimento.

**Admin inicial.** O seed cria `admin@clinica.com` com uma senha padrão escrita em `prisma/seed.ts`. Em qualquer ambiente acessível pela internet, troque a senha logo após o seed pelo fluxo "Esqueci a senha" (NC-06 na especificação).

## 3. Variáveis de ambiente

O modelo completo, com comentários, está em `.env.example`. Valores reais ficam só em `.env.local` (fora do git) e nas variáveis do projeto na Vercel.

| Grupo        | Variáveis                                                                                        | Obrigatória               | Onde é lida                                |
| ------------ | ------------------------------------------------------------------------------------------------ | ------------------------- | ------------------------------------------ |
| Banco        | `DATABASE_URL` (pooler, porta 6543, `pgbouncer=true`), `DIRECT_URL` (porta 5432)                 | sim                       | Prisma (runtime e migrations)              |
| Supabase     | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`                                      | sim                       | navegador (só Realtime); falta → erro      |
| Autenticação | `BETTER_AUTH_SECRET` (`openssl rand -base64 32`), `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL`       | sim                       | BetterAuth, links de e-mail                |
| E-mail       | `EMAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`                  | para recuperar senha      | `src/lib/email/config.ts`                  |
| CRM (teste)  | `CRM_CHECKIN_ENABLED`, `CRM_BASE_URL`, `CRM_API_KEY`, `CRM_TIMEOUT_MS`, `CRM_CHECKIN_ACCESS_KEY` | só para o `/recepcao-crm` | `src/lib/crm/config.ts`, a cada requisição |

Regras: segredo nunca com prefixo `NEXT_PUBLIC_` (esse prefixo embute o valor no JavaScript do navegador). Alterar uma `NEXT_PUBLIC_*` exige novo build.

## 4. Comandos

```bash
# Desenvolvimento
pnpm dev | pnpm build | pnpm start

# Qualidade
pnpm lint | pnpm lint:fix        # ESLint 9
pnpm format | pnpm format:check  # Prettier (+ plugin Tailwind)
pnpm type-check                  # tsc --noEmit

# Testes (Vitest + jsdom + Testing Library)
pnpm test                        # watch
pnpm test run                    # execução única
pnpm test run <arquivo>          # um arquivo
pnpm test -t "nome do teste"     # por nome
pnpm test:coverage               # cobertura (v8) em coverage/

# Banco
pnpm db:generate | db:push | db:migrate | db:seed | db:studio | db:reset

# Banco local
pnpm podman:up | podman:down | podman:reset | podman:logs
```

## 5. Convenções de código e de commit

- Código, identificadores, comentários e textos de interface em **pt-BR** (`nomePaciente`, `tipoChamada`, `criadoEm`).
- TypeScript `strict`. Validação de entrada com Zod nas bordas (formulários e Server Actions).
- React Compiler ligado: `useMemo`/`useCallback` manuais normalmente são desnecessários.
- Commits no padrão Conventional Commits, verificados pelo commitlint: tipos `feat|fix|docs|style|refactor|test|chore|ci|perf|revert`, assunto em minúsculas, cabeçalho com até 100 caracteres. Exemplo: `feat(monitor): tocar campainha em chamada urgente`.
- O `pre-commit` roda `lint-staged` (eslint --fix + prettier) nos arquivos alterados.
- PR com até 20 arquivos (lockfiles, README, CLAUDE.md e índice de contexto não contam), base `main`.

## 6. Fluxo de trabalho (padrão Nós)

Requisito (`docs/requisitos/`) → caso de uso (`docs/casos-de-uso/`) → spec com cenários Gherkin (`docs/specs/S<n>/`) → TDD (red → green → refactor) → auditoria de testes → revisão → PR. Decisões de arquitetura viram ADR em `docs/adr/`. O que for levantado para outra sprint vai para `docs/specs/backlog.md`.

## 7. Implantação (Vercel)

- A Vercel detecta Next.js e pnpm pelo lockfile. Não há `vercel.json`. Build: `pnpm build` (`prisma generate && next build`).
- Push em branch gera preview; merge na `main` publica em produção (`app.clinicareabi.com`).
- **Migrations não rodam no build.** Ao publicar uma mudança de schema, aplique-as com as variáveis de produção carregadas. O Prisma usa a `DIRECT_URL` (porta 5432) para migrar:

  ```bash
  pnpm exec prisma migrate deploy
  ```

  Migrations devem ser compatíveis com a versão anterior do código (só adicionar colunas opcionais, por exemplo), porque há um intervalo entre o deploy do código e a migration.

- Um domínio novo precisa entrar em `trustedOrigins` (`src/lib/auth.ts`) e nas variáveis `BETTER_AUTH_URL`/`NEXT_PUBLIC_APP_URL`.
- Depois de qualquer migration que toque `atendimento`, revise o RLS ([rls-supabase.md](rls-supabase.md), seção 4).

## 8. Totem de teste integrado ao CRM (`/recepcao-crm`)

**Ligar**

1. Configure as variáveis `CRM_*` e `CRM_CHECKIN_ENABLED="true"`. Com qualquer outro valor, ou faltando variável, `/recepcao-crm` e `/recepcao-crm/ativar` respondem 404 e o `/recepcao` segue funcionando.
2. Em cada tablet, abra `/recepcao-crm/ativar` e digite a `CRM_CHECKIN_ACCESS_KEY`. O tablet recebe um cookie assinado (`totem_crm_acesso`, 400 dias) que guarda só o id do dispositivo, nunca a chave.
3. Abra `/recepcao-crm`. Sem o cookie, a rota também responde 404.

**Desligar ou desautorizar**

- `CRM_CHECKIN_ENABLED="false"` tira o totem de teste do ar. Na Vercel, a mudança de variável vale a partir do próximo deploy.
- Trocar a `CRM_CHECKIN_ACCESS_KEY` desautoriza todos os tablets de uma vez.

**Cuidados**

- Use só telefones de **registros de teste** do CRM: o check-in marca presença real, e o atendimento aparece na fila real (painel, TV e monitor).
- Cada tablet faz no máximo 10 buscas por minuto. O limitador fica em memória, por instância do servidor.

## 9. Diagnóstico

- Erros de runtime: logs da função na Vercel. Chamadas ao CRM geram linhas `crm.localizar` / `crm.confirmar` com categoria, status HTTP, duração e id de correlação, sem dados pessoais.
- Fila sem atualização na TV: ver [rls-supabase.md](rls-supabase.md), seção 6.
- E-mail de redefinição não chega: ver [email-smtp.md](email-smtp.md).
- CI falhando: ver seção 10.

## 10. Integração contínua (GitHub Actions)

Decisão em [ADR 0005](../adr/0005-ci-obrigatorio-no-github-actions.md).

- **O que roda:** `.github/workflows/ci.yml`, job `verificar`, em toda PR para a `main` e em todo push na `main`: `pnpm install --frozen-lockfile`, `pnpm format:check`, `pnpm lint`, `pnpm type-check`, `pnpm test run` e `pnpm build`, com Node 24 (o mesmo da Vercel).
- **Reproduzir localmente:** rode os mesmos seis comandos. O `--frozen-lockfile` falha se o `package.json` mudou sem `pnpm install`: faça o commit do `pnpm-lock.yaml` junto. Se o `format:check` falhar, rode `pnpm format`.
- **Fim de linha:** o `.gitattributes` fixa LF, inclusive no checkout do Windows, porque o Prettier espera LF. Um clone feito antes dele pode estar em CRLF, e aí o `format:check` acusa quase todos os arquivos. Com a árvore limpa, regrave a cópia local com `git rm -r --cached -q . && git reset --hard` (o `reset --hard` descarta alterações não commitadas; arquivos não rastreados ficam intactos).
- **Variáveis:** o build usa valores fictícios em formato válido, definidos no próprio workflow; o CI não tem secrets. Se o build local falhar com `Invalid supabaseUrl`, confira o formato de `NEXT_PUBLIC_SUPABASE_URL` no seu `.env`. Uma variável nova que o build exija no import entra no workflow, com valor fictício, e no `.env.example`.
- **Check obrigatório:** o ruleset `main` (Settings → Rules → Rulesets) exige PR e o check `verificar`, sem aprovação humana ([ADR 0006](../adr/0006-merge-sem-aprovacao-humana.md)). Renomear o job quebra a regra: atualize os dois juntos.
- **Revisão:** rode o `/nos-core:review` antes de todo merge. Nada que ele marque como bloqueante entra. O GitHub não exige isso: é regra do processo.
- **Emergência:** com o check vermelho, quem tem a função de administrador pode concluir o merge da PR ignorando as regras (bypass `pull_request`). Não há push direto na `main` (a exceção é a integração 946600, com bypass `always`, ainda a identificar). Registre o motivo na PR.
- **Atualizar uma action:** as actions são fixadas pelo SHA do commit. Troque o SHA e o comentário da versão juntos, usando o SHA da tag no repositório oficial da action.
