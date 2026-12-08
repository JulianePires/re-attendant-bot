# Especificação do Sistema · Autoatendimento e Fila em Tempo Real

| Campo               | Valor                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------- |
| Sistema             | `re-attendant-bot`, versão 4.0.1 (`package.json`)                                                 |
| Documento           | Especificação de requisitos e definições do sistema (SyRS/SRS)                                    |
| Versão do documento | 1.9                                                                                               |
| Data                | 2026-12-08                                                                                        |
| Situação            | Rascunho para revisão. Os itens marcados **[A confirmar]** dependem da clínica ou de fornecedores |
| Elaboração          | Equipe de desenvolvimento                                                                         |
| Aprovação           | Clínica (cliente e controladora dos dados pessoais)                                               |
| Base                | Código da `main` em 2026-12-01, REQ-001, UC-001 a UC-003, ADR 0001 a 0006                         |

### Histórico de revisões

| Versão | Data       | Descrição                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------ | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1.0    | 2026-11-30 | Primeira versão consolidada. Substitui os documentos avulsos da raiz do repositório                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 1.1    | 2026-12-01 | NC-01 e NC-02 resolvidas (PRs #16 e #17): situação de RF-SIS-10 a 12, RF-SIS-15 a 17, RNF-SIS-18 e RNF-SIS-19 atualizada. Nova NC-13 (CPF da equipe devolvido ao navegador)                                                                                                                                                                                                                                                                                                                                                          |
| 1.2    | 2026-12-01 | CI no GitHub Actions como verificação obrigatória antes do merge (ADR 0005): RNF-SIS-28 implementado, NC-08 parcial, seções 10.1, 10.3 e 10.4 atualizadas                                                                                                                                                                                                                                                                                                                                                                            |
| 1.3    | 2026-12-01 | Merge na `main` sem aprovação humana, com revisão pelo `/nos-core:review` (ADR 0006): seção 10.4 atualizada; ADRs 0005 e 0006 incluídos na seção 8.6                                                                                                                                                                                                                                                                                                                                                                                 |
| 1.4    | 2026-12-01 | Hotfix de dependências: `next` 16.1.6 → 16.4.6 e `better-auth` 1.5.6 → 1.6.35. RNF-SIS-27 passa a não conforme; nova NC-14                                                                                                                                                                                                                                                                                                                                                                                                           |
| 1.5    | 2026-12-01 | Dependências de produção: `nodemailer` 10, `@supabase/supabase-js` 2.120 (sem `ws`), `shadcn` em `devDependencies`, `defu` 6.1.7. NC-14 atualizada com o risco aceito nas indiretas do Prisma e do `next`                                                                                                                                                                                                                                                                                                                            |
| 1.6    | 2026-12-02 | Dependências de desenvolvimento: `vitest` 4.1.12, `shadcn` 4.23.1, `eslint-config-next` 16.4.6 e indiretas de desenvolvimento; ajuste em `KioskInteractionFlow` para a regra `react-hooks/set-state-in-effect`. NC-14 atualizada                                                                                                                                                                                                                                                                                                     |
| 1.7    | 2026-12-06 | `better-auth` 1.6.35 → 1.7.29 com a coluna `session.impersonatedBy` (migration `20261206120000_add_session_impersonated_by`, exigida pela verificação de schema em tempo de execução da 1.7) e `user.email`, `user.cpf`, `verification.createdAt` e `verification.updatedAt` obrigatórios, como o BetterAuth declara (migration `20261206130000_campos_obrigatorios_do_better_auth`); testes de contrato (nomes, obrigatoriedade e tipos) e de execução da autenticação. NC-14 atualizada (nenhuma vulnerabilidade crítica restante) |
| 1.8    | 2026-12-08 | NC-03 parcial: `registrarEEntrarNaFila` valida o nome (2 a 60 caracteres) e o tipo de chamada no servidor e limita a 30 entradas por minuto por IP (S2-01); campos de nome do totem com 60 caracteres. RNF-SIS-22 e seção 8.4 atualizadas                                                                                                                                                                                                                                                                                            |
| 1.9    | 2026-12-08 | Autenticação e logs (S2-02): rotas de impersonação do plugin `admin` desligadas por `disabledPaths` (404); `SameSite=Lax` do cookie de sessão configurado em `advanced.defaultCookieAttributes` (a opção `advanced.sameSite` não tinha efeito na 1.7); hooks do Realtime deixam de enviar o conteúdo das linhas ao console. NC-07 atualizada                                                                                                                                                                                         |

### Como usar este documento

Este é o documento de referência do sistema. Os demais documentos de `docs/` detalham partes dele e têm precedência no próprio assunto:

| Assunto                                   | Documento                                                 |
| ----------------------------------------- | --------------------------------------------------------- |
| Requisitos do check-in integrado ao CRM   | `requisitos/REQ-001-checkin-integrado-crm-totem-teste.md` |
| Casos de uso                              | `casos-de-uso/UC-*.md`                                    |
| Especificações de card (cenários Gherkin) | `specs/S<n>/*.md` e `specs/backlog.md`                    |
| Decisões de arquitetura                   | `adr/*.md`                                                |
| Operação (setup, deploy, RLS, e-mail)     | `operacao/*.md`                                           |
| Mapa de leitura por tarefa                | `context/INDEX.md`                                        |

Os requisitos têm identificador estável. Os requisitos de base do sistema usam o prefixo **SIS** (`RF-SIS-nn`, `RNF-SIS-nn`, `RN-SIS-nn`). Os do check-in integrado mantêm os identificadores do REQ-001 (`RF-001.n`). Ao mudar um requisito, atualize o identificador aqui e na matriz de rastreabilidade (seção 12), e registre a revisão no histórico.

Legenda de situação: **Implementado** (no código e verificado por teste ou inspeção), **Parcial**, **Pendente**, **Não conforme** (existe, mas viola um requisito; ver seção 11).

---

## Sumário

1. [Introdução](#1-introdução)
2. [Descrição geral](#2-descrição-geral)
3. [Requisitos funcionais](#3-requisitos-funcionais)
4. [Regras de negócio](#4-regras-de-negócio)
5. [Requisitos de dados](#5-requisitos-de-dados)
6. [Interfaces externas](#6-interfaces-externas)
7. [Requisitos não funcionais (ISO/IEC 25010:2023)](#7-requisitos-não-funcionais-isoiec-250102023)
8. [Arquitetura (ISO/IEC/IEEE 42010)](#8-arquitetura-isoiecieee-42010)
9. [Conformidade legal e regulatória](#9-conformidade-legal-e-regulatória)
10. [Verificação e validação (ISO/IEC/IEEE 29119)](#10-verificação-e-validação-isoiecieee-29119)
11. [Não conformidades e riscos conhecidos](#11-não-conformidades-e-riscos-conhecidos)
12. [Rastreabilidade](#12-rastreabilidade)
13. [Questões em aberto](#13-questões-em-aberto)
14. [Glossário](#14-glossário)

---

## 1. Introdução

### 1.1 Propósito

Definir o que o sistema faz, com que qualidade, sob quais restrições legais e técnicas, e como isso é verificado. O documento serve de base para a manutenção, a homologação com a clínica, as auditorias de segurança e privacidade e a priorização do backlog.

### 1.2 Escopo do produto

O sistema atende a recepção de uma clínica:

- **Totem de autoatendimento** (tablet): o paciente informa o nome e entra na fila de atendimento, como chamada normal ou urgente.
- **Totem de teste integrado ao CRM** (tablet autorizado): o paciente localiza o agendamento pelo telefone, confirma a chegada no CRM da clínica e entra na fila. Está em período de teste em produção.
- **Exibição pública** (TV e monitor da sala de espera): a fila em tempo real.
- **Painel da equipe** (`/adm`): fila ativa, finalização de atendimentos, histórico, notificações e gestão de usuários.

Fora do escopo: prontuário eletrônico, agendamento de consultas (feito no CRM), faturamento, cadastro e login de pacientes. O sistema **não** guarda dados clínicos.

### 1.3 Público-alvo

Equipe de desenvolvimento e revisão, responsável técnico da clínica, encarregado de dados (DPO) da clínica e avaliadores de homologação.

### 1.4 Referências normativas

**Engenharia de software e qualidade**

| Referência                        | Uso neste documento                                                                          |
| --------------------------------- | -------------------------------------------------------------------------------------------- |
| ISO/IEC/IEEE 29148:2018           | Estrutura da especificação e atributos de requisito (identificável, verificável, rastreável) |
| ISO/IEC 25010:2023                | Modelo de qualidade do produto (seção 7)                                                     |
| ISO/IEC/IEEE 42010:2022           | Descrição de arquitetura por visões (seção 8)                                                |
| ISO/IEC/IEEE 12207:2017           | Processos de ciclo de vida: gestão de configuração, verificação, implantação                 |
| ISO/IEC/IEEE 29119 (partes 1 a 4) | Processo, documentação e técnicas de teste (seção 10)                                        |
| ISO/IEC 27001:2022 e 27002:2022   | Controles de segurança da informação usados como referência (seção 7.6)                      |
| ISO/IEC 27701:2019                | Extensão de privacidade para gestão de dados pessoais (seção 9.1)                            |
| OWASP ASVS 5.0                    | Requisitos verificáveis de segurança de aplicação web (nível 2 como alvo)                    |
| OWASP Top 10 (edição vigente)     | Classes de risco usadas na análise de não conformidades                                      |
| W3C WCAG 2.2 (nível AA)           | Critérios de acessibilidade das interfaces                                                   |
| ABNT NBR 17225:2025               | Requisitos brasileiros de acessibilidade em conteúdo e aplicações web                        |
| ABNT NBR 9050:2020                | Acessibilidade física (posição e alcance do totem)                                           |
| Conventional Commits 1.0          | Padrão de mensagens de commit                                                                |

**Legislação e regulação brasileira**

| Referência                                                           | Pertinência                                                                 |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Lei nº 13.709/2018 (LGPD)                                            | Tratamento de dados pessoais de pacientes e da equipe                       |
| Resolução CD/ANPD nº 2/2022                                          | Regime de agentes de tratamento de pequeno porte, se a clínica se enquadrar |
| Resolução CD/ANPD nº 15/2024                                         | Comunicação de incidente de segurança                                       |
| Resolução CD/ANPD nº 18/2024                                         | Atuação do encarregado                                                      |
| Resolução CD/ANPD nº 19/2024                                         | Transferência internacional (hospedagem em nuvem fora do país)              |
| Lei nº 13.146/2015 (LBI), art. 63                                    | Acessibilidade obrigatória em sítios e aplicações mantidos por empresas     |
| Lei nº 10.048/2000 (alterada pela Lei nº 14.626/2023)                | Atendimento prioritário (ver Q-SIS-03)                                      |
| Lei nº 10.741/2003 (Estatuto da Pessoa Idosa)                        | Prioridade especial para maiores de 80 anos (ver Q-SIS-03)                  |
| Lei nº 12.965/2014 (Marco Civil da Internet) e Decreto nº 8.771/2016 | Guarda de registros e padrões de segurança (ver Q-SIS-05)                   |

A aplicabilidade de cada norma legal ao caso concreto é decidida pela clínica, com seu jurídico e seu encarregado. Este documento aponta onde o sistema toca cada obrigação. Não é parecer jurídico.

### 1.5 Documentos substituídos

Esta versão substitui e remove da raiz do repositório: `DOCUMENTACAO_SISTEMA.md`, `AUDITORIA_ACESSIBILIDADE.md`, `REDESIGN_PAINEL.md`, `INSTRUÇÕES_MIGRATION.md` e os cinco documentos `*_PASSWORD_RESET.md`. Eles descreviam rotas (`/painel`, `/publico/atendimentos`), arquivos (`src/middleware.ts`) e papéis (`paciente`) que não existem mais. `INSTRUÇÕES_RLS_TV.md` e `src/lib/email/README.md` foram corrigidos e movidos para `docs/operacao/`.

---

## 2. Descrição geral

### 2.1 Contexto do sistema

```
          Paciente                    Paciente agendado                Sala de espera
             │                               │                               │
   ┌─────────▼─────────┐          ┌──────────▼──────────┐       ┌────────────▼───────────┐
   │ Totem /recepcao   │          │ Totem de teste      │       │ TV /tv · Monitor       │
   │ (tablet, público) │          │ /recepcao-crm       │       │ /monitor (público)     │
   └─────────┬─────────┘          │ (tablet autorizado) │       └────────────▲───────────┘
             │ Server Actions     └──────────┬──────────┘                    │ Realtime (anon)
             │                               │ Server Actions                │
   ┌─────────▼───────────────────────────────▼───────────────────────────────┴───────────┐
   │  Aplicação Next.js 16 na Vercel (Server Components, Server Actions, BetterAuth)      │
   └───┬──────────────────────┬───────────────────────────┬──────────────────────┬───────┘
       │ Prisma (pooler)      │ HTTPS + x-api-key         │ SMTP                 │ HTTPS
   ┌───▼──────────────┐  ┌────▼──────────────────┐  ┌─────▼──────────┐   ┌───────▼────────┐
   │ Supabase         │  │ CRM da clínica        │  │ Provedor SMTP  │   │ Painel /adm    │
   │ Postgres +       │  │ (funções localizar e  │  │ (recuperação   │   │ (profissional, │
   │ Realtime         │  │  confirmar)           │  │  de senha)     │   │  admin)        │
   └──────────────────┘  └───────────────────────┘  └────────────────┘   └────────────────┘
```

### 2.2 Atores e classes de usuário

| Ator                          | Autenticação                                  | Interface                         | Observação                                         |
| ----------------------------- | --------------------------------------------- | --------------------------------- | -------------------------------------------------- |
| Paciente                      | Nenhuma                                       | `/recepcao`, `/recepcao-crm`      | Não é usuário do sistema; só o nome é registrado   |
| Público da sala de espera     | Nenhuma                                       | `/tv`, `/monitor`                 | Somente leitura                                    |
| Profissional (`profissional`) | E-mail e senha (BetterAuth)                   | `/adm`                            | Atende a fila                                      |
| Administrador (`admin`)       | E-mail e senha (BetterAuth)                   | `/adm`, incluindo usuários/equipe | Gere contas e papéis                               |
| Responsável pelo teste        | Chave de ativação do dispositivo              | `/recepcao-crm/ativar`            | Autoriza tablets do totem de teste (ADR 0001)      |
| CRM da clínica                | Chave de API (`x-api-key`) usada pelo sistema | —                                 | Sistema externo, fonte da verdade dos agendamentos |

### 2.3 Ambiente operacional

- **Totens:** tablet em modo tela cheia, navegador Chromium atualizado, tela mantida acesa (Wake Lock), áudio ligado para a voz (Web Speech API).
- **TV e monitor:** navegador em tela cheia, conectado à internet, com áudio.
- **Painel:** navegador moderno em computador ou dispositivo móvel.
- **Servidor:** Vercel (funções Node.js), domínio de produção `app.clinicareabi.com`.
- **Banco:** PostgreSQL gerenciado pelo Supabase, com Realtime.

### 2.4 Restrições de projeto

- Next.js 16 (App Router), React 19, TypeScript `strict`, Prisma 6, BetterAuth, Tailwind v4 e shadcn/ui.
- O Supabase é usado no navegador **somente** para o Realtime da tabela `atendimento`. Leituras e gravações passam por Server Actions com Prisma.
- O totem de teste coexiste com o totem oficial no mesmo ambiente de produção, sem alterar o comportamento de `/recepcao`, `/tv`, `/monitor` e `/adm` (RF-001.15).
- Código, identificadores e textos em pt-BR.
- PRs de até 20 arquivos, fluxo requisito → caso de uso → spec → TDD → revisão (seção 10.4).

### 2.5 Premissas e dependências

- A clínica define a base legal dos tratamentos e mantém o canal do encarregado **[A confirmar]**.
- O CRM está disponível pela internet e segue o contrato resumido no REQ-001.
- As políticas de RLS do Supabase estão aplicadas conforme `operacao/rls-supabase.md` **[A confirmar no projeto de produção]**.
- O fuso horário de referência da operação é America/Sao_Paulo (ver NC-11).

---

## 3. Requisitos funcionais

Prioridade pelo método MoSCoW: **M** (obrigatório), **S** (importante), **C** (desejável).

### 3.1 Totem de autoatendimento (`/recepcao`)

| ID        | Requisito                                                                                                                                                          | Prior. | Situação     | Verificação                           |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ | ------------ | ------------------------------------- |
| RF-SIS-01 | O paciente informa o nome (mínimo de 2 caracteres, sem espaços nas pontas) e escolhe "Entrar na fila" (chamada normal) ou "Preciso de urgência" (chamada urgente). | M      | Implementado | `atendimento.test.ts`                 |
| RF-SIS-02 | O sistema registra um `Atendimento` com situação `aguardando` e notifica todos os usuários `profissional` e `admin` (notificação `URGENTE` ou `NORMAL`).           | M      | Implementado | `atendimento.test.ts`, `fila.test.ts` |
| RF-SIS-03 | O totem confirma o registro na tela e por voz, sem repetir dados além do necessário, e volta à tela inicial em 10 s, descartando o nome digitado.                  | M      | Implementado | Inspeção (`KioskInteractionFlow`)     |
| RF-SIS-04 | O totem roda em tela cheia e mantém a tela acesa.                                                                                                                  | S      | Implementado | Inspeção                              |

### 3.2 Totem de teste integrado ao CRM (`/recepcao-crm`)

Requisitos completos em `requisitos/REQ-001-checkin-integrado-crm-totem-teste.md` (RF-001.1 a RF-001.25, RNF-001.1 a RNF-001.14, RN-001.1 a RN-001.9). Resumo:

| Grupo                                         | Requisitos REQ-001                              | Situação                                 |
| --------------------------------------------- | ----------------------------------------------- | ---------------------------------------- |
| Localizar agendamento por telefone            | RF-001.1 a .3, .5, .8, .11 a .14, .21, .23, .25 | Implementado (S1-01 a S1-03)             |
| Acesso restrito ao totem de teste             | RF-001.15, .16, RNF-001.4                       | Implementado (S1-04, ADR 0001)           |
| Confirmar chegada no CRM                      | RF-001.4, .6, .7, .9, .10                       | Implementado (S1-05, ADR 0003)           |
| Entrar na fila uma vez por consulta           | RF-001.17, .20                                  | Implementado (S1-06, ADR 0004)           |
| "Falar com um profissional" (sem agendamento) | RF-001.18, .19                                  | Implementado (S1-02)                     |
| Escolher entre vários agendamentos            | RF-001.24                                       | **Pendente**, depende da Q-02 do REQ-001 |
| Indicação visual de ambiente de teste         | RF-001.22                                       | **Pendente**, depende da Q-12 do REQ-001 |

### 3.3 Exibição pública (`/tv`, `/monitor`)

| ID        | Requisito                                                                                                                              | Prior. | Situação     | Verificação                           |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------------ | ------------------------------------- |
| RF-SIS-05 | Exibir os atendimentos `aguardando`, urgentes antes dos normais e, dentro de cada tipo, por ordem de chegada (RN-SIS-01).              | M      | Implementado | `useRealtimeQueue.test.tsx`, inspeção |
| RF-SIS-06 | A TV destaca a próxima chamada e lista até 7 urgentes e 10 normais, com o tempo de espera de cada um, atualizado a cada minuto.        | S      | Implementado | Inspeção (`src/app/tv/page.tsx`)      |
| RF-SIS-07 | As telas se atualizam em tempo real (Supabase Realtime). Como contingência, o monitor recarrega a fila a cada 10 s e a TV a cada 30 s. | M      | Implementado | Inspeção                              |
| RF-SIS-08 | A chegada de um novo paciente gera alerta sonoro. O monitor usa uma campainha diferente para chamada urgente.                          | S      | Implementado | Inspeção                              |
| RF-SIS-09 | As telas funcionam em tela cheia e mantêm a tela acesa.                                                                                | S      | Implementado | Inspeção                              |

### 3.4 Painel da equipe (`/adm`)

| ID        | Requisito                                                                                                                                                               | Prior. | Situação                | Verificação                            |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------------------- | -------------------------------------- |
| RF-SIS-10 | Exibir a fila ativa em tempo real e permitir finalizar um atendimento (`aguardando → finalizado`, com `finalizadoEm`).                                                  | M      | Implementado            | `autorizacao-painel.test.ts`, inspeção |
| RF-SIS-11 | Listar os atendimentos finalizados do turno atual e "fechar o turno", que arquiva esses atendimentos (`arquivadoTurno = true`) sem apagá-los.                           | M      | Implementado; ver NC-11 | `autorizacao-painel.test.ts`, inspeção |
| RF-SIS-12 | Consultar o histórico de atendimentos finalizados por data.                                                                                                             | S      | Implementado; ver NC-11 | `autorizacao-painel.test.ts`, inspeção |
| RF-SIS-13 | Mostrar notificações (sino) com contagem de não lidas, marcar uma ou todas como lidas e tocar som em novo paciente. Atualiza por Realtime e a cada 5 s com a aba ativa. | S      | Implementado            | Inspeção                               |

### 3.5 Gestão de usuários (somente `admin`)

| ID        | Requisito                                                                                                                                    | Prior. | Situação                                             | Verificação                  |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ---------------------------------------------------- | ---------------------------- |
| RF-SIS-14 | Cadastrar profissional com nome (≥ 3 caracteres), e-mail válido, CPF (11 dígitos) e senha (≥ 8 caracteres), pelo plugin Admin do BetterAuth. | M      | Implementado                                         | Inspeção                     |
| RF-SIS-15 | Listar, editar (nome, e-mail, papel) e remover usuários; alterar o papel entre `profissional` e `admin`.                                     | M      | Implementado; ver NC-13                              | `usuarios.test.ts`, inspeção |
| RF-SIS-16 | Um administrador não altera o próprio papel nem remove a própria conta.                                                                      | M      | Implementado: a identidade vem da sessão no servidor | `usuarios.test.ts`           |
| RF-SIS-17 | Somente `admin` acessa `/adm/usuarios`, `/adm/usuarios/novo` e `/adm/equipe`; os demais recebem 403.                                         | M      | Implementado nas páginas e nas ações                 | `usuarios.test.ts`, inspeção |

### 3.6 Autenticação e conta

| ID        | Requisito                                                                                                                                                                        | Prior. | Situação     | Verificação                               |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------------ | ----------------------------------------- |
| RF-SIS-18 | Login por e-mail e senha em `/adm/login`. Rotas de `/adm` exigem sessão; usuário autenticado que abre login ou recuperação de senha vai para `/adm`.                             | M      | Implementado | `proxy.test.ts`                           |
| RF-SIS-19 | Recuperação de senha: `/esqueci-a-senha` envia e-mail com link de uso único válido por 1 hora; `/redefinir-senha` define a nova senha. A resposta não revela se o e-mail existe. | M      | Implementado | `password-reset.test.ts`, `email.test.ts` |
| RF-SIS-20 | Após a troca de senha, enviar e-mail de confirmação. A falha nesse envio não impede a troca.                                                                                     | S      | Implementado | `adapter.test.ts`                         |
| RF-SIS-21 | URLs antigas `/painel/*` redirecionam para `/adm/*`.                                                                                                                             | C      | Implementado | `proxy.test.ts`                           |

---

## 4. Regras de negócio

| ID        | Regra                                                                                                                                                                                                 | Onde                            |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| RN-SIS-01 | Ordem da fila: chamadas `urgente` antes das `normal`; dentro de cada tipo, ordem de chegada (`criadoEm` crescente).                                                                                   | Server Actions e hooks Realtime |
| RN-SIS-02 | Ciclo de vida do atendimento: `aguardando → finalizado`. Não há outros estados nem reabertura.                                                                                                        | `src/types/index.ts`            |
| RN-SIS-03 | Turnos: manhã de 06:00 a 11:59, tarde de 12:00 a 17:59, noite de 18:00 a 05:59 do dia seguinte. As visões "do turno" consideram só o turno atual.                                                     | `src/lib/utils/turnos.ts`       |
| RN-SIS-04 | Fechar o turno arquiva os finalizados do turno (`arquivadoTurno = true`). Nada é apagado.                                                                                                             | `arquivarAtendimentosDoTurno`   |
| RN-SIS-05 | Pacientes não são usuários. O atendimento guarda só o nome informado (ou o nome completo vindo do CRM).                                                                                               | Modelo de dados                 |
| RN-SIS-06 | Todo novo atendimento gera uma notificação para cada usuário `profissional` e `admin`. Pelo totem de teste, quem não tem agendamento gera a notificação "Sem agendamento: falar com um profissional". | `src/server/fila.ts`            |
| RN-SIS-07 | Papéis válidos: `admin` e `profissional`. A comparação de papel ignora maiúsculas e minúsculas.                                                                                                       | Páginas e ações de admin        |
| RN-SIS-08 | Um atendimento vindo do CRM é único por consulta (`consultaHash` único).                                                                                                                              | ADR 0004                        |

As regras do check-in integrado (janela de ±1 h, registro único da chegada, textos vindos do CRM etc.) estão no REQ-001 (RN-001.1 a RN-001.9).

---

## 5. Requisitos de dados

### 5.1 Modelo lógico

```
User 1 ──── N Session        (BetterAuth)
User 1 ──── N Account        (BetterAuth; guarda o hash da senha)
User 1 ──── N Notificacao
Verification                 (tokens de redefinição de senha)
Atendimento                  (sem relação com User)
```

Tabelas no banco em minúsculas via `@@map`: `user`, `session`, `account`, `verification`, `notificacao`, `atendimento`. As migrations versionadas ficam em `prisma/migrations/` (5 até esta versão).

### 5.2 Dicionário de dados e classificação

Classificação: **DP** dado pessoal (LGPD art. 5º, I); **DPS** dado pessoal sensível (art. 5º, II); **Pseud.** dado pseudonimizado (art. 13, § 4º); **Público** visível sem autenticação; **Técnico**.

| Entidade.campo                                                     | Tipo               | Classificação                  | Finalidade                                             | Exposição                                                         |
| ------------------------------------------------------------------ | ------------------ | ------------------------------ | ------------------------------------------------------ | ----------------------------------------------------------------- |
| `atendimento.nomePaciente`                                         | texto              | DP, **Público**                | Chamar o paciente                                      | TV, monitor, painel e role `anon` (Realtime) enquanto aguarda     |
| `atendimento.tipoChamada`                                          | `normal`/`urgente` | DP (associado ao nome)         | Priorizar                                              | Público enquanto aguarda                                          |
| `atendimento.status`, `criadoEm`, `finalizadoEm`, `arquivadoTurno` | —                  | DP (associado ao nome)         | Operar a fila e o histórico                            | `criadoEm` público enquanto aguarda                               |
| `atendimento.consultaHash`                                         | SHA-256 hex        | Pseud.                         | Garantir um atendimento por consulta                   | Público enquanto aguarda (por isso só o hash, ADR 0004)           |
| `notificacao.mensagem`, `titulo`                                   | texto              | DP (contém o nome do paciente) | Avisar a equipe                                        | Só o usuário destinatário                                         |
| `user.name`, `user.email`                                          | texto              | DP (colaborador)               | Identificar e autenticar                               | Equipe                                                            |
| `user.cpf`                                                         | 11 dígitos         | DP (colaborador)               | Identificação funcional **[A confirmar a finalidade]** | Não vai para a sessão do navegador (`returned: false`); ver NC-13 |
| `user.role`, `banned`, `ban*`                                      | —                  | DP (colaborador)               | Autorização                                            | Admin                                                             |
| `session.ipAddress`, `userAgent`                                   | texto              | DP (colaborador)               | Segurança da sessão                                    | Ninguém pela interface                                            |
| `account.password`                                                 | hash               | Credencial                     | Autenticação                                           | Nunca                                                             |
| `verification.value`                                               | token              | Credencial                     | Redefinição de senha                                   | Nunca                                                             |

**Dados que trafegam e não são gravados** (RNF-001.5): telefone do paciente, `primeiro_nome`, `hora`, `profissional`, `procedimento` e `consulta_id` do CRM. O procedimento pode revelar condição de saúde (DPS): não é exibido, falado, gravado nem registrado em log. O `consulta_id` só circula cifrado entre localizar e confirmar (ADR 0003).

### 5.3 Retenção

| Dado                        | Retenção atual                             | Retenção pretendida                                                     |
| --------------------------- | ------------------------------------------ | ----------------------------------------------------------------------- |
| Atendimentos e notificações | Indefinida: arquivar não apaga             | **[A definir pela clínica]**: eliminar ou anonimizar após prazo (NC-04) |
| Sessões                     | Até 30 dias sem uso                        | Igual                                                                   |
| Tokens de redefinição       | 1 hora                                     | Igual                                                                   |
| Logs da aplicação           | Política da Vercel para o plano contratado | **[A confirmar]** (Q-SIS-05)                                            |

---

## 6. Interfaces externas

### 6.1 Interfaces de usuário

| Rota                                                 | Acesso                                     | Finalidade                         |
| ---------------------------------------------------- | ------------------------------------------ | ---------------------------------- |
| `/`                                                  | Público                                    | Redireciona para `/recepcao`       |
| `/recepcao`                                          | Público                                    | Totem de autoatendimento           |
| `/recepcao-crm`                                      | Flag ligada e tablet ativado; senão 404    | Totem de teste com check-in no CRM |
| `/recepcao-crm/ativar`                               | Flag ligada e chave configurada; senão 404 | Ativação do tablet                 |
| `/tv`, `/monitor`                                    | Público                                    | Fila da sala de espera             |
| `/adm/login`                                         | Só sem sessão                              | Login                              |
| `/adm`, `/adm/historico`                             | Sessão                                     | Fila ativa, turno e histórico      |
| `/adm/usuarios`, `/adm/usuarios/novo`, `/adm/equipe` | Sessão e papel `admin` (403 se não)        | Gestão de usuários e equipe        |
| `/esqueci-a-senha`, `/redefinir-senha`               | Só sem sessão                              | Recuperação de senha               |
| `/api/auth/*`                                        | —                                          | Endpoints do BetterAuth            |

### 6.2 Interfaces de software

| Sistema           | Protocolo e autenticação                                          | Uso                                                 | Falha                                                         |
| ----------------- | ----------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------- |
| Supabase Postgres | TCP/TLS; pooler 6543 em runtime, conexão direta 5432 em migration | Persistência via Prisma                             | Erros de ação; o totem mostra falha                           |
| Supabase Realtime | WebSocket; chave `anon` + RLS                                     | Mudanças em `atendimento` para TV, monitor e painel | Monitor e sino recarregam por intervalo                       |
| CRM da clínica    | HTTPS; header `x-api-key`; tempo-limite de 8 s                    | Localizar agendamento e confirmar chegada           | Erro técnico: "procure a recepção"; `/recepcao` não é afetado |
| Provedor SMTP     | SMTP com STARTTLS (587) ou TLS (465)                              | E-mails de senha                                    | Até 3 novas tentativas; depois, erro                          |
| Vercel Analytics  | Script da Vercel                                                  | Métricas de uso agregadas                           | Sem impacto funcional                                         |

O contrato do CRM, com a tabela de motivos, está em `src/lib/crm/contrato.ts` e no REQ-001.

---

## 7. Requisitos não funcionais (ISO/IEC 25010:2023)

Os RNF do check-in integrado (RNF-001.1 a .14) valem junto com os abaixo.

### 7.1 Adequação funcional

| ID         | Requisito                                                                                                            | Situação     |
| ---------- | -------------------------------------------------------------------------------------------------------------------- | ------------ |
| RNF-SIS-01 | Completude: cada RF da seção 3 tem ao menos um meio de verificação registrado (teste ou inspeção).                   | Implementado |
| RNF-SIS-02 | Correção: a ordem da fila (RN-SIS-01) é a mesma no painel, na TV e no monitor, inclusive depois de eventos Realtime. | Implementado |

### 7.2 Eficiência de desempenho

| ID         | Requisito                                                                                        | Situação                 |
| ---------- | ------------------------------------------------------------------------------------------------ | ------------------------ |
| RNF-SIS-03 | Um novo atendimento aparece na TV, no monitor e no painel em até 3 s (p95) depois de registrado. | Pendente de medição      |
| RNF-SIS-04 | Retorno visual de processamento em até 300 ms após o toque no totem.                             | Implementado (RNF-001.7) |
| RNF-SIS-05 | Consultas da fila usam o índice `(status, criadoEm)`.                                            | Implementado             |

### 7.3 Compatibilidade

| ID         | Requisito                                                                                                            | Situação                                                            |
| ---------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| RNF-SIS-06 | Coexistência: o totem de teste não altera o comportamento das demais interfaces (RF-001.15, RNF-001.12).             | Implementado (a suíte anterior ao totem de teste continua passando) |
| RNF-SIS-07 | Interoperabilidade: uma mudança no contrato do CRM se limita a `src/lib/crm/contrato.ts` e às fixtures (RNF-001.13). | Implementado                                                        |

### 7.4 Capacidade de interação (usabilidade e acessibilidade)

| ID         | Requisito                                                                                                                                                                                                            | Situação                                                             |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| RNF-SIS-08 | Conformidade com WCAG 2.2 nível AA e ABNT NBR 17225:2025 em todas as interfaces (LBI, art. 63).                                                                                                                      | **Não verificado** (NC-08)                                           |
| RNF-SIS-09 | Totens: alvos de toque de no mínimo 64 × 64 px, texto principal de no mínimo 24 px, mensagens de estado anunciadas a tecnologias assistivas (`aria-live`), conteúdo também falado por voz.                           | Implementado no totem de teste (RNF-001.10); `/recepcao` a verificar |
| RNF-SIS-10 | Idioma da página declarado (`lang="pt-BR"`).                                                                                                                                                                         | Implementado                                                         |
| RNF-SIS-11 | Retornos automáticos ao início (inatividade e após confirmação) são exceção de tempo essencial à privacidade do próximo paciente (WCAG 2.2.1). A duração é a dos specs: 10 s após confirmação e os tempos do UC-001. | Implementado                                                         |
| RNF-SIS-12 | Instalação física do totem com alcance e altura acessíveis, inclusive a pessoas em cadeira de rodas (ABNT NBR 9050).                                                                                                 | Responsabilidade da clínica                                          |
| RNF-SIS-13 | Nenhuma informação depende só de cor ou só de som. Urgente é indicado por texto, além da cor e da campainha.                                                                                                         | A verificar                                                          |

### 7.5 Confiabilidade

| ID         | Requisito                                                                                                                               | Situação                |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| RNF-SIS-14 | Tolerância a falhas: falha do CRM não afeta `/recepcao`, a fila nem as telas públicas (RNF-001.8).                                      | Implementado            |
| RNF-SIS-15 | Perda do Realtime não deixa a tela desatualizada indefinidamente: há recarga periódica na TV (30 s), no monitor (10 s) e no sino (5 s). | Implementado            |
| RNF-SIS-16 | Recuperabilidade: há backup do banco e o restauro foi testado, com RPO ≤ 24 h e RTO ≤ 4 h.                                              | **Pendente** (NC-10)    |
| RNF-SIS-17 | Idempotência: duplo toque ou nova confirmação não criam atendimento duplicado para a mesma consulta.                                    | Implementado (ADR 0004) |

### 7.6 Segurança

Referências: ISO/IEC 27002:2022 (controles 5.15 controle de acesso, 8.5 autenticação segura, 8.15 registro de eventos, 8.24 criptografia, 8.25 a 8.28 desenvolvimento seguro) e OWASP ASVS 5.0, nível 2.

| ID         | Requisito                                                                                                                                                                              | Situação                                                                                                                                                                 |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| RNF-SIS-18 | **Autorização no servidor em toda operação.** Toda Server Action exportada é um endpoint HTTP público: cada uma verifica sessão e papel, salvo as listadas como públicas na seção 8.4. | Implementado: `exigirEquipe` (`src/server/sessao.ts`) nas ações da fila e do histórico, `exigirAdmin` nas de usuários (`autorizacao-painel.test.ts`, `usuarios.test.ts`) |
| RNF-SIS-19 | A identidade do usuário vem sempre da sessão no servidor, nunca de parâmetro enviado pelo navegador.                                                                                   | Implementado (`usuarios.test.ts`)                                                                                                                                        |
| RNF-SIS-20 | Sessão em cookie `HttpOnly`, `Secure` em produção e `SameSite=Lax`; expira após 30 dias sem uso e é renovada a cada 1 h de atividade.                                                  | Implementado                                                                                                                                                             |
| RNF-SIS-21 | Senhas guardadas só como hash (BetterAuth); mínimo de 8 caracteres. Alvo: 12 caracteres e bloqueio de senhas vazadas (ASVS V6).                                                        | Parcial                                                                                                                                                                  |
| RNF-SIS-22 | Limite de tentativas: login e recuperação de senha com limitação de taxa; busca no totem de teste com até 10 por minuto por dispositivo; entrada pública na fila com limite.           | Parcial: login usa o padrão do BetterAuth, sem configuração explícita; a entrada na fila aceita até 30 por minuto por IP, por instância do servidor (S2-01)              |
| RNF-SIS-23 | Segredos (`BETTER_AUTH_SECRET`, `CRM_API_KEY`, `CRM_CHECKIN_ACCESS_KEY`, `SMTP_PASS`, URLs do banco) só em variáveis de ambiente do servidor; nunca em código, log ou `NEXT_PUBLIC_*`. | Implementado para o CRM (`isolamento.test.ts`) e a autenticação; senha padrão do seed no código (NC-06)                                                                  |
| RNF-SIS-24 | Cabeçalhos de segurança HTTP: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` e `frame-ancestors`.           | **Pendente** (NC-05)                                                                                                                                                     |
| RNF-SIS-25 | A chave pública do Supabase só lê os atendimentos aguardando; nenhuma escrita é permitida a `anon` ou `authenticated` (`operacao/rls-supabase.md`).                                    | **[A confirmar em produção]**                                                                                                                                            |
| RNF-SIS-26 | Registro de eventos de segurança (login, falha de login, troca de senha e de papel, remoção de usuário) com data, usuário e origem, sem senha nem token.                               | Pendente                                                                                                                                                                 |
| RNF-SIS-27 | Dependências sem vulnerabilidade conhecida de severidade alta ou crítica (`pnpm audit` na CI).                                                                                         | **Não conforme** (NC-14); o passo `pnpm audit` na CI entra depois da correção (backlog)                                                                                  |

### 7.7 Manutenibilidade

| ID         | Requisito                                                                                                                 | Situação                                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| RNF-SIS-28 | `pnpm lint`, `pnpm type-check` e `pnpm test run` passam sem erro em toda PR, como verificação obrigatória antes do merge. | Implementado: job `verificar` em `.github/workflows/ci.yml` (também roda `pnpm build`), exigido pelo ruleset `main` (ADR 0005) |
| RNF-SIS-29 | Validação de entrada com schemas Zod compartilhados entre formulário e servidor.                                          | Implementado                                                                                                                   |
| RNF-SIS-30 | Decisões de arquitetura registradas em ADR; mudança de comportamento só com spec e teste (fluxo da seção 10.4).           | Implementado desde a S1                                                                                                        |

### 7.8 Flexibilidade

| ID         | Requisito                                                                                                                     | Situação     |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------ |
| RNF-SIS-31 | O sistema sobe só com as variáveis obrigatórias; módulos opcionais (CRM, e-mail) ficam indisponíveis sem derrubar o restante. | Implementado |
| RNF-SIS-32 | O totem roda no mesmo tablet e navegador do totem atual (RNF-001.14).                                                         | Implementado |

### 7.9 Proteção contra danos (_safety_)

| ID         | Requisito                                                                                                                                                                                                     | Situação                                                                            |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| RNF-SIS-33 | Falha do sistema não pode impedir o atendimento: em erro, o totem orienta o paciente a procurar a recepção (RN-001.5), e a equipe consegue operar sem o sistema.                                              | Implementado no totem de teste; procedimento manual **[A confirmar com a clínica]** |
| RNF-SIS-34 | Chamada urgente não substitui triagem clínica: o totem orienta o paciente e avisa a equipe, mas a avaliação de urgência é da equipe. A orientação de procurar a recepção em emergência fica visível no totem. | **[A confirmar com a clínica]**                                                     |

---

## 8. Arquitetura (ISO/IEC/IEEE 42010)

### 8.1 Partes interessadas e preocupações

| Parte interessada      | Preocupações principais                                      | Visões      |
| ---------------------- | ------------------------------------------------------------ | ----------- |
| Clínica (controladora) | Continuidade do atendimento, privacidade, conformidade legal | 8.2, 8.5, 9 |
| Equipe da recepção     | Fila correta e atualizada, notificações                      | 8.2, 8.3    |
| Desenvolvimento        | Manutenibilidade, testes, isolamento do CRM                  | 8.2, 8.4    |
| Encarregado (DPO)      | Fluxos de dados pessoais, exposição pública, retenção        | 8.3, 5, 9   |

### 8.2 Visão de componentes

```
src/
├── app/                      Rotas (App Router): páginas, layouts, handler /api/auth
├── proxy.ts                  Autenticação por rota (/adm, /painel, recuperação de senha)
├── server/actions/           Server Actions: atendimento, histórico, notificações, usuários, check-in CRM
├── server/fila.ts            Entrada na fila depois do check-in (server-only, não é Server Action)
├── lib/auth.ts               BetterAuth (server-only)       · lib/auth-client.ts  cliente
├── lib/crm/                  Contrato, cliente HTTP, acesso do tablet, limitador, comprovante, logs
├── lib/email/                SMTP, templates, adaptador do BetterAuth
├── lib/supabase-client.ts    Cliente Supabase do navegador (só Realtime)
├── hooks/                    Realtime da fila (equipe e pública), notificações, sons, voz
├── components/               ui/ (shadcn), common/, dashboard/, painel/, tablet/ (+ checkin/)
└── types/index.ts            Constantes de domínio e schemas Zod
```

Princípios: leituras e gravações só no servidor; código que fala com o CRM ou guarda segredo é `server-only`; o contrato externo fica em um único módulo; o domínio usa constantes, não enums de banco.

### 8.3 Visão de fluxo de dados

1. **Entrada na fila:** totem → Server Action → Prisma `INSERT atendimento` + `INSERT notificacao` (um por profissional).
2. **Propagação:** Postgres → Supabase Realtime (`postgres_changes`) → navegadores da TV, do monitor e do painel → cache do TanStack Query, atualizado de forma otimista e depois recarregado.
3. **Check-in integrado:** totem de teste → Server Action → CRM `localizar` → comprovante cifrado ao navegador (ADR 0003) → Server Action → CRM `confirmar` → `server/fila.ts` com `consultaHash` (ADR 0004).
4. **Recuperação de senha:** navegador → BetterAuth → token em `verification` → SMTP.

### 8.4 Superfícies públicas (sem sessão)

Por desenho, só estas operações são públicas. Qualquer outra Server Action exportada sem verificação de sessão é não conformidade.

| Operação                                | Justificativa                | Proteção                                                                          |
| --------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------- |
| `registrarEEntrarNaFila`                | Totem sem login              | Nome de 2 a 60 caracteres, tipo de chamada validado, 30 por minuto por IP (S2-01) |
| `obterFilaPublica`                      | TV e monitor sem login       | Só atendimentos aguardando, campos mínimos                                        |
| Ações do check-in (`checkin-crm.ts`)    | Totem de teste sem login     | Flag, cookie assinado do dispositivo, limite de taxa                              |
| Realtime de `atendimento` (role `anon`) | TV e monitor                 | RLS: só `status = 'aguardando'`                                                   |
| `/api/auth/*`                           | Login e recuperação de senha | BetterAuth                                                                        |

### 8.5 Visão de implantação

| Elemento         | Onde                                           | Configuração                                    |
| ---------------- | ---------------------------------------------- | ----------------------------------------------- |
| Aplicação        | Vercel; produção na `main`, preview por branch | `pnpm build`; sem `vercel.json`                 |
| Banco e Realtime | Supabase (região **[A confirmar]**)            | Migrations manuais com `prisma migrate deploy`  |
| Segredos         | Variáveis do projeto na Vercel                 | Modelo em `.env.example`                        |
| Dispositivos     | Tablets, TV e monitor na clínica               | Tela cheia; tablets do teste ativados por chave |

Guia: `operacao/guia-desenvolvimento-e-implantacao.md`.

### 8.6 Decisões de arquitetura

| ADR  | Decisão                                                                                                                                          |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0001 | Autorização do totem de teste por chave de ativação e cookie assinado, verificada na página e nas ações, não no proxy                            |
| 0002 | Sem nova tentativa automática na localização do CRM                                                                                              |
| 0003 | Comprovante cifrado do agendamento entre localizar e confirmar                                                                                   |
| 0004 | Vínculo do atendimento com a consulta por `consultaHash` (SHA-256), nunca o id puro                                                              |
| 0005 | CI obrigatório no GitHub Actions (lint, tipos, testes e build) antes do merge, com variáveis fictícias no build e actions fixadas por SHA        |
| 0006 | Merge na `main` sem aprovação humana; revisão independente pelo `/nos-core:review`; bypass de admin só para emergência (substitui 0005 em parte) |

---

## 9. Conformidade legal e regulatória

### 9.1 Proteção de dados pessoais (LGPD)

**Papéis.** A clínica é **controladora** (art. 5º, VI). A equipe de desenvolvimento, quando opera o sistema em nome da clínica, é **operadora** (art. 5º, VII). Vercel, Supabase e o provedor SMTP são suboperadores. O fornecedor do CRM é operador da clínica em relação aos dados do CRM. As obrigações entre as partes devem constar de contrato (art. 39) **[A confirmar]**.

**Inventário de tratamentos** (base do registro de operações, art. 37):

| Tratamento           | Titulares     | Dados                                                                   | Finalidade                       | Base legal (art. 7º / 11)                                                                                       | Compartilhamento                             |
| -------------------- | ------------- | ----------------------------------------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Fila de atendimento  | Pacientes     | Nome, tipo de chamada, horários                                         | Organizar e chamar o atendimento | **[A definir pela clínica]**; candidatas: execução de contrato (art. 7º, V) ou legítimo interesse (art. 7º, IX) | Exibição na sala de espera; Supabase, Vercel |
| Check-in integrado   | Pacientes     | Telefone, nome, horário e profissional (transitórios); hash da consulta | Confirmar a chegada no CRM       | **[A definir pela clínica]**                                                                                    | CRM, Supabase, Vercel                        |
| Contas da equipe     | Colaboradores | Nome, e-mail, CPF, IP e navegador da sessão                             | Acesso e segurança               | Execução de contrato de trabalho; legítimo interesse para os registros de segurança                             | Supabase, Vercel, SMTP                       |
| Recuperação de senha | Colaboradores | E-mail, nome, token                                                     | Recuperar acesso                 | Execução de contrato                                                                                            | Provedor SMTP                                |

**Princípios (art. 6º) e como o sistema os atende**

| Princípio                 | Medida no sistema                                                                          | Lacuna                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| Finalidade e adequação    | Paciente não é usuário; o atendimento guarda só o nome                                     | Finalidade do CPF da equipe a confirmar                         |
| Necessidade (minimização) | Dados do CRM não são gravados; procedimento nunca exibido; só o hash da consulta é gravado | Nome completo exibido em público (R-02); e-mails em log (NC-07) |
| Transparência             | —                                                                                          | Sem aviso de privacidade nos totens (NC-09)                     |
| Segurança e prevenção     | Seção 7.6                                                                                  | NC-05; CPF devolvido ao navegador (NC-13)                       |
| Responsabilização         | Este documento, ADRs, logs técnicos do CRM                                                 | Sem registro de eventos de segurança (RNF-SIS-26)               |

**Dados sensíveis.** O sistema não grava dado de saúde. Ainda assim, a presença de uma pessoa na fila de uma clínica pode permitir inferir informação de saúde, e a chamada "urgente" ao lado do nome reforça essa inferência. Isso pesa na decisão sobre a exibição pública (R-02) e na avaliação de impacto (art. 38), que a clínica pode exigir **[A confirmar]**.

**Direitos dos titulares (art. 18).** Não há fluxo automatizado. O atendimento é manual, pela clínica: localizar os registros pelo nome e pela data no banco. A eliminação depende da política de retenção (NC-04).

**Incidentes (art. 48 e Resolução CD/ANPD nº 15/2024).** Incidente com risco ou dano relevante deve ser comunicado à ANPD e aos titulares no prazo da resolução (3 dias úteis; em dobro para agente de pequeno porte, conforme a Resolução nº 2/2022). Responsável pela comunicação: a clínica. A equipe de desenvolvimento avisa a clínica assim que souber. As não conformidades NC-01 e NC-02, resolvidas em 2026-12-01, permitiam acesso indevido a dados pessoais desde a primeira versão; cabe à clínica avaliar se houve acesso indevido nesse período e se ele exige comunicação.

**Transferência internacional (arts. 33 a 36 e Resolução CD/ANPD nº 19/2024).** Se o projeto Supabase ou as funções da Vercel estiverem fora do Brasil, há transferência internacional e ela precisa de um mecanismo válido, como as cláusulas-padrão contratuais **[A confirmar as regiões]**.

### 9.2 Acessibilidade

- **LBI (Lei nº 13.146/2015), art. 63:** acessibilidade obrigatória nas aplicações web mantidas por empresas. Critério adotado: WCAG 2.2 AA e ABNT NBR 17225:2025 (RNF-SIS-08).
- **Totem:** voz, alvos grandes e entrada por teclado numérico próprio já atendem parte dos critérios. A instalação física segue a NBR 9050 (RNF-SIS-12).
- **TV e monitor:** o aviso sonoro é acompanhado de mudança visual; nenhuma informação depende só de som (RNF-SIS-13).
- **Verificação:** auditoria automatizada (axe) e manual com leitor de tela, prevista no card de e2e do backlog (NC-08).

### 9.3 Atendimento prioritário

A Lei nº 10.048/2000 garante atendimento prioritário a pessoas com deficiência, pessoas com transtorno do espectro autista, idosos com 60 anos ou mais, gestantes, lactantes, pessoas com criança de colo, obesos, pessoas com mobilidade reduzida e doadores de sangue. O Estatuto da Pessoa Idosa dá prioridade especial aos maiores de 80 anos. A fila do sistema tem só `normal` e `urgente`. Hoje a prioridade legal é aplicada pela equipe da recepção, fora do sistema. Se a clínica quiser que o sistema a represente, isso vira requisito novo (Q-SIS-03).

### 9.4 Registros de acesso

O Marco Civil da Internet (art. 15) exige guarda de registros de acesso a aplicações por 6 meses, para provedores de aplicação constituídos como pessoa jurídica com fins econômicos. A aplicabilidade a um sistema interno de clínica, e o local de guarda (os logs da Vercel têm retenção curta), devem ser avaliados pela clínica (Q-SIS-05).

### 9.5 Normas de saúde

O sistema não é prontuário eletrônico e não guarda dado clínico. Por isso não está sujeito às exigências de prontuário (Lei nº 13.787/2018 e normas do CFM sobre prontuário). Se algum dia passar a guardar procedimento, queixa ou dado clínico, essa avaliação precisa ser refeita antes da implementação.

---

## 10. Verificação e validação (ISO/IEC/IEEE 29119)

### 10.1 Estratégia

| Nível                   | Ferramenta                                                 | Alvo                                                                              | Situação                |
| ----------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------- |
| Unidade                 | Vitest                                                     | Regras puras: contrato do CRM, turnos, limitador, comprovante, hash               | Em uso                  |
| Componente e integração | Vitest + Testing Library + jsdom; Prisma simulado          | Fluxos do totem, Server Actions, proxy, hooks Realtime                            | Em uso                  |
| Aceitação               | Cenários Gherkin das specs, automatizados nos testes acima | Critérios de aceitação de cada card                                               | Em uso desde a S1       |
| Ponta a ponta           | Playwright                                                 | Caminhos felizes do `/recepcao`, da TV e do `/recepcao-crm` com CRM simulado; axe | **Pendente** (backlog)  |
| Qualidade web           | Lighthouse CI                                              | Desempenho e acessibilidade das rotas públicas                                    | **Pendente** (backlog)  |
| Integração contínua     | GitHub Actions (`.github/workflows/ci.yml`)                | Lint, tipos, testes e build em toda PR; check obrigatório antes do merge          | Em uso desde 2026-12-01 |
| Homologação             | Teste com a clínica e registros de teste do CRM            | UC-003; RNF-001.11 (9 de 10 concluem sem ajuda em até 60 s)                       | Em andamento            |

### 10.2 Técnicas de projeto de teste

Partição de equivalência, valor limite, tabela de decisão (status HTTP × corpo da resposta do CRM), transição de estado (fluxo do totem) e casos negativos e de segurança (acesso sem cookie, limite de tentativas, comprovante adulterado ou vencido). Os testes nascem falhando, antes da implementação (TDD).

### 10.3 Situação em 2026-11-30

- 23 arquivos de teste, **490 testes, todos passando** (`pnpm test run`).
- Cobertura concentrada no check-in integrado, no proxy, nas ações da fila e no módulo de e-mail. Desde 2026-12-01, a autorização das ações do painel e da gestão de usuários tem testes (`autorizacao-painel.test.ts`, `usuarios.test.ts`); as telas do painel, da TV, do monitor e da gestão de usuários continuam sem testes automatizados.
- Desde 2026-12-01, a CI (GitHub Actions, ADR 0005) roda lint, tipos, testes e build em toda PR e bloqueia o merge se algum falhar. Ainda faltam e2e e auditoria de acessibilidade (NC-08).

### 10.4 Processo de desenvolvimento e gestão de configuração (ISO/IEC/IEEE 12207)

| Processo                | Prática                                                                                                                                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Definição de requisitos | REQ → UC → spec com cenários Gherkin (`docs/`)                                                                                                                                                                      |
| Decisão de arquitetura  | ADR em `docs/adr/`                                                                                                                                                                                                  |
| Implementação           | TDD por card; PR com até 20 arquivos                                                                                                                                                                                |
| Verificação             | Auditoria de testes; revisão independente antes do merge (`/nos-core:review`, ADR 0006); lint, tipos, testes e build na CI, obrigatórios para o merge (ADR 0005)                                                    |
| Gestão de configuração  | Git com `main` protegida por ruleset (PR obrigatória, só squash, check `verificar`, sem aprovação humana: ADR 0006); Conventional Commits (commitlint); versões fixadas em `pnpm-lock.yaml`; migrations versionadas |
| Implantação             | Vercel; migrations aplicadas manualmente (`operacao/guia-desenvolvimento-e-implantacao.md`)                                                                                                                         |
| Gestão de backlog       | `docs/specs/backlog.md`: todo item tem origem e destino                                                                                                                                                             |

### 10.5 Critérios de aceite de uma entrega

1. Todos os cenários da spec do card têm teste automatizado e passam.
2. `pnpm lint`, `pnpm type-check` e `pnpm test run` sem erro.
3. Revisão sem achado bloqueante.
4. Nenhuma nova operação pública fora da seção 8.4. Nenhuma coluna nova em `atendimento` sem avaliar a exposição pela RLS.
5. Documentação atualizada: spec, ADR quando houver decisão, este documento quando mudar requisito, rota, dado ou integração.

---

## 11. Não conformidades e riscos conhecidos

Severidade pela combinação de impacto e facilidade de exploração, no espírito da classificação do OWASP. Cada item deve virar card ou ser aceito formalmente pela clínica, com justificativa.

### 11.1 Não conformidades

| ID    | Severidade  | Descrição                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Requisitos violados                                  | Ação recomendada                                                                                                        |
| ----- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| NC-01 | **Crítica** | **Resolvida em 2026-12-01 (PR #16).** Em `src/server/actions/usuarios.ts`, `alterarPermissaoProfissional` e `removerUsuario` não verificavam sessão e confiavam no `usuarioLogadoId` enviado pelo navegador; `obterUsuarios`, `listarProfissionais` (que devolve o CPF) e `obterPacientes` não verificavam sessão. Agora toda ação chama `exigirAdmin`, a identidade vem da sessão, o papel é validado e `obterPacientes` foi removida. O CPF ainda é devolvido a admins (NC-13).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | RNF-SIS-18, RNF-SIS-19, RF-SIS-15 a 17; LGPD art. 46 | Pendente com a clínica: avaliar se houve acesso indevido antes da correção (art. 48)                                    |
| NC-02 | **Alta**    | **Resolvida em 2026-12-01 (PR #17).** `finalizarAtendimento`, `obterFilaAtiva`, `obterAtendimentosDoDia`, `arquivarAtendimentosDoTurno`, `obterResumoAtendimento` e `obterHistoricoDoDia` rodavam sem sessão. Agora chamam `exigirEquipe` (`admin` ou `profissional`; outros papéis são recusados), e `finalizarAtendimentoPublico` foi removida.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | RNF-SIS-18; LGPD art. 46                             | —                                                                                                                       |
| NC-03 | Média       | `registrarEEntrarNaFila` é pública, sem limite de taxa, sem autorização de dispositivo e sem tamanho máximo do nome. Permite inundar a fila e as notificações e exibir texto arbitrário na TV. **Parcial (S2-01):** nome limitado a 60 caracteres, tipo de chamada validado no servidor e até 30 entradas por minuto por IP, contadas por instância do servidor. Faltam autorização de dispositivo, limite compartilhado entre instâncias e filtro de conteúdo (backlog).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | RNF-SIS-22                                           | Tamanho máximo, limite por origem e filtro de conteúdo                                                                  |
| NC-04 | Média       | Sem política de retenção: atendimentos e notificações com nomes de pacientes são guardados indefinidamente.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | LGPD arts. 15 e 16                                   | Prazo definido pela clínica e rotina de eliminação ou anonimização                                                      |
| NC-05 | Média       | A aplicação não define cabeçalhos de segurança HTTP (`next.config.ts` não tem `headers()`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | RNF-SIS-24                                           | Configurar CSP, HSTS, `frame-ancestors`, `Referrer-Policy`, `Permissions-Policy` e `nosniff`                            |
| NC-06 | Média       | `prisma/seed.ts` cria o admin inicial com senha fixa no código e a imprime no console.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | RNF-SIS-23                                           | Gerar senha aleatória ou exigir redefinição no primeiro acesso; confirmar que a senha padrão não está ativa em produção |
| NC-07 | Baixa       | Dados pessoais em logs: e-mails em `src/lib/email/service.ts`, `adapter.ts` e `server/actions/password-reset.ts`; lista de usuários em `UsersList.tsx`; ~~payload do Realtime (nome, `consultaHash`) no console do navegador~~ — **resolvido em 2026-12-08 (S2-02)**: `useRealtimeQueue`, `useRealtimeQueuePublic` e `useNotificationListener` só registram o tipo do evento e o status do canal.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | LGPD art. 6º, III                                    | Registrar só identificadores; retirar logs de depuração                                                                 |
| NC-08 | Média       | **Parcial desde 2026-12-01:** a CI existe (ADR 0005). Faltam testes ponta a ponta e auditoria de acessibilidade. Telas do painel, da TV, do monitor e da gestão de usuários sem testes automatizados.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | RNF-SIS-08, RNF-SIS-28                               | Cards de e2e e Lighthouse do backlog                                                                                    |
| NC-09 | Média       | Sem aviso de privacidade (transparência) nos totens, na TV e no login, e sem indicação do canal do encarregado.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | LGPD arts. 6º, VI, 9º e 41                           | Texto curto no totem e link para a política da clínica                                                                  |
| NC-10 | Média       | Backup e restauro não documentados nem testados. O arquivo `backup_20260414_165211.sql`, na raiz, está vazio.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | RNF-SIS-16                                           | Confirmar o plano de backup do Supabase, testar um restauro e remover o arquivo vazio                                   |
| NC-11 | Média       | Turnos e histórico usam o fuso do servidor (`getHours()`, `startOfDay`). As funções da Vercel rodam em UTC, salvo configuração. Se for o caso, o turno da manhã seria calculado como 03:00 a 08:59 no horário de Brasília. **[A confirmar no ambiente de produção]**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | RN-SIS-03, RF-SIS-11, RF-SIS-12                      | Calcular os turnos explicitamente em America/Sao_Paulo e cobrir com teste                                               |
| NC-12 | Baixa       | Papel padrão inconsistente: `auth.ts` usa `defaultRole: "paciente"`, o schema usa `"profissional"` e o papel `paciente` não existe mais (RN-SIS-07).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | RN-SIS-07                                            | Unificar em `profissional` e remover `obterPacientes`                                                                   |
| NC-13 | Baixa       | `listarProfissionais` e `atualizarUsuarioAdmin` (`src/server/actions/usuarios.ts`) devolvem o CPF ao navegador, e `TeamList.tsx` o exibe na tela da equipe. Só admins acessam, mas o dado não é necessário para gerir usuários.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | LGPD art. 6º, III (necessidade)                      | Tirar `cpf` dos `select` e da tela; decidir com Q-SIS-04 se o CPF continua a ser coletado                               |
| NC-14 | Alta        | `pnpm audit` em 2026-12-01: 11 vulnerabilidades críticas e 93 altas, entre elas execução remota de código sem autenticação no `next` 16.1.6 (otimização de imagens com SVG/AVIF e `use cache`). O hotfix de 2026-12-01 atualizou `next` para 16.4.6 (nenhum alerta restante) e `better-auth` para 1.6.35; restam 6 críticas e 66 altas no `pnpm audit` completo. Do `better-auth` sobravam só alertas corrigidos na 1.7.7 ou superior (OAuth Proxy, OAuth state como magic link, login por dispositivo), de recursos que o sistema não usa. O card de dependências de produção (2026-12-01) levou `nodemailer` a 10.6.2, `@supabase/supabase-js` a 2.120.0 (o `realtime-js` deixou de usar `ws`; exige Node 22 ou superior, e a Vercel e a CI usam Node 24), `defu` a 6.1.7 e moveu o `shadcn` para `devDependencies`; o `pnpm audit --prod` (só dependências de produção) passou de 6 críticas e 56 altas para 4 e 28. Risco aceito até o card do Prisma 7: `effect` e `deepmerge-ts`, fixados pelo `@prisma/config` 6.x, e `browserslist`, do `next`, rodam só no build e no CLI, com entrada vinda da configuração do projeto. O card de dependências de desenvolvimento (2026-12-02) levou `vitest` e `@vitest/coverage-v8` a 4.1.12 (sem `tinypool`), `shadcn` a 4.23.1, `vite` a 7.3.8 e atualizou as indiretas de desenvolvimento dentro das faixas; o `pnpm audit` completo, que estava em 6 críticas e 61 altas depois do card de produção (eram 66 altas antes dele), passou para 1 crítica e 7 altas. Ficaram de fora `eslint` (9.39.4) e `@commitlint/cli` (19.8.1): só sustentam 1 alerta moderado (`@humanfs/node`, via `eslint`), sem crítica nem alta; risco aceito, com atualização junto ao card do `pnpm audit` na CI. O card do `better-auth` (2026-12-06) levou `better-auth` a 1.7.29. O `Account.issuer` só existiu da 1.7.0 à 1.7.2 e não é necessário, mas a 1.7 confere o `schema.prisma` em tempo de execução e responde 500 em toda rota de autenticação se faltar uma coluna declarada: por isso entrou `session.impersonatedBy`, do plugin `admin` (migration `20261206120000_add_session_impersonated_by`, aplicada antes do deploy). `src/lib/auth.schema.test.ts` reproduz essa verificação com o `prismaAdapter` real e compara o schema esperado pelo BetterAuth com o `schema.prisma`. O `pnpm audit` completo passou para 0 críticas e 5 altas. Restam só `effect` e `deepmerge-ts` (card do Prisma 7) e `zod` por dois caminhos: o direto, 3.25.76, sai no card da migração para o `zod` 4; o do `shadcn` (4.3.6, só de desenvolvimento) não é resolvido por esse card e sai quando o `shadcn` passar a exigir `zod` 4.6.6 ou superior. | RNF-SIS-27; LGPD art. 46                             | Cards do backlog: `zod` 4, Prisma 7; por último, `pnpm audit` na CI                                                     |

### 11.2 Riscos

| ID   | Risco                                                                                        | Probab. | Impacto | Tratamento                                                                                |
| ---- | -------------------------------------------------------------------------------------------- | ------- | ------- | ----------------------------------------------------------------------------------------- |
| R-01 | Telefone de paciente real usado no teste marca presença real no CRM (UC-003 E5)              | Média   | Médio   | Orientação ao responsável pelo teste; correção no CRM pela clínica                        |
| R-02 | Exibir o nome completo na sala de espera expõe a presença do paciente na clínica a terceiros | Alta    | Médio   | Decisão da clínica: nome completo, primeiro nome com inicial ou senha numérica (Q-SIS-01) |
| R-03 | Indisponibilidade do CRM durante o expediente                                                | Média   | Baixo   | Totem oficial independe do CRM; mensagem "procure a recepção"                             |
| R-04 | Chave de ativação dos tablets vazada                                                         | Baixa   | Médio   | Trocar `CRM_CHECKIN_ACCESS_KEY`, o que desautoriza todos os tablets                       |
| R-05 | Limite de taxa em memória é por instância: com várias instâncias, o limite efetivo é maior   | Média   | Baixo   | Aceito durante o teste; armazenamento compartilhado se o totem integrado for promovido    |
| R-06 | Coluna nova em `atendimento` vira pública pela RLS sem ninguém notar                         | Média   | Alto    | Critério de aceite 4 (seção 10.5) e aviso em `operacao/rls-supabase.md`                   |

---

## 12. Rastreabilidade

### 12.1 Requisitos de base

| Requisito      | Código principal                                                                                                                                                               | Verificação                                           |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| RF-SIS-01 a 04 | `src/app/recepcao/`, `components/tablet/`, `server/actions/atendimento.ts`                                                                                                     | `atendimento.test.ts`, `BotAvatar.test.tsx`, inspeção |
| RF-SIS-05 a 09 | `src/app/tv/`, `src/app/monitor/`, `hooks/useRealtimeQueuePublic.ts`                                                                                                           | `useRealtimeQueue.test.tsx`, inspeção                 |
| RF-SIS-10 a 13 | `src/app/adm/`, `components/dashboard/`, `components/painel/`, `hooks/useRealtimeQueue.ts`, `server/actions/atendimento.ts`, `server/actions/historico.ts`, `server/sessao.ts` | `autorizacao-painel.test.ts`, inspeção                |
| RF-SIS-14 a 17 | `src/app/adm/usuarios/`, `src/app/adm/equipe/`, `server/actions/usuarios.ts`                                                                                                   | `usuarios.test.ts`, inspeção                          |
| RF-SIS-18 a 21 | `src/proxy.ts`, `src/lib/auth.ts`, `src/lib/email/`, `src/app/(auth)/`                                                                                                         | `proxy.test.ts`, testes de `src/lib/email/`           |

### 12.2 Check-in integrado

| Caso de uso | Specs (`docs/specs/S1/`)   | Principais testes                                                                                                                                                                                                                                    |
| ----------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UC-001      | 01, 02, 03, 04             | `contrato.test.ts`, `client.test.ts`, `telefone.test.ts`, `mensagens.test.ts`, `log.test.ts`, `acesso.test.ts`, `limitador.test.ts`, `KioskCheckinFlow.test.tsx`, `recepcao-crm/page.test.tsx`, `ativar/page.test.tsx`, `AtivacaoTotemForm.test.tsx` |
| UC-002      | 05, 06                     | `checkin-crm.test.ts`, `comprovante.test.ts`, `fila.test.ts`, `KioskCheckinFlow.test.tsx`                                                                                                                                                            |
| UC-003      | (parte em 01, 02, 04 e 06) | `isolamento.test.ts`, `config.test.ts`                                                                                                                                                                                                               |

---

## 13. Questões em aberto

As do check-in integrado estão no REQ-001 (Q-02, Q-04, Q-05, Q-11 a Q-16). Questões de base:

| ID       | Questão                                                                                                            | Responsável               |
| -------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------- |
| Q-SIS-01 | Como identificar o paciente na TV e no monitor: nome completo, primeiro nome com inicial ou senha? (R-02)          | Clínica                   |
| Q-SIS-02 | Base legal de cada tratamento, prazo de retenção dos atendimentos e canal do encarregado (seção 9.1, NC-04, NC-09) | Clínica (encarregado)     |
| Q-SIS-03 | O sistema deve representar o atendimento prioritário legal na fila? (seção 9.3)                                    | Clínica                   |
| Q-SIS-04 | Para que serve o CPF dos profissionais? Se não houver finalidade, ele deve deixar de ser coletado (NC-13).         | Clínica                   |
| Q-SIS-05 | Guarda de registros de acesso: o Marco Civil se aplica? Por quanto tempo e onde guardar os logs?                   | Clínica (jurídico)        |
| Q-SIS-06 | Regiões do Supabase e da Vercel, e contratos de tratamento com operadores e suboperadores                          | Clínica e desenvolvimento |
| Q-SIS-07 | Metas de disponibilidade, RPO e RTO (RNF-SIS-16) e procedimento de contingência da recepção sem o sistema          | Clínica                   |

---

## 14. Glossário

| Termo                          | Definição                                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| Atendimento                    | Registro de um paciente na fila, do registro até a finalização                                                |
| Chamada normal / urgente       | Tipo do atendimento. Urgente aparece antes na fila e gera notificação de urgência                             |
| Turno                          | Faixa de horário (manhã, tarde, noite) que delimita as visões do painel                                       |
| Arquivar turno                 | Marcar os finalizados do turno com `arquivadoTurno = true`, sem apagar                                        |
| Totem                          | Tablet de autoatendimento na recepção                                                                         |
| Totem de teste                 | Versão do totem integrada ao CRM, em `/recepcao-crm`, restrita a tablets ativados                             |
| CRM                            | Sistema da clínica que guarda pacientes e agendamentos                                                        |
| Check-in                       | Localizar o agendamento e confirmar a chegada no CRM                                                          |
| `consulta_id` / `consultaHash` | Identificador da consulta no CRM / seu hash SHA-256 gravado no atendimento                                    |
| Server Action                  | Função do servidor chamável pelo navegador (Next.js). Toda Server Action exportada é um endpoint HTTP público |
| RLS                            | _Row Level Security_: políticas do PostgreSQL que limitam quais linhas cada papel do banco lê ou altera       |
| Realtime                       | Serviço do Supabase que envia ao navegador as mudanças da tabela por WebSocket                                |
| Controlador / Operador         | Papéis da LGPD: quem decide sobre o tratamento / quem trata em nome do controlador                            |
| Encarregado (DPO)              | Canal entre controlador, titulares e ANPD (LGPD, art. 41)                                                     |
| ADR                            | _Architecture Decision Record_: registro de uma decisão de arquitetura e de suas alternativas                 |
| MoSCoW                         | Priorização em _Must_, _Should_, _Could_, _Won't_                                                             |
| RPO / RTO                      | Perda máxima de dados aceitável / tempo máximo para restabelecer o serviço                                    |
