import { inspect } from "node:util";
import { vi } from "vitest";

type MetodosDoConsole = Record<string, (...args: unknown[]) => void>;

/** Nomes de métodos de função do console, inclusive não enumeráveis e herdados do protótipo. */
function nomesDeMetodos(alvo: MetodosDoConsole): string[] {
  const nomes = new Set<string>(Object.keys(alvo));
  for (
    let atual: object | null = alvo;
    atual && atual !== Object.prototype;
    atual = Object.getPrototypeOf(atual)
  ) {
    for (const nome of Object.getOwnPropertyNames(atual)) nomes.add(nome);
  }
  return [...nomes].filter((nome) => {
    if (nome === "Console" || nome === "constructor") return false;
    const descritor = Object.getOwnPropertyDescriptor(alvo, nome);
    return typeof (descritor ? descritor.value : alvo[nome]) === "function";
  });
}

/**
 * Espia todo método de função de `console` (info, warn, log, error, debug, table, dir, group...),
 * inclusive os não enumeráveis ou herdados, e devolve tudo o que foi impresso, serializado com
 * `util.inspect` (enxerga strings dentro de Error, Map e Set) e em minúsculas. Os espiões são
 * desfeitos por `vi.restoreAllMocks()`.
 */
export function espiarConsole() {
  const metodos = console as unknown as MetodosDoConsole;
  const espioes = nomesDeMetodos(metodos).map((nome) =>
    vi.spyOn(metodos, nome).mockImplementation(() => {})
  );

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
