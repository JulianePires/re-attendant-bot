import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { atendimentoCreate, userFindMany, notificacaoCreateMany } = vi.hoisted(() => ({
  atendimentoCreate: vi.fn(),
  userFindMany: vi.fn(),
  notificacaoCreateMany: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    atendimento: { create: atendimentoCreate },
    user: { findMany: userFindMany },
    notificacao: { createMany: notificacaoCreateMany },
  },
}));

const { headersMock } = vi.hoisted(() => ({ headersMock: vi.fn() }));

vi.mock("next/headers", () => ({ headers: headersMock }));

import { limitadorEntradaFila } from "@/lib/crm/limitador";
import { registrarEEntrarNaFila } from "./atendimento";

const profissionais = [{ id: "prof-1" }, { id: "prof-2" }];

function notificacoes(titulo: string, mensagem: string, tipo: "URGENTE" | "NORMAL") {
  return {
    data: profissionais.map((p) => ({ usuarioId: p.id, titulo, mensagem, tipo })),
  };
}

describe("registrarEEntrarNaFila", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    limitadorEntradaFila.reiniciar();
    headersMock.mockResolvedValue(new Headers());
    vi.spyOn(console, "error").mockImplementation(() => {});
    atendimentoCreate.mockImplementation(async ({ data }) => ({ id: "at-1", ...data }));
    userFindMany.mockResolvedValue(profissionais);
    notificacaoCreateMany.mockResolvedValue({ count: 2 });
  });

  describe("Totem atual sem mudança na urgência", () => {
    it("cria o atendimento urgente e notifica a equipe com o texto atual", async () => {
      await registrarEEntrarNaFila({ nome: "Carlos Lima", tipoChamada: "urgente" });

      expect(atendimentoCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({ nomePaciente: "Carlos Lima", tipoChamada: "urgente" }),
      });
      expect(notificacaoCreateMany).toHaveBeenCalledWith(
        notificacoes("Paciente urgente na fila", "Novo Paciente: Carlos Lima", "URGENTE")
      );
    });

    it("notifica chamada normal com título e tipo normais", async () => {
      await registrarEEntrarNaFila({ nome: "Ana", tipoChamada: "normal" });

      expect(notificacaoCreateMany).toHaveBeenCalledWith(
        notificacoes("Novo paciente na fila", "Novo Paciente: Ana", "NORMAL")
      );
    });
  });

  describe("Totem atual continua igual", () => {
    it("cria o atendimento sem consultaHash e com a notificação de hoje", async () => {
      await registrarEEntrarNaFila({ nome: "Carlos Lima", tipoChamada: "normal" });

      const { data } = atendimentoCreate.mock.calls[0][0];
      expect(data).toEqual({
        nomePaciente: "Carlos Lima",
        tipoChamada: "normal",
        status: "aguardando",
      });
      expect("consultaHash" in data).toBe(false);
      expect(notificacaoCreateMany).toHaveBeenCalledWith(
        notificacoes("Novo paciente na fila", "Novo Paciente: Carlos Lima", "NORMAL")
      );
    });
  });

  describe("Totem atual continua funcionando com o CRM fora do ar", () => {
    it("cria o atendimento sem chamar o CRM quando o fetch falha", async () => {
      const fetchMock = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
      vi.stubGlobal("fetch", fetchMock);

      await registrarEEntrarNaFila({ nome: "Carlos Lima", tipoChamada: "normal" });

      expect(atendimentoCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({ nomePaciente: "Carlos Lima", tipoChamada: "normal" }),
      });
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe("Paciente sem agendamento chama um profissional", () => {
    it("cria atendimento urgente sem sufixo no nome e notifica com a indicação de sem agendamento", async () => {
      await registrarEEntrarNaFila({
        nome: "João Pereira",
        tipoChamada: "urgente",
        semAgendamento: true,
      });

      expect(atendimentoCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({ nomePaciente: "João Pereira", tipoChamada: "urgente" }),
      });
      expect(notificacaoCreateMany).toHaveBeenCalledWith(
        notificacoes(
          "Sem agendamento: falar com um profissional",
          "Sem agendamento: João Pereira quer falar com um profissional",
          "URGENTE"
        )
      );
    });
  });

  describe("Sem agendamento com chamada normal", () => {
    it("keeps tipo NORMAL while using the sem-agendamento text when tipoChamada is normal", async () => {
      await registrarEEntrarNaFila({ nome: "Ana", tipoChamada: "normal", semAgendamento: true });

      expect(notificacaoCreateMany).toHaveBeenCalledWith(
        notificacoes(
          "Sem agendamento: falar com um profissional",
          "Sem agendamento: Ana quer falar com um profissional",
          "NORMAL"
        )
      );
    });
  });

  describe("validação do nome", () => {
    it("lança erro e não grava quando o nome tem menos de 2 caracteres", async () => {
      await expect(registrarEEntrarNaFila({ nome: " A ", tipoChamada: "urgente" })).rejects.toThrow(
        "Não foi possível registrar o atendimento."
      );

      expect(atendimentoCreate).not.toHaveBeenCalled();
      expect(notificacaoCreateMany).not.toHaveBeenCalled();
    });
  });
});

describe("registrarEEntrarNaFila - limite na entrada pública", () => {
  const ERRO_GENERICO = "Não foi possível registrar o atendimento.";

  function comIp(valor?: string) {
    headersMock.mockResolvedValue(
      valor ? new Headers({ "x-forwarded-for": valor }) : new Headers()
    );
  }

  async function entrar(nome = "Ana", tipoChamada: unknown = "normal") {
    return registrarEEntrarNaFila({ nome, tipoChamada } as Parameters<
      typeof registrarEEntrarNaFila
    >[0]);
  }

  async function esperarRecusa(chamada: Promise<unknown>) {
    await expect(chamada).rejects.toThrow(ERRO_GENERICO);
    expect(atendimentoCreate).not.toHaveBeenCalled();
    expect(notificacaoCreateMany).not.toHaveBeenCalled();
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T10:00:00Z"));
    limitadorEntradaFila.reiniciar();
    comIp("203.0.113.5");
    vi.spyOn(console, "error").mockImplementation(() => {});
    atendimentoCreate.mockImplementation(async ({ data }) => ({ id: "at-1", ...data }));
    userFindMany.mockResolvedValue(profissionais);
    notificacaoCreateMany.mockResolvedValue({ count: 2 });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe("tamanho do nome", () => {
    it("recusa nome com 1 caractere", async () => {
      await esperarRecusa(entrar("A"));
    });

    it("aceita nome com 2 caracteres", async () => {
      await entrar("Ab");
      expect(atendimentoCreate).toHaveBeenCalledTimes(1);
    });

    it("aceita nome com 60 caracteres e notifica a equipe", async () => {
      const nome = "a".repeat(60);
      await entrar(nome);
      expect(atendimentoCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({ nomePaciente: nome }),
      });
      expect(notificacaoCreateMany).toHaveBeenCalledTimes(1);
    });

    it("recusa nome com 61 caracteres", async () => {
      await esperarRecusa(entrar("a".repeat(61)));
    });

    it("aceita 60 caracteres com espaços nas pontas", async () => {
      const nome = "a".repeat(60);
      await entrar(`  ${nome}  `);
      expect(atendimentoCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({ nomePaciente: nome }),
      });
    });
  });

  describe("tipo de chamada", () => {
    it.each([["vip"], [""]])("recusa tipoChamada %j", async (tipo) => {
      await esperarRecusa(entrar("Ana", tipo));
    });

    it.each([[123], [null]])("recusa nome que não é texto: %j", async (nome) => {
      await esperarRecusa(
        registrarEEntrarNaFila({ nome, tipoChamada: "normal" } as unknown as Parameters<
          typeof registrarEEntrarNaFila
        >[0])
      );
    });

    it("recusa quando tipoChamada está ausente", async () => {
      await esperarRecusa(
        registrarEEntrarNaFila({ nome: "Ana" } as Parameters<typeof registrarEEntrarNaFila>[0])
      );
    });
  });

  describe("limite por origem", () => {
    it("aceita 30 entradas do mesmo IP e recusa a 31ª sem gravar", async () => {
      for (let i = 0; i < 30; i++) await entrar();
      expect(atendimentoCreate).toHaveBeenCalledTimes(30);
      atendimentoCreate.mockClear();
      notificacaoCreateMany.mockClear();

      await esperarRecusa(entrar());
    });

    it("continua recusando a mesma origem 59 segundos depois do limite", async () => {
      for (let i = 0; i < 30; i++) await entrar();
      atendimentoCreate.mockClear();
      notificacaoCreateMany.mockClear();
      vi.setSystemTime(new Date("2026-01-01T10:00:59Z"));

      await esperarRecusa(entrar());
    });

    it("devolve o erro genérico quando a gravação falha", async () => {
      atendimentoCreate.mockRejectedValue(new Error("connection refused: db-interno"));

      await expect(entrar()).rejects.toThrow(ERRO_GENERICO);
      expect(notificacaoCreateMany).not.toHaveBeenCalled();
    });

    it("não afeta outro IP depois que o primeiro atingiu o limite", async () => {
      for (let i = 0; i < 31; i++) await entrar().catch(() => {});
      atendimentoCreate.mockClear();
      comIp("198.51.100.7");

      await entrar();

      expect(atendimentoCreate).toHaveBeenCalledTimes(1);
    });

    it("libera o mesmo IP depois de 60 segundos", async () => {
      for (let i = 0; i < 31; i++) await entrar().catch(() => {});
      atendimentoCreate.mockClear();
      vi.setSystemTime(new Date("2026-01-01T10:01:00Z"));

      await entrar();

      expect(atendimentoCreate).toHaveBeenCalledTimes(1);
    });

    it("divide uma cota única entre requisições sem x-forwarded-for", async () => {
      comIp();
      for (let i = 0; i < 30; i++) await entrar();
      atendimentoCreate.mockClear();
      notificacaoCreateMany.mockClear();

      await esperarRecusa(entrar());
    });

    it("usa só o 1º valor do x-forwarded-for como origem", async () => {
      for (let i = 0; i < 15; i++) {
        comIp("203.0.113.5, 10.0.0.1");
        await entrar();
      }
      for (let i = 0; i < 15; i++) {
        comIp("203.0.113.5, 10.0.0.2");
        await entrar();
      }
      atendimentoCreate.mockClear();
      notificacaoCreateMany.mockClear();
      comIp("203.0.113.5, 10.0.0.3");

      await esperarRecusa(entrar());
    });
  });
});
