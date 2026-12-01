# 0006 · Merge na `main` sem aprovação humana; revisão pelo `/nos-core:review`

**Status:** Aceita · **Data:** 2026-12-01 · **Substitui 0005 em parte** (aprovação na PR)
**Motivada por:** ADR 0005 · RNF-SIS-28 · merges das PRs #19 e #20

## Contexto

O projeto tem uma só mantenedora e ninguém mais com quem dividir a aprovação de PRs. No ruleset `main`, a aprovação exigida (ADR 0005) e a regra "Restrict updates" (só quem tem bypass atualiza a `main`, e um merge conta como atualização) faziam todo merge precisar do bypass de admin. O bypass, pensado para emergência, virou rotina e deixou de sinalizar algo fora do normal.

## Decisão

- O ruleset `main` exige **zero aprovações** (`required_approving_review_count: 0`) e **não tem mais a regra "Restrict updates"** (`update`). As duas mudanças foram necessárias: só com a primeira, a PR #21 continuava bloqueada.
- Continuam valendo: PR obrigatória (sem push direto na `main`), merge só por squash, check `verificar` obrigatório (ADR 0005) e a revisão automática do Copilot, configurada a cada push (não bloqueia o merge e depende de cota: não rodou na PR #21).
- A revisão independente passa a ser o **`/nos-core:review`**: o agente revisor, que não escreveu o código, roda antes de todo merge, e nada que ele marque como bloqueante pode entrar. É regra de processo: o GitHub não tem como exigi-la.
- O bypass de admin (`pull_request`) fica só para emergência com o check vermelho, com o motivo registrado na PR.

## Alternativas descartadas

- Manter uma aprovação e usar o bypass em todo merge: a exceção vira rotina, e um bypass de emergência de verdade não se distingue dos outros.
- Exigir uma segunda pessoa revisora: não há outra pessoa no projeto hoje.
- Tirar a exigência de PR: o check `verificar` deixaria de ser imposto, porque um push direto não passa por ele. (A integração com id 946600 tem bypass `always` e escapa das duas regras; identificá-la está pendente desde o ADR 0005.)
- Manter "Restrict updates": é a regra de PR obrigatória que impede o push direto; "Restrict updates" só fazia todo merge depender de bypass.

## Consequências

- O merge não depende de outra pessoa nem de bypass: com o check verde, a PR pode entrar.
- A revisão humana deixa de ser garantida pelo GitHub. Pular o `/nos-core:review` não é bloqueado por nada, então depende de disciplina.
- O uso do bypass volta a ser raro e, por isso, visível.
- **Gatilho de revisão:** entrar no projeto outra pessoa com acesso de escrita. Nesse caso a aprovação exigida volta a ser 1.

## Fonte

- GitHub Docs, "Available rules for rulesets" (regras "Require a pull request before merging", com o parâmetro de aprovações exigidas, e "Restrict updates"): https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets
