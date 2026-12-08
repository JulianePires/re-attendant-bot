# S2-02 · Endurecimento da autenticação e dos logs do Realtime

**Sprint:** S2 · **Estimativa:** 3 h · **Branch:** `fix/endurecimento-auth-e-logs`
**Rastreabilidade:** Especificação do sistema: NC-07 (parte), seção 8 (autenticação); itens do backlog levantados no card do `better-auth` 1.7 (não há UC)

## Objetivo

A impersonação do plugin `admin` deixa de existir como endpoint, o `SameSite=Lax` do cookie de sessão passa a ser configurado de forma efetiva, e o console do navegador deixa de receber o conteúdo das linhas do Realtime (nome do paciente, `consultaHash`).

## Contexto (o Claude lê só isto)

- `src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/lib/auth.test.ts`
- `src/hooks/useRealtimeQueue.ts` e `useRealtimeQueue.test.tsx`
- `src/hooks/useRealtimeQueuePublic.ts`, `src/hooks/useNotificationListener.ts`

## Referências (context7 / doc oficial)

- BetterAuth 1.7: opção `disabledPaths` (responde 404), `advanced.defaultCookieAttributes`
- Supabase Realtime: `postgres_changes`

## Requisitos

- `/api/auth/admin/impersonate-user` e `/api/auth/admin/stop-impersonating` respondem 404 para qualquer pessoa, inclusive admin, e não criam sessão. As demais rotas do plugin `admin` continuam funcionando.
- O cookie de sessão sai com `HttpOnly` e `SameSite=Lax`, configurado em `advanced.defaultCookieAttributes` (a opção `advanced.sameSite` não tem efeito na 1.7).
- O comentário de `auth-client.ts` diz que os métodos privilegiados do plugin valem para o papel `admin`.
- Nenhum `console.*` dos hooks do Realtime (`useRealtimeQueue`, `useRealtimeQueuePublic`, `useNotificationListener`) recebe o conteúdo de `payload.new`, `payload.old` ou o `payload` inteiro. Os logs de status do canal continuam.
- O comportamento da fila (cache, ordenação, invalidação, notificações) não muda.

## Fora de escopo

- E-mails em logs (`src/lib/email/service.ts`, `adapter.ts`, `server/actions/password-reset.ts`) e lista de usuários em `UsersList.tsx` (resto da NC-07).
- Remover o plugin `admin` ou a coluna `session.impersonatedBy` (exigida pela verificação de schema da 1.7).

## Cenários (BDD)

```gherkin
# language: pt
Funcionalidade: Endurecimento da autenticação e dos logs do Realtime

  Cenário: Admin tenta impersonar outro usuário
    Dado um admin com sessão ativa
    Quando ele chama /api/auth/admin/impersonate-user com o id de um profissional
    Então a resposta é 404
    E nenhuma sessão nova é criada

  Cenário: Encerrar impersonação também está desligado
    Dado um admin com sessão ativa
    Quando ele chama /api/auth/admin/stop-impersonating
    Então a resposta é 404

  Cenário: Demais rotas do plugin admin continuam
    Dado um admin com sessão ativa
    Quando ele lista os usuários
    Então a lista é devolvida

  Cenário: Cookie de sessão
    Quando um usuário entra
    Então o cookie de sessão tem HttpOnly e SameSite=Lax

  Cenário: Evento do Realtime não vai para o console
    Dado um hook do Realtime inscrito no canal
    Quando chega um INSERT, UPDATE ou DELETE com nome de paciente e consultaHash
    Então nenhuma chamada a console recebe o nome nem o consultaHash
    E a fila é atualizada como antes
```

## Critérios de aceite

- [x] Impersonar e encerrar impersonação respondem 404, sem sessão nova
- [x] `listUsers` continua funcionando para admin
- [x] `SameSite=Lax` configurado em `defaultCookieAttributes`
- [x] Nenhum payload do Realtime nos logs dos três hooks
- [x] NC-07 atualizada (parcial) e itens do backlog retirados

## Plano de testes (TDD)

| Cenário                       | Técnica                    | Tipo | Arquivo                                                                    |
| ----------------------------- | -------------------------- | ---- | -------------------------------------------------------------------------- |
| Impersonar / encerrar         | caso negativo de segurança | unit | `src/lib/auth.test.ts`                                                     |
| Demais rotas do admin         | caso de controle           | unit | `src/lib/auth.test.ts` (existente)                                         |
| Cookie de sessão              | caso positivo              | unit | `src/lib/auth.test.ts` (existente)                                         |
| Evento do Realtime no console | tabela por evento e hook   | unit | `src/hooks/useRealtimeQueue*.test.tsx`, `useNotificationListener.test.tsx` |

## Limites

- Até 20 arquivos (ver `.nos-ai.json`). Sem dependência nova.
