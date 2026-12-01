# 0005 · CI obrigatório no GitHub Actions antes do merge na `main`

**Status:** Aceita · Substituída em parte por 0006 (aprovação na PR) · **Data:** 2026-12-01
**Motivada por:** backlog ("Configurar CI no GitHub Actions") · NC-08 · RNF-SIS-08

## Contexto

Lint, tipos, testes e build só rodavam nos hooks locais e à mão, e o merge na `main` publica direto em produção pela Vercel. O repositório é público. O build precisa das variáveis `NEXT_PUBLIC_SUPABASE_*` em formato válido (`supabase-client.ts` lança no import sem elas), mas não acessa banco nem rede.

## Decisão

- Workflow `.github/workflows/ci.yml`, com um único job `verificar` que roda `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm type-check`, `pnpm test run` e `pnpm build` em toda PR para a `main` e em todo push na `main`. Usa Node 24, o mesmo do projeto na Vercel, e o pnpm do campo `packageManager`.
- O check `verificar` é **obrigatório** no ruleset `main` do GitHub (regra `required_status_checks`), junto da exigência de PR com uma aprovação que já existia.
- A função de administrador do repositório passa de bypass `always` para bypass `pull_request`. O check também vale para quem administra; numa emergência, o admin conclui o merge da PR ignorando as regras, e o GitHub registra isso.
- As variáveis do build no CI são **fictícias, em formato válido**, escritas no próprio workflow. Nenhum secret do GitHub é usado.
- As actions de terceiros são fixadas pelo SHA do commit, com a versão em comentário, e o token do workflow tem só `contents: read`.

## Alternativas descartadas

- Secrets do GitHub com valores reais: o build não precisa deles, PRs de fork não recebem secrets (o check falharia para contribuições externas) e cada secret a mais é um vazamento possível.
- Um job por comando: cinco checks obrigatórios para manter no ruleset, sem ganho real; os passos separados já mostram o que falhou.
- Manter o bypass `always` do admin: "obrigatório antes do merge" deixaria de valer justamente para quem mais faz merge.
- Actions por tag (`@v7`): uma tag pode ser movida para outro commit; o SHA não.

## Consequências

- Nenhuma PR entra na `main` sem os cinco comandos verdes. Cada PR leva alguns minutos a mais para ficar pronta para merge.
- Renomear o job `verificar` quebra a regra do ruleset: atualize os dois juntos.
- Atualizar uma action exige trocar o SHA (manual, ou Dependabot quando houver).
- O bypass da integração com id 946600 no ruleset não foi alterado; identificar qual app é e se o bypass ainda é necessário.
- `pnpm format:check` entrou no job `verificar` em 2026-12-01, junto do `.gitattributes` que fixa LF (a falha em massa no Windows era CRLF do checkout, não formatação).
- **Gatilho de revisão:** testes e2e (Playwright) ou Lighthouse entrarem no CI; o build passar a precisar de banco ou de rede; contribuições frequentes de fork.

## Fonte

- GitHub Docs, "Security hardening for GitHub Actions" (fixar actions pelo SHA completo do commit; permissões mínimas do `GITHUB_TOKEN`).
- GitHub Docs, "Available rules for rulesets" (`required_status_checks`; bypass `always` × `pull_request`).
- README do `pnpm/action-setup` (versão lida do `packageManager` quando `version` é omitido).
