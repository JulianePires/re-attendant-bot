import { Prisma } from "@prisma/client";
import { getAuthTables } from "better-auth/db";
import { describe, expect, it, vi } from "vitest";

// Só as bordas externas: banco e SMTP. A config do auth é a real.
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("./email", () => ({ betterAuthEmailAdapter: {} }));

import { auth } from "./auth";

// Campos que o BetterAuth declara mas que ficam de fora do schema do Prisma de propósito.
// session.impersonatedBy: vem do plugin admin; a impersonação não é usada no sistema.
const CAMPOS_FORA_DO_SCHEMA: Record<string, string[]> = {
  session: ["impersonatedBy"],
};

// Derivada da config real: um plugin novo que crie tabela passa a ser checado sem editar o teste.
const TABELAS = Object.keys(getAuthTables(auth.options));

function camposDoBetterAuth(tabela: string): string[] {
  const def = getAuthTables(auth.options)[tabela];
  return Object.entries(def.fields).map(([chave, campo]) => campo.fieldName ?? chave);
}

function modelPrisma(tabela: string) {
  const model = Prisma.dmmf.datamodel.models.find((m) => m.dbName === tabela);
  if (!model) throw new Error(`Tabela "${tabela}" sem model no schema.prisma (@@map)`);
  return model;
}

describe("contrato entre o BetterAuth e o schema.prisma", () => {
  it.each(TABELAS)("tabela %s: todo campo exigido pelo BetterAuth existe no model", (tabela) => {
    const noPrisma = modelPrisma(tabela).fields.map((f) => f.name);
    const ignorados = CAMPOS_FORA_DO_SCHEMA[tabela] ?? [];

    const faltando = camposDoBetterAuth(tabela).filter(
      (c) => !noPrisma.includes(c) && !ignorados.includes(c)
    );

    expect(faltando, `tabela "${tabela}": campos sem coluna no schema.prisma`).toEqual([]);
  });

  it.each(TABELAS)(
    "tabela %s: nenhum campo obrigatório do model é desconhecido pelo BetterAuth",
    (tabela) => {
      const doAuth = camposDoBetterAuth(tabela);

      const obrigatoriosOrfaos = modelPrisma(tabela)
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
    const model = modelPrisma(tabela);
    const def = getAuthTables(auth.options)[tabela];
    const semUnique = Object.entries(def.fields)
      .filter(([, campo]) => campo.unique)
      .map(([chave, campo]) => campo.fieldName ?? chave)
      .filter((nome) => {
        const f = model.fields.find((x) => x.name === nome);
        return !f?.isUnique && !f?.isId;
      });

    expect(semUnique, `tabela "${tabela}": campos unique sem @unique no schema.prisma`).toEqual([]);
  });

  it("inclui as tabelas user, session, account e verification entre as derivadas do BetterAuth", () => {
    expect(TABELAS).toEqual(expect.arrayContaining(["user", "session", "account", "verification"]));
  });

  it.each(Object.entries(CAMPOS_FORA_DO_SCHEMA).flatMap(([t, cs]) => cs.map((c) => [t, c])))(
    "exceção %s.%s continua necessária (declarada pelo BetterAuth e ausente do model)",
    (tabela, campo) => {
      const noPrisma = modelPrisma(tabela).fields.map((f) => f.name);

      expect(camposDoBetterAuth(tabela), `${tabela}.${campo} saiu do BetterAuth`).toContain(campo);
      expect(noPrisma, `${tabela}.${campo} entrou no schema.prisma`).not.toContain(campo);
    }
  );
});
