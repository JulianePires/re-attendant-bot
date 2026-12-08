import { render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { espiarConsole } from "@/test/espiarConsole";
import { toast } from "sonner";
import { obterResumoAtendimento } from "@/server/actions/atendimento";
import { useNotificationListener } from "./useNotificationListener";

type ManipuladorEvento = (payload: { new?: unknown; old?: unknown }) => void | Promise<void>;

// Dois canais (atendimento e notificacao): handlers indexados pela tabela assinada.
const mocks = vi.hoisted(() => {
  const handlers: Record<string, ManipuladorEvento | undefined> = {};

  const criarCanal = () => {
    const canal = {
      on: vi.fn((_: string, filter: { table: string }, callback: ManipuladorEvento) => {
        handlers[filter.table] = callback;
        return canal;
      }),
      subscribe: vi.fn(() => canal),
    };
    return canal;
  };

  const supabase = {
    channel: vi.fn(() => criarCanal()),
    removeChannel: vi.fn(() => Promise.resolve("ok")),
  };

  return { handlers, supabase };
});

vi.mock("@/lib/supabase-client", () => ({
  supabase: mocks.supabase,
  CANAL_FILA: "public:Atendimento",
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), info: vi.fn() } }));
vi.mock("./useNotificationSound", () => ({ useNotificationSound: () => vi.fn() }));
vi.mock("@/server/actions/atendimento", () => ({
  obterResumoAtendimento: vi.fn(() => Promise.resolve(null)),
}));

function HookDeTeste() {
  useNotificationListener();
  return null;
}

function renderizarHook(queryClient: QueryClient) {
  return render(
    <QueryClientProvider client={queryClient}>
      <HookDeTeste />
    </QueryClientProvider>
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

beforeEach(() => {
  for (const key of Object.keys(mocks.handlers)) delete mocks.handlers[key];
  vi.clearAllMocks();
});

describe("useNotificationListener: logs do console não expõem dados do paciente", () => {
  const linha = {
    id: "s1",
    nomePaciente: "Paciente Sigiloso Teste",
    consultaHash: "hash-sigiloso-123",
    tipoChamada: "normal",
    status: "aguardando",
    criadoEm: "2026-03-17T10:00:00.000Z",
  };
  const sensiveis = ["Paciente Sigiloso Teste", "hash-sigiloso-123"];

  const casos: [string, string, { new?: unknown; old?: unknown }][] = [
    ["INSERT", "atendimento", { new: linha }],
    ["INSERT", "notificacao", { new: { ...linha, mensagem: "Paciente Sigiloso Teste" } }],
  ];

  it.each(casos)(
    "não loga o conteúdo da linha em %s na tabela %s",
    async (_evento, tabela, payload) => {
      const consoleEspiado = espiarConsole();
      renderizarHook(new QueryClient());
      await waitFor(() => expect(mocks.handlers[tabela]).toBeTypeOf("function"));

      await mocks.handlers[tabela]?.(payload);

      const argumentos = consoleEspiado.texto();
      for (const segredo of sensiveis) expect(argumentos).not.toContain(segredo.toLowerCase());
    }
  );
});

describe("useNotificationListener: ramo do toast com resumo buscado no servidor", () => {
  it("não loga o nome do paciente obtido por obterResumoAtendimento ao avisar a equipe", async () => {
    vi.mocked(obterResumoAtendimento).mockResolvedValueOnce({
      nomePaciente: "Paciente Sigiloso Teste",
      tipoChamada: "normal",
    } as Awaited<ReturnType<typeof obterResumoAtendimento>>);
    const consoleEspiado = espiarConsole();
    renderizarHook(new QueryClient());
    await waitFor(() => expect(mocks.handlers.atendimento).toBeTypeOf("function"));

    await mocks.handlers.atendimento?.({
      new: { id: "s1", consultaHash: "hash-sigiloso-123", tipoChamada: "normal" },
    });

    expect(toast.info).toHaveBeenCalledWith(
      expect.stringContaining("Paciente Sigiloso Teste"),
      expect.anything()
    );
    const texto = consoleEspiado.texto();
    expect(texto).not.toContain("paciente sigiloso teste");
    expect(texto).not.toContain("hash-sigiloso-123");
  });
});

describe("useNotificationListener: notificações", () => {
  it("invalida ['notificacoes'] ao receber INSERT em notificacao", async () => {
    const queryClient = new QueryClient();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    vi.spyOn(console, "info").mockImplementation(() => {});
    renderizarHook(queryClient);
    await waitFor(() => expect(mocks.handlers.notificacao).toBeTypeOf("function"));

    await mocks.handlers.notificacao?.({ new: { id: "n1" } });

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ["notificacoes"],
      refetchType: "active",
    });
  });
});
