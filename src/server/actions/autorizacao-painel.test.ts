import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { getSession, banco } = vi.hoisted(() => ({
  getSession: vi.fn(),
  banco: {
    atendimento: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      create: vi.fn(),
    },
    user: { findMany: vi.fn() },
    notificacao: { createMany: vi.fn() },
  },
}));

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("@/lib/prisma", () => ({ prisma: banco }));

import * as acoesAtendimento from "./atendimento";
import { obterHistoricoDoDia } from "./historico";

const {
  finalizarAtendimento,
  obterFilaAtiva,
  obterAtendimentosDoDia,
  arquivarAtendimentosDoTurno,
  obterResumoAtendimento,
  obterFilaPublica,
  registrarEEntrarNaFila,
} = acoesAtendimento;

const ID_VALIDO = "ckabcdefghijklmnopqrstuvw";

function sessaoCom(role: string | null) {
  return { user: { id: "user-1", role } };
}

const acoesDaEquipe: Array<[string, () => Promise<unknown>]> = [
  ["finalizarAtendimento", () => finalizarAtendimento(ID_VALIDO)],
  ["obterFilaAtiva", () => obterFilaAtiva()],
  ["obterAtendimentosDoDia", () => obterAtendimentosDoDia()],
  ["arquivarAtendimentosDoTurno", () => arquivarAtendimentosDoTurno()],
  ["obterResumoAtendimento", () => obterResumoAtendimento(ID_VALIDO)],
  ["obterHistoricoDoDia", () => obterHistoricoDoDia("2026-11-30T12:00:00.000Z")],
];

function nenhumAcessoAoBanco() {
  for (const fn of Object.values(banco.atendimento)) expect(fn).not.toHaveBeenCalled();
}

describe("Server Actions do painel: sessão da equipe obrigatória (NC-02)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    banco.atendimento.findMany.mockResolvedValue([]);
    banco.atendimento.findUnique.mockResolvedValue({
      nomePaciente: "Maria",
      tipoChamada: "normal",
    });
    banco.atendimento.update.mockResolvedValue({ id: ID_VALIDO });
    banco.atendimento.updateMany.mockResolvedValue({ count: 0 });
    banco.atendimento.create.mockImplementation(async ({ data }) => ({ id: ID_VALIDO, ...data }));
    banco.user.findMany.mockResolvedValue([]);
  });

  describe.each(acoesDaEquipe)("%s", (_nome, chamar) => {
    it("recusa sem sessão e não toca no banco", async () => {
      getSession.mockResolvedValue(null);

      await expect(chamar()).rejects.toThrow();
      nenhumAcessoAoBanco();
    });

    it.each(["revoked", "paciente", null])(
      "recusa o papel %s e não toca no banco",
      async (role) => {
        getSession.mockResolvedValue(sessaoCom(role));

        await expect(chamar()).rejects.toThrow();
        nenhumAcessoAoBanco();
      }
    );

    it.each(["profissional", "admin", "Admin"])("aceita o papel %s", async (role) => {
      getSession.mockResolvedValue(sessaoCom(role));

      await expect(chamar()).resolves.not.toThrow();
    });
  });

  it("não exporta mais finalizarAtendimentoPublico", () => {
    expect("finalizarAtendimentoPublico" in acoesAtendimento).toBe(false);
  });

  describe("ações públicas continuam sem sessão", () => {
    beforeEach(() => getSession.mockResolvedValue(null));

    it("obterFilaPublica atende a TV e o monitor sem login", async () => {
      await expect(obterFilaPublica()).resolves.toEqual([]);
      expect(getSession).not.toHaveBeenCalled();
    });

    it("registrarEEntrarNaFila atende o totem sem login", async () => {
      await registrarEEntrarNaFila({ nome: "Maria Silva", tipoChamada: "normal" });

      expect(banco.atendimento.create).toHaveBeenCalled();
      expect(getSession).not.toHaveBeenCalled();
    });
  });
});
