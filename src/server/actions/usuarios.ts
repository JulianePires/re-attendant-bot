"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@/types";

/**
 * Gestão de usuários, só para admin.
 * Toda Server Action exportada é um endpoint público: cada uma verifica a sessão aqui,
 * e a identidade vem sempre da sessão, nunca de parâmetro enviado pelo navegador (NC-01).
 */

// "revoked" é o valor que as telas de equipe e de edição usam para revogar o acesso.
const schemaRole = z.enum([Role.ADMIN, Role.PROFISSIONAL, "revoked"], {
  errorMap: () => ({ message: "Permissão inválida." }),
});

async function exigirAdmin() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session?.user) {
    throw new Error("Usuário não autenticado.");
  }

  if ((session.user.role || "").toLowerCase() !== Role.ADMIN) {
    throw new Error("Apenas administradores podem gerenciar usuários.");
  }

  return session.user;
}

export async function obterUsuarios() {
  await exigirAdmin();

  try {
    return await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });
  } catch (error) {
    console.error("[obterUsuarios]", error);
    throw new Error("Não foi possível carregar os usuários.");
  }
}

export async function listarProfissionais() {
  await exigirAdmin();

  return await prisma.user.findMany({
    where: {
      role: {
        in: [Role.PROFISSIONAL, Role.ADMIN],
      },
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      cpf: true,
      createdAt: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

export async function alterarPermissaoProfissional({
  usuarioId,
  role,
}: {
  usuarioId: string;
  role: string;
}) {
  const admin = await exigirAdmin();
  const roleValidada = schemaRole.parse(role);

  if (usuarioId === admin.id) {
    throw new Error("Você não pode alterar sua própria permissão aqui.");
  }

  return await prisma.user.update({
    where: { id: usuarioId },
    data: { role: roleValidada },
    select: { id: true, role: true },
  });
}

/**
 * Atualiza dados completos de um usuário (nome, email, role)
 */
export async function atualizarUsuarioAdmin({
  userId,
  data,
}: {
  userId: string;
  data: {
    name?: string;
    email?: string;
    role?: string;
  };
}) {
  const admin = await exigirAdmin();
  const roleValidada = data.role === undefined ? undefined : schemaRole.parse(data.role);

  // Não deixar usuário alterar a própria role
  if (userId === admin.id && roleValidada && roleValidada !== admin.role) {
    throw new Error("Você não pode alterar sua própria permissão.");
  }

  // Validar email único (se estiver sendo alterado)
  if (data.email) {
    const existingUser = await prisma.user.findFirst({
      where: {
        email: data.email,
        NOT: { id: userId },
      },
    });

    if (existingUser) {
      throw new Error("Este e-mail já está em uso por outro usuário.");
    }
  }

  return await prisma.user.update({
    where: { id: userId },
    data: {
      ...(data.name && { name: data.name }),
      ...(data.email && { email: data.email }),
      ...(roleValidada && { role: roleValidada }),
      updatedAt: new Date(),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      cpf: true,
    },
  });
}

export async function removerUsuario({ usuarioId }: { usuarioId: string }) {
  const admin = await exigirAdmin();

  if (usuarioId === admin.id) {
    throw new Error("Você não pode remover a si mesmo.");
  }

  return await prisma.user.delete({
    where: { id: usuarioId },
  });
}
