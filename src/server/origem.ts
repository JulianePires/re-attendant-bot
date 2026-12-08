import "server-only";

import { headers } from "next/headers";

/**
 * IP do cliente para limitar endpoints públicos. Na Vercel o 1º valor de
 * x-forwarded-for é o IP real, porque a plataforma sobrescreve o cabeçalho.
 * Sem cabeçalho, todas as requisições dividem a mesma cota.
 */
export async function obterIpOrigem(): Promise<string> {
  const encaminhado = (await headers()).get("x-forwarded-for");
  return encaminhado?.split(",")[0]?.trim() || "desconhecido";
}
