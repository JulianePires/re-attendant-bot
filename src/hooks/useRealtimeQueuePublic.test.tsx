import { render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { espiarConsole } from "@/test/espiarConsole";
import { FILA_PUBLICA_QUERY_KEY, useRealtimeQueuePublic } from "./useRealtimeQueuePublic";

type ManipuladorEvento = (payload: { new?: unknown; old?: unknown }) => void;

const mocks = vi.hoisted(() => {
  const handlers: Record<string, ManipuladorEvento | undefined> = {};

  const channel = {
    on: vi.fn((_: string, filter: { event: string }, callback: ManipuladorEvento) => {
      handlers[filter.event] = callback;
      return channel;
    }),
    subscribe: vi.fn(() => channel),
    unsubscribe: vi.fn(() => Promise.resolve("ok")),
  };

  const supabase = {
    channel: vi.fn(() => channel),
    removeChannel: vi.fn(() => Promise.resolve("ok")),
  };

  return { handlers, channel, supabase };
});

vi.mock("@/lib/supabase-client", () => ({
  supabase: mocks.supabase,
  CANAL_FILA: "public:Atendimento",
}));

function HookDeTeste() {
  useRealtimeQueuePublic();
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

describe("useRealtimeQueuePublic: logs do console não expõem dados do paciente", () => {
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
    ["INSERT", "linha completa", { new: linha }],
    ["UPDATE", "linha completa", { new: linha }],
    ["UPDATE", "linha finalizada", { new: { ...linha, status: "finalizado" } }],
    ["DELETE", "linha removida", { old: linha }],
  ];

  it.each(casos)("não loga o conteúdo da linha em %s (%s)", async (evento, _cenario, payload) => {
    const consoleEspiado = espiarConsole();
    renderizarHook(new QueryClient());
    await waitFor(() => expect(mocks.handlers[evento]).toBeTypeOf("function"));

    mocks.handlers[evento]?.(payload);

    const argumentos = consoleEspiado.texto();
    for (const segredo of sensiveis) expect(argumentos).not.toContain(segredo.toLowerCase());
  });
});

describe("useRealtimeQueuePublic: fila pública", () => {
  const novo = (id: string, criadoEm: string, tipoChamada = "normal") => ({
    id,
    nomePaciente: `Paciente ${id}`,
    tipoChamada,
    status: "aguardando",
    criadoEm,
  });
  const ids = (queryClient: QueryClient) =>
    (queryClient.getQueryData<{ id: string }[]>(FILA_PUBLICA_QUERY_KEY) ?? []).map((i) => i.id);

  it("adiciona na filaPublica ao receber INSERT e remove no DELETE", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const queryClient = new QueryClient();
    queryClient.setQueryData(FILA_PUBLICA_QUERY_KEY, []);
    renderizarHook(queryClient);
    await waitFor(() => expect(mocks.handlers.INSERT).toBeTypeOf("function"));

    mocks.handlers.INSERT?.({ new: novo("n1", "2026-03-17T10:00:00.000Z") });
    mocks.handlers.INSERT?.({ new: novo("u1", "2026-03-17T10:01:00.000Z", "urgente") });

    expect(ids(queryClient)).toEqual(["u1", "n1"]);

    mocks.handlers.DELETE?.({ old: { id: "u1" } });

    expect(ids(queryClient)).toEqual(["n1"]);
  });
});
