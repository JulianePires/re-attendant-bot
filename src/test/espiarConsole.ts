import { inspect } from "node:util";
import { vi } from "vitest";

/**
 * Espia todo método de função de `console` (info, warn, log, error, debug, table, dir, group...)
 * e devolve tudo o que foi impresso, serializado com `util.inspect` (enxerga strings dentro de
 * Error, Map e Set) e em minúsculas. Os espiões são desfeitos por `vi.restoreAllMocks()`.
 */
export function espiarConsole() {
  const metodos = console as unknown as Record<string, (...args: unknown[]) => void>;
  const espioes = Object.keys(metodos)
    .filter((chave) => chave !== "Console" && typeof metodos[chave] === "function")
    .map((chave) => vi.spyOn(metodos, chave).mockImplementation(() => {}));

  return {
    texto: () =>
      espioes
        .flatMap((espiao) => espiao.mock.calls.flat())
        .map((arg) =>
          typeof arg === "string" ? arg : inspect(arg, { depth: null, showHidden: true })
        )
        .join("\n")
        .toLowerCase(),
  };
}
