# Operação · RLS e Realtime no Supabase (TV e monitor)

**Parte de:** [Especificação do Sistema](../especificacao-do-sistema.md), seções 7.3 e 8.3 · **Decisão relacionada:** [ADR 0004](../adr/0004-vinculo-do-atendimento-a-consulta.md)

## Contexto

As telas públicas `/tv` e `/monitor` recebem as mudanças da fila pelo **Supabase Realtime** (`postgres_changes` na tabela `atendimento`), usando a chave pública `NEXT_PUBLIC_SUPABASE_ANON_KEY` (role `anon`) no navegador. As leituras e gravações da aplicação **não** passam pelo Supabase: elas vão pelo Prisma (`DATABASE_URL`), no servidor, e não são afetadas pelas políticas abaixo. A aplicação não usa `service_role`.

Por isso a configuração de RLS tem um único objetivo: deixar a role `anon` ler **só** o necessário para o Realtime da fila, e nada mais.

## 1. Habilitar RLS na tabela `atendimento`

```sql
ALTER TABLE public.atendimento ENABLE ROW LEVEL SECURITY;
```

## 2. Leitura pública só dos atendimentos aguardando

```sql
CREATE POLICY "Permitir leitura pública de atendimentos aguardando"
ON public.atendimento
FOR SELECT
TO anon, authenticated
USING (status = 'aguardando');
```

Não crie políticas de `INSERT`, `UPDATE` ou `DELETE` para `anon` nem para `authenticated`. Sem política, o RLS nega essas operações. A aplicação não usa o Supabase Auth (a autenticação é feita pelo BetterAuth), então a role `authenticated` não tem uso legítimo aqui.

> **Atenção.** Uma versão anterior deste documento criava políticas `FOR INSERT/UPDATE/DELETE TO authenticated ... (true)`. Se elas existirem no projeto, remova-as: qualquer pessoa que criasse uma conta no Supabase Auth do projeto poderia alterar a fila.
>
> ```sql
> DROP POLICY IF EXISTS "Apenas service_role pode inserir atendimentos" ON public.atendimento;
> DROP POLICY IF EXISTS "Apenas service_role pode atualizar atendimentos" ON public.atendimento;
> DROP POLICY IF EXISTS "Apenas service_role pode deletar atendimentos" ON public.atendimento;
> ```

## 3. Publicação do Realtime

```sql
ALTER PUBLICATION supabase_realtime ADD TABLE public.atendimento;
```

No painel do Supabase, em **Database › Replication**, confirme que `atendimento` está na publicação `supabase_realtime`.

## 4. Colunas visíveis (leia antes de mudar o schema)

A política vale para a **linha inteira**: a role `anon` lê todas as colunas dos atendimentos aguardando, inclusive `nomePaciente` e `consultaHash`. Por isso:

- a tabela nunca guarda dado do CRM em claro. `consultaHash` é só o SHA-256 do `consulta_id` (ADR 0004);
- **toda coluna nova em `atendimento` é pública** enquanto o atendimento estiver aguardando. Avalie isso na revisão de qualquer migration que mexa nessa tabela.

As demais tabelas (`user`, `session`, `account`, `verification`, `notificacao`) não devem ter política para `anon`. Confirme que o RLS também está habilitado nelas, para que a chave pública não as leia pela API REST do Supabase:

```sql
ALTER TABLE public."user"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notificacao  ENABLE ROW LEVEL SECURITY;
```

## 5. Verificação

```sql
-- RLS ligado em todas as tabelas públicas
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public';

-- Políticas existentes
SELECT tablename, policyname, roles, cmd, qual, with_check
FROM pg_policies WHERE schemaname = 'public';

-- Teste como anon
SET ROLE anon;
SELECT count(*) FROM public.atendimento;                          -- só aguardando
SELECT count(*) FROM public."user";                               -- 0 linhas
INSERT INTO public.atendimento ("id", "nomePaciente") VALUES ('x', 'Teste');  -- deve falhar
RESET ROLE;
```

## 6. Solução de problemas

- **Realtime não chega na TV:** confira a publicação (`SELECT * FROM pg_publication_tables WHERE pubname = 'supabase_realtime';`) e se `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` estão definidas no ambiente. `src/lib/supabase-client.ts` lança erro na importação se faltarem.
- **TV não mostra a fila inicial:** a carga inicial vem da Server Action `obterFilaPublica` (Prisma), não do Supabase. Verifique a `DATABASE_URL` e os logs da Vercel.

## Referências

- Supabase: [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) e [Realtime Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes)
- PostgreSQL: [Row Security Policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
