import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Só as bordas externas são trocadas: banco (memória no lugar do Prisma) e SMTP.
// A config do `auth` é a real, que é o que o teste caracteriza.
const { bancoMemoria, emailMock } = vi.hoisted(() => ({
  bancoMemoria: {} as Record<string, unknown[]>,
  emailMock: {
    sendPasswordResetEmail: vi.fn(),
    sendPasswordChangedEmail: vi.fn(),
  },
}));

vi.mock("better-auth/adapters/prisma", async () => {
  const { memoryAdapter } = await import("better-auth/adapters/memory");
  return { prismaAdapter: () => memoryAdapter(bancoMemoria) };
});
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("./email", () => ({ betterAuthEmailAdapter: emailMock }));

import { auth } from "./auth";

const SENHA = "senha-segura-123";
let contador = 0;

function novoEmail() {
  contador += 1;
  return `usuario${contador}@clinica.test`;
}

async function cadastrar(role?: "admin" | "profissional") {
  const emailUsuario = novoEmail();
  const cpf = `000000000${contador}`;
  const resposta = await auth.api.signUpEmail({
    body: {
      email: emailUsuario,
      password: SENHA,
      name: "Maria Souza",
      cpf,
    },
  });
  // Papel gravado direto no banco: o plugin admin não deixa o próprio cadastro escolher o papel.
  if (role) {
    const usuario = (bancoMemoria.user as { id: string; role?: string }[]).find(
      (u) => u.id === resposta.user.id
    );
    usuario!.role = role;
  }
  return { email: emailUsuario, id: resposta.user.id, cpf, resposta };
}

async function entrar(emailUsuario: string) {
  const { headers, response: resposta } = await auth.api.signInEmail({
    body: { email: emailUsuario, password: SENHA },
    returnHeaders: true,
  });
  const cookie = (headers.getSetCookie() as string[]).map((c) => c.split(";")[0]).join("; ");
  return { cookie, headers, resposta, reqHeaders: new Headers({ cookie }) };
}

beforeEach(() => {
  for (const tabela of ["user", "session", "account", "verification"]) bancoMemoria[tabela] = [];
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("auth: CPF não vaza para o cliente (NC-13/LGPD)", () => {
  it("não inclui cpf no usuário devolvido por signUpEmail", async () => {
    const { resposta } = await cadastrar();

    expect(resposta.user.email).toBeTruthy();
    expect(resposta.user).not.toHaveProperty("cpf");
  });

  it("não inclui cpf no usuário devolvido por signInEmail", async () => {
    const { email: e } = await cadastrar();

    const { resposta } = await entrar(e);

    expect(resposta.user.email).toBe(e);
    expect(resposta.user).not.toHaveProperty("cpf");
  });

  it("não inclui cpf em auth.api.getSession", async () => {
    const { email: e } = await cadastrar();
    const { reqHeaders } = await entrar(e);

    const sessao = await auth.api.getSession({ headers: reqHeaders });

    expect(sessao?.user.email).toBe(e);
    expect(sessao?.user).not.toHaveProperty("cpf");
  });

  it("não inclui cpf no JSON de GET /api/auth/get-session", async () => {
    const { email: e, cpf } = await cadastrar();
    const { cookie } = await entrar(e);

    const respostaHttp = await auth.handler(
      new Request("http://localhost:3000/api/auth/get-session", { headers: { cookie } })
    );
    const texto = await respostaHttp.text();

    expect(respostaHttp.status).toBe(200);
    const corpo = JSON.parse(texto) as { user: object; session: object };
    expect(corpo.user).toMatchObject({ email: e });
    expect(corpo.user).not.toHaveProperty("cpf");
    expect(corpo.session).not.toHaveProperty("cpf");
    expect(texto).not.toContain(cpf);
  });

  it("grava o cpf no banco apesar de não devolvê-lo", async () => {
    const { id, cpf } = await cadastrar();

    const gravado = (bancoMemoria.user as { id: string; cpf?: string }[]).find((u) => u.id === id);

    expect(gravado?.cpf).toBe(cpf);
  });
});

describe("auth: papéis do plugin admin (adminRoles apenas admin)", () => {
  it("nega listUsers a um profissional", async () => {
    const { email: e } = await cadastrar("profissional");
    const { reqHeaders } = await entrar(e);

    await expect(auth.api.listUsers({ headers: reqHeaders, query: {} })).rejects.toMatchObject({
      statusCode: 403,
    });
  });

  it("permite listUsers a um admin", async () => {
    const { email: e } = await cadastrar("admin");
    const { reqHeaders } = await entrar(e);

    const lista = await auth.api.listUsers({ headers: reqHeaders, query: {} });

    expect(lista.users.map((u) => u.email)).toContain(e);
  });
});

describe("auth: demais rotas do plugin admin via handler", () => {
  it("responde 200 em GET /api/auth/admin/list-users via handler para admin", async () => {
    const { email: e } = await cadastrar("admin");
    const { cookie } = await entrar(e);

    const resposta = await auth.handler(
      new Request("http://localhost:3000/api/auth/admin/list-users", { headers: { cookie } })
    );
    const corpo = await resposta.text();

    expect(resposta.status).toBe(200);
    expect(corpo).toContain(e);
  });
});

describe("auth: impersonação desativada", () => {
  async function postComoAdmin(caminho: string, corpo: unknown) {
    const { email: e } = await cadastrar("admin");
    const { cookie } = await entrar(e);
    const sessoesAntes = bancoMemoria.session.length;
    const resposta = await auth.handler(
      new Request(`http://localhost:3000/api/auth/admin/${caminho}`, {
        method: "POST",
        headers: {
          cookie,
          "content-type": "application/json",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify(corpo),
      })
    );
    return { resposta, sessoesAntes };
  }

  it("responde 404 e não cria sessão em impersonate-user para um admin logado", async () => {
    const profissional = await cadastrar("profissional");

    const { resposta, sessoesAntes } = await postComoAdmin("impersonate-user", {
      userId: profissional.id,
    });

    expect(resposta.status).toBe(404);
    expect(bancoMemoria.session).toHaveLength(sessoesAntes);
    const cookiesDeSessao = (resposta.headers.getSetCookie() as string[]).filter((c) =>
      c.includes("session_token")
    );
    expect(cookiesDeSessao).toEqual([]);
  });

  it("responde 404 em stop-impersonating para um admin logado", async () => {
    const { resposta, sessoesAntes } = await postComoAdmin("stop-impersonating", {});

    expect(resposta.status).toBe(404);
    expect(bancoMemoria.session).toHaveLength(sessoesAntes);
    const cookiesDeSessao = (resposta.headers.getSetCookie() as string[]).filter((c) =>
      c.includes("session_token")
    );
    expect(cookiesDeSessao).toEqual([]);
  });
});

describe("auth: redefinição de senha", () => {
  async function pedirReset() {
    const { email: e } = await cadastrar("profissional");
    await auth.api.requestPasswordReset({ body: { email: e, redirectTo: "/redefinir-senha" } });
    return e;
  }

  it("envia o e-mail de redefinição ao usuário com url e token", async () => {
    const e = await pedirReset();

    expect(emailMock.sendPasswordResetEmail).toHaveBeenCalledTimes(1);
    const [destino, dados] = emailMock.sendPasswordResetEmail.mock.calls[0];
    expect(destino).toBe(e);
    expect(dados.name).toBe("Maria Souza");
    expect(dados.token).toEqual(expect.any(String));
    expect(dados.url).toContain(dados.token);
  });

  it("envia o e-mail de senha alterada ao concluir resetPassword", async () => {
    const e = await pedirReset();
    const { token } = emailMock.sendPasswordResetEmail.mock.calls[0][1];

    await auth.api.resetPassword({ body: { newPassword: "nova-senha-456", token } });

    expect(emailMock.sendPasswordChangedEmail).toHaveBeenCalledWith(e, "Maria Souza");
  });

  it("conclui o reset com sucesso mesmo se o e-mail de confirmação falhar", async () => {
    await pedirReset();
    const { token } = emailMock.sendPasswordResetEmail.mock.calls[0][1];
    emailMock.sendPasswordChangedEmail.mockRejectedValueOnce(new Error("SMTP fora do ar"));
    const erroLog = vi.spyOn(console, "error").mockImplementation(() => {});

    const resultado = await auth.api.resetPassword({
      body: { newPassword: "nova-senha-456", token },
    });

    expect(resultado.status).toBe(true);
    expect(erroLog).toHaveBeenCalledWith(expect.stringMatching(/^\[Auth\]/), expect.anything());
  });
});

describe("auth: cookie de sessão", () => {
  it("emite o cookie de sessão com HttpOnly e SameSite=Lax", async () => {
    const { email: e } = await cadastrar();

    const { headers } = await entrar(e);
    const cookies = headers.getSetCookie() as string[];
    const sessao = cookies.find((c) => c.includes("session_token"));

    expect(sessao).toBeDefined();
    expect(sessao).toMatch(/HttpOnly/i);
    expect(sessao).toMatch(/SameSite=Lax/i);
  });
});
