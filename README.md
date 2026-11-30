# Sistema de Autoatendimento e Gestão de Fila em Tempo Real

Totem de autoatendimento para a recepção de uma clínica, fila em tempo real para a sala de espera e painel da equipe.

| Interface      | URL               | Para quem                                                |
| -------------- | ----------------- | -------------------------------------------------------- |
| Totem          | `/recepcao`       | Paciente entra na fila pelo nome (normal ou urgente)     |
| Totem de teste | `/recepcao-crm`   | Paciente agendado faz check-in no CRM (tablets ativados) |
| TV e monitor   | `/tv`, `/monitor` | Sala de espera                                           |
| Painel         | `/adm`            | Profissionais e administradores                          |

Next.js 16 · React 19 · TypeScript · Prisma 6 · PostgreSQL e Realtime (Supabase) · BetterAuth · Tailwind v4 · Vitest · Vercel.

## Início rápido

```bash
pnpm install
cp .env.example .env.local      # preencha as variáveis
pnpm podman:up                  # PostgreSQL local
pnpm db:migrate && pnpm db:seed
pnpm dev                        # http://localhost:3000
```

## Documentação

Toda a documentação fica em [`docs/`](docs/):

- [**Especificação do sistema**](docs/especificacao-do-sistema.md): requisitos, regras, dados, arquitetura, qualidade (ISO/IEC 25010), segurança, LGPD, acessibilidade, testes e não conformidades conhecidas.
- [Guia de desenvolvimento e implantação](docs/operacao/guia-desenvolvimento-e-implantacao.md): ambiente, variáveis, comandos, convenções, deploy e ativação do totem de teste.
- [RLS e Realtime no Supabase](docs/operacao/rls-supabase.md) · [E-mail (SMTP)](docs/operacao/email-smtp.md)
- [Requisitos](docs/requisitos/) · [Casos de uso](docs/casos-de-uso/) · [Specs e backlog](docs/specs/) · [Decisões de arquitetura](docs/adr/)
