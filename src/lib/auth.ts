import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin } from "better-auth/plugins";
import { prisma } from "@/lib/prisma";
import { nextCookies } from "better-auth/next-js";
import { betterAuthEmailAdapter } from "./email";

// ================================================================
// INICIALIZAÇÃO DO BETTERAUTH
//
// Arquitetura de autenticação:
// - Este arquivo é SERVER ONLY (nunca importe em componentes client).
// - O handler HTTP é exposto em `src/app/api/auth/[...all]/route.ts`.
// - Para o lado cliente, crie `src/lib/auth-client.ts` com `createAuthClient()`.
// ================================================================

const isProduction = process.env.NODE_ENV === "production";

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  trustedOrigins: [
    "http://localhost:3000",
    "https://re-attendant-bot.vercel.app",
    "re-attendant-bot.vercel.app",
    "https://app.clinicareabi.com",
    "app.clinicareabi.com",
  ],

  // Autenticação por e-mail e senha como método primário do sistema.
  // Social providers (Google, etc.) podem ser adicionados aqui no futuro.
  emailAndPassword: {
    enabled: true,
    // Ativar verificação em produção após configurar o provider de e-mail
    requireEmailVerification: false,
    sendResetPassword: async ({ user, url, token }, request) => {
      await betterAuthEmailAdapter.sendPasswordResetEmail(user.email, {
        url,
        token,
        name: user.name,
      });
    },
    onPasswordReset: async ({ user }, request) => {
      try {
        await betterAuthEmailAdapter.sendPasswordChangedEmail(user.email, user.name);
      } catch (error) {
        console.error("[Auth] Erro ao enviar email de confirmação de senha alterada:", error);
      }
    },
  },
  plugins: [
    // ----------------------------------------------------------------
    // PLUGIN DE ADMIN — Gerenciamento de RBAC
    // O plugin adiciona e gerencia o campo `role` no model User.
    // - adminRoles: roles com acesso aos endpoints do plugin
    //               (/api/auth/admin/*: alterar role, banir, listar usuários).
    //               Apenas "admin" — profissionais NÃO podem alterar roles.
    //               O acesso ao painel /adm é controlado em src/proxy.ts.
    // - defaultRole: atribuído automaticamente a todo novo cadastro.
    // ----------------------------------------------------------------
    admin({
      adminRoles: ["admin"],
      defaultRole: "paciente",
    }),
    nextCookies(),
  ],

  // Mapeamento dos campos customizados adicionados ao model User no schema.prisma.
  // O BetterAuth precisa conhecer esses campos para incluí-los nas sessões e
  // nas operações de criação/atualização de usuário.
  user: {
    additionalFields: {
      cpf: {
        type: "string",
        required: true,
        // CPF é dado sensível: não retornamos por padrão na sessão do cliente.
        // Para acessá-lo no servidor, use `auth.api.getSession({ headers })`.
        returned: false,
      },
      ultimoAcesso: {
        type: "date",
        required: false,
      },
    },
  },

  session: {
    // A sessão é renovada (cookie reescrito) a cada 1 hora de atividade,
    // mantendo o usuário logado sem exigir novo login a cada visita.
    updateAge: 60 * 60,
    // Sessão expira após 30 dias de inatividade total.
    expiresIn: 60 * 60 * 24 * 30,
  },

  // ================================================================
  // CONFIGURAÇÃO DE COOKIES - Segurança em Produção
  // ================================================================
  advanced: {
    useSecureCookies: isProduction,
    // Cookies com SameSite=Lax previnem CSRF enquanto mantém navegação funcional.
    // Na 1.7 só `defaultCookieAttributes` chega ao cookie; `advanced.sameSite` era ignorado.
    defaultCookieAttributes: { sameSite: "lax" },
    requestIdHeader: "x-request-id",
  },

  // O sistema não usa impersonação; com a coluna `session.impersonatedBy` (exigida pela
  // verificação de schema da 1.7) ela funcionaria para admins, então as rotas respondem 404.
  disabledPaths: ["/admin/impersonate-user", "/admin/stop-impersonating"],
});

// Tipos inferidos para uso em Server Actions e Route Handlers.
// Facilita o acesso tipado sem depender de imports genéricos.
export type BetterAuthSession = typeof auth.$Infer.Session;
export type BetterAuthUser = typeof auth.$Infer.Session.user;
