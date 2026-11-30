# Operação · E-mail (SMTP)

**Parte de:** [Especificação do Sistema](../especificacao-do-sistema.md), seções 3.6 e 6.4 · **Código:** `src/lib/email/`

## O que o módulo faz

Envia os dois e-mails transacionais da recuperação de senha dos profissionais. Pacientes não recebem e-mail.

| E-mail                        | Disparado por                                                    | Conteúdo                                                   |
| ----------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------- |
| Redefinição de senha          | BetterAuth `sendResetPassword` (`src/lib/auth.ts`)               | Nome do profissional e link com token de uso único         |
| Confirmação de senha alterada | BetterAuth `onPasswordReset`; falha no envio só gera log de erro | Nome do profissional e aviso para procurar a administração |

## Arquivos

| Arquivo        | Responsabilidade                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------------ |
| `config.ts`    | Lê as variáveis de ambiente; `isEmailConfigured()` indica se o envio é possível                        |
| `templates.ts` | HTML dos e-mails, em pt-BR                                                                             |
| `service.ts`   | Transporte SMTP (nodemailer, instância única), `sendEmail` com até 3 novas tentativas espaçadas de 2 s |
| `adapter.ts`   | `betterAuthEmailAdapter`, a ponte entre os callbacks do BetterAuth e o serviço                         |
| `index.ts`     | Exportações públicas do módulo                                                                         |
| `*.test.ts`    | Testes de templates, configuração, adaptador e fluxo de redefinição                                    |

## Variáveis de ambiente

| Variável      | Obrigatória | Exemplo / observação                                      |
| ------------- | ----------- | --------------------------------------------------------- |
| `EMAIL_FROM`  | sim         | `noreply@<dominio-da-clinica>`                            |
| `SMTP_HOST`   | sim         | servidor SMTP do provedor                                 |
| `SMTP_PORT`   | sim         | `587` (STARTTLS) ou `465` (TLS implícito)                 |
| `SMTP_SECURE` | não         | `true` só com a porta 465                                 |
| `SMTP_USER`   | sim         | usuário do provedor                                       |
| `SMTP_PASS`   | sim         | segredo; só no ambiente do servidor, nunca `NEXT_PUBLIC_` |

Sem essas variáveis o app sobe normalmente, mas a recuperação de senha falha ao enviar o e-mail.

Para testar localmente sem enviar e-mail real, use um SMTP de teste (por exemplo, Ethereal ou Mailtrap) com as mesmas variáveis.

## Testes

```bash
pnpm test run src/lib/email
```

## Para adicionar um e-mail

1. Template em `templates.ts`, com texto em pt-BR e sem dado pessoal além do nome.
2. Função de envio em `service.ts`.
3. Teste em `email.test.ts`.
4. Exportação em `index.ts`.

## Pontos de atenção (ver seção 11 da especificação)

- `service.ts` e `adapter.ts` registram o endereço de e-mail do destinatário nos logs (`console.log`). Pela minimização da LGPD (art. 6º, III), o log deveria guardar só um identificador (NC-07).
- O envio é síncrono no fluxo de redefinição. Com o SMTP lento, a resposta da tela "esqueci a senha" demora até completar as tentativas.
