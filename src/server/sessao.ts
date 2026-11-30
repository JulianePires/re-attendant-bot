import "server-only";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { Role } from "@/types";

/**
 * Verificação de sessão para Server Actions. Toda Server Action exportada é um endpoint
 * público, então cada ação que não seja do totem ou da TV chama isto antes de tocar no banco.
 * Papéis fora da lista (por exemplo, "revoked") são recusados.
 */
const PAPEIS_DA_EQUIPE: string[] = [Role.ADMIN, Role.PROFISSIONAL];

export async function exigirEquipe() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session?.user) {
    throw new Error("Usuário não autenticado.");
  }

  if (!PAPEIS_DA_EQUIPE.includes((session.user.role || "").toLowerCase())) {
    throw new Error("Acesso restrito à equipe.");
  }

  return session.user;
}
