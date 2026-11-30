import { beforeEach, describe, expect, it, vi } from "vitest";

const { getSession, userFindMany, userFindFirst, userUpdate, userDelete } = vi.hoisted(() => ({
  getSession: vi.fn(),
  userFindMany: vi.fn(),
  userFindFirst: vi.fn(),
  userUpdate: vi.fn(),
  userDelete: vi.fn(),
}));

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findMany: userFindMany,
      findFirst: userFindFirst,
      update: userUpdate,
      delete: userDelete,
    },
  },
}));

import * as acoes from "./usuarios";

const {
  obterUsuarios,
  listarProfissionais,
  alterarPermissaoProfissional,
  removerUsuario,
  atualizarUsuarioAdmin,
} = acoes;

function sessaoCom(role: string | null, id = "admin-1") {
  return { user: { id, role } };
}

const chamadas: Array<[string, () => Promise<unknown>]> = [
  ["obterUsuarios", () => obterUsuarios()],
  ["listarProfissionais", () => listarProfissionais()],
  [
    "alterarPermissaoProfissional",
    () => alterarPermissaoProfissional({ usuarioId: "u-2", role: "admin" }),
  ],
  ["removerUsuario", () => removerUsuario({ usuarioId: "u-2" })],
  [
    "atualizarUsuarioAdmin",
    () => atualizarUsuarioAdmin({ userId: "u-2", data: { role: "admin" } }),
  ],
];

function nenhumAcessoAoBanco() {
  expect(userFindMany).not.toHaveBeenCalled();
  expect(userUpdate).not.toHaveBeenCalled();
  expect(userDelete).not.toHaveBeenCalled();
}

describe("Server Actions de usuários: autorização no servidor (NC-01)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    userFindMany.mockResolvedValue([]);
    userFindFirst.mockResolvedValue(null);
    userUpdate.mockResolvedValue({ id: "u-2" });
    userDelete.mockResolvedValue({ id: "u-2" });
  });

  describe.each(chamadas)("%s", (_nome, chamar) => {
    it("recusa sem sessão e não toca no banco", async () => {
      getSession.mockResolvedValue(null);

      await expect(chamar()).rejects.toThrow();
      nenhumAcessoAoBanco();
    });

    it("recusa usuário com papel profissional e não toca no banco", async () => {
      getSession.mockResolvedValue(sessaoCom("profissional"));

      await expect(chamar()).rejects.toThrow();
      nenhumAcessoAoBanco();
    });

    it("recusa usuário sem papel e não toca no banco", async () => {
      getSession.mockResolvedValue(sessaoCom(null));

      await expect(chamar()).rejects.toThrow();
      nenhumAcessoAoBanco();
    });

    it("aceita admin, sem diferenciar maiúsculas", async () => {
      getSession.mockResolvedValue(sessaoCom("ADMIN"));

      await expect(chamar()).resolves.not.toThrow();
    });
  });

  describe("alterarPermissaoProfissional", () => {
    beforeEach(() => getSession.mockResolvedValue(sessaoCom("admin", "admin-1")));

    it("usa a identidade da sessão: o admin não altera o próprio papel", async () => {
      await expect(
        alterarPermissaoProfissional({ usuarioId: "admin-1", role: "profissional" })
      ).rejects.toThrow();
      expect(userUpdate).not.toHaveBeenCalled();
    });

    it("ignora um usuarioLogadoId forjado enviado pelo navegador", async () => {
      const forjado = { usuarioId: "admin-1", role: "profissional", usuarioLogadoId: "outro" };

      await expect(
        alterarPermissaoProfissional(forjado as Parameters<typeof alterarPermissaoProfissional>[0])
      ).rejects.toThrow();
      expect(userUpdate).not.toHaveBeenCalled();
    });

    it("recusa papel fora de admin, profissional e revoked", async () => {
      await expect(
        alterarPermissaoProfissional({ usuarioId: "u-2", role: "superusuario" })
      ).rejects.toThrow();
      expect(userUpdate).not.toHaveBeenCalled();
    });

    it("aceita revogar o acesso de outro usuário", async () => {
      await alterarPermissaoProfissional({ usuarioId: "u-2", role: "revoked" });

      expect(userUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ data: { role: "revoked" } })
      );
    });

    it("altera o papel de outro usuário", async () => {
      await alterarPermissaoProfissional({ usuarioId: "u-2", role: "admin" });

      expect(userUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: "u-2" }, data: { role: "admin" } })
      );
    });
  });

  describe("removerUsuario", () => {
    beforeEach(() => getSession.mockResolvedValue(sessaoCom("admin", "admin-1")));

    it("usa a identidade da sessão: o admin não remove a si mesmo", async () => {
      await expect(removerUsuario({ usuarioId: "admin-1" })).rejects.toThrow();
      expect(userDelete).not.toHaveBeenCalled();
    });

    it("remove outro usuário", async () => {
      await removerUsuario({ usuarioId: "u-2" });

      expect(userDelete).toHaveBeenCalledWith({ where: { id: "u-2" } });
    });
  });

  describe("atualizarUsuarioAdmin", () => {
    it("recusa papel fora de admin, profissional e revoked", async () => {
      getSession.mockResolvedValue(sessaoCom("admin"));

      await expect(
        atualizarUsuarioAdmin({ userId: "u-2", data: { role: "superusuario" } })
      ).rejects.toThrow();
      expect(userUpdate).not.toHaveBeenCalled();
    });
  });

  it("não exporta mais a ação legada obterPacientes", () => {
    expect("obterPacientes" in acoes).toBe(false);
  });
});
