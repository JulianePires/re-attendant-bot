import { Prisma } from "@prisma/client";
import { getAuthTables } from "better-auth/db";
import { describe, expect, it, vi } from "vitest";

// Só as bordas externas: banco e SMTP. A config do auth e o prismaAdapter são reais.
// O PrismaClient é real mas lazy: com esta URL falsa nenhuma conexão é aberta, e o teste
// só dispara rotas que não consultam o banco. Ele expõe o _runtimeDataModel que o adapter
// usa na verificação de schema em runtime.
vi.hoisted(() => {
  process.env.DATABASE_URL =
    "postgresql://usuario-falso:senha-falsa@banco-inexistente.invalid:5432/falso";
});
vi.mock("@/lib/prisma", async () => {
  const { PrismaClient } = await import("@prisma/client");
  return { prisma: new PrismaClient() };
});
vi.mock("./email", () => ({ betterAuthEmailAdapter: {} }));

import { auth } from "./auth";

// Derivada da config real: um plugin novo que crie tabela passa a ser checado sem editar o teste.
const TABELAS = Object.keys(getAuthTables(auth.options));

function camposDoBetterAuth(tabela: string): string[] {
  const definicao = getAuthTables(auth.options)[tabela];
  return Object.entries(definicao.fields).map(([chave, campo]) => campo.fieldName ?? chave);
}

function modeloPrisma(tabela: string) {
  const modelo = Prisma.dmmf.datamodel.models.find((m) => m.dbName === tabela);
  if (!modelo) throw new Error(`Tabela "${tabela}" sem model no schema.prisma (@@map)`);
  return modelo;
}

// Tipos do BetterAuth -> escalares aceitos no Prisma. Tipo fora do mapa falha o teste de propósito.
const TIPOS_PRISMA_POR_TIPO_BETTERAUTH: Record<string, string[]> = {
  string: ["String"],
  boolean: ["Boolean"],
  date: ["DateTime"],
  number: ["Int", "Float", "BigInt", "Decimal"],
  json: ["Json"],
};

function descreverTipoBetterAuth(tipo: unknown): string {
  return Array.isArray(tipo) ? `enum(${tipo.join("|")})` : String(tipo);
}

function camposTipados(tabela: string) {
  const definicao = getAuthTables(auth.options)[tabela];
  return Object.entries(definicao.fields).map(([chave, campo]) => ({
    nome: campo.fieldName ?? chave,
    tipo: campo.type as unknown,
    obrigatorio: campo.required === true,
  }));
}

describe("contrato entre o BetterAuth e o schema.prisma", () => {
  it.each(TABELAS)("tabela %s: todo campo exigido pelo BetterAuth existe no model", (tabela) => {
    const noPrisma = modeloPrisma(tabela).fields.map((f) => f.name);

    const faltando = camposDoBetterAuth(tabela).filter((c) => !noPrisma.includes(c));

    expect(faltando, `tabela "${tabela}": campos sem coluna no schema.prisma`).toEqual([]);
  });

  it.each(TABELAS)(
    "tabela %s: nenhum campo obrigatório do model é desconhecido pelo BetterAuth",
    (tabela) => {
      const doAuth = camposDoBetterAuth(tabela);

      const obrigatoriosOrfaos = modeloPrisma(tabela)
        .fields.filter((f) => f.kind !== "object" && f.isRequired && !f.hasDefaultValue && !f.isId)
        .map((f) => f.name)
        .filter((nome) => !doAuth.includes(nome));

      expect(
        obrigatoriosOrfaos,
        `tabela "${tabela}": campos obrigatórios que o BetterAuth nunca preenche`
      ).toEqual([]);
    }
  );

  it.each(TABELAS)("tabela %s: campo unique do BetterAuth tem @unique no model", (tabela) => {
    const modelo = modeloPrisma(tabela);
    const definicao = getAuthTables(auth.options)[tabela];
    const semUnique = Object.entries(definicao.fields)
      .filter(([, campo]) => campo.unique)
      .map(([chave, campo]) => campo.fieldName ?? chave)
      .filter((nome) => {
        const f = modelo.fields.find((x) => x.name === nome);
        return !f?.isUnique && !f?.isId;
      });

    expect(semUnique, `tabela "${tabela}": campos unique sem @unique no schema.prisma`).toEqual([]);
  });

  it.each(TABELAS)(
    "tabela %s: campo obrigatório no BetterAuth é obrigatório no Prisma",
    (tabela) => {
      const noPrisma = modeloPrisma(tabela).fields;

      const divergencias = camposTipados(tabela)
        .filter((c) => c.obrigatorio)
        .filter((c) => {
          const f = noPrisma.find((x) => x.name === c.nome);
          return f !== undefined && !f.isRequired;
        })
        .map(
          (c) =>
            `${tabela}.${c.nome}: BetterAuth espera required=true, Prisma tem campo opcional (?)`
        );

      expect(divergencias).toEqual([]);
    }
  );

  it.each(TABELAS)(
    "tabela %s: tipo do campo no BetterAuth bate com o escalar do Prisma",
    (tabela) => {
      const noPrisma = modeloPrisma(tabela).fields;

      const divergencias = camposTipados(tabela).flatMap((c) => {
        const f = noPrisma.find((x) => x.name === c.nome);
        if (!f) return []; // ausência já é coberta pelo teste de existência
        const esperado = descreverTipoBetterAuth(c.tipo);
        const aceitos =
          typeof c.tipo === "string" ? TIPOS_PRISMA_POR_TIPO_BETTERAUTH[c.tipo] : undefined;
        if (!aceitos) {
          return [
            `${tabela}.${c.nome}: tipo BetterAuth "${esperado}" sem mapeamento no teste (Prisma tem ${f.type})`,
          ];
        }
        return aceitos.includes(f.type) && !f.isList
          ? []
          : [
              `${tabela}.${c.nome}: BetterAuth espera ${esperado} (${aceitos.join("|")}), Prisma tem ${f.type}${f.isList ? "[]" : ""}`,
            ];
      });

      expect(divergencias).toEqual([]);
    }
  );

  it("inclui as tabelas user, session, account e verification entre as derivadas do BetterAuth", () => {
    expect(TABELAS).toEqual(expect.arrayContaining(["user", "session", "account", "verification"]));
  });

  it("responde a rota de auth sem SCHEMA_MISMATCH com o prismaAdapter real", async () => {
    const resposta = await auth.handler(new Request("http://localhost:3000/api/auth/get-session"));
    const corpo = await resposta.text();

    expect(corpo).not.toContain("SCHEMA_MISMATCH");
    expect(corpo).not.toContain("impersonatedBy");
    expect(resposta.status).not.toBe(500);
  });
});
