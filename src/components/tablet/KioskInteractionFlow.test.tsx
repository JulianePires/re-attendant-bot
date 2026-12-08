import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MotionGlobalConfig } from "framer-motion";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KioskInteractionFlow } from "./KioskInteractionFlow";

// Animações reais do framer-motion (AnimatePresence espera a saída) deixavam os
// testes lentos e intermitentes. Os testes verificam o estado final; a transição/saída
// animada do AnimatePresence não é coberta aqui.
MotionGlobalConfig.skipAnimations = true;
afterAll(() => {
  MotionGlobalConfig.skipAnimations = false;
});

vi.mock("@/hooks/useTTS", () => ({
  useTTS: () => ({ falar: vi.fn(), parar: vi.fn() }),
}));

vi.mock("@/server/actions/atendimento", () => ({
  registrarEEntrarNaFila: vi.fn(),
}));

type Handler = () => void;

function criarVisualViewportFalso(altura: number) {
  const handlers: Record<string, Set<Handler>> = {};
  const vv = {
    height: altura,
    addEventListener: vi.fn((tipo: string, h: Handler) => {
      (handlers[tipo] ??= new Set()).add(h);
    }),
    removeEventListener: vi.fn((tipo: string, h: Handler) => {
      handlers[tipo]?.delete(h);
    }),
    disparar(tipo: string) {
      handlers[tipo]?.forEach((h) => h());
    },
    ativos(tipo: string) {
      return handlers[tipo]?.size ?? 0;
    },
  };
  return vv;
}

const original = Object.getOwnPropertyDescriptor(window, "visualViewport");

function definirVisualViewport(valor: unknown) {
  Object.defineProperty(window, "visualViewport", { value: valor, configurable: true });
}

async function irParaFormulario(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /toque para iniciar/i }));
  await user.click(await screen.findByRole("button", { name: /avisar minha chegada/i }));
  return await screen.findByRole("button", { name: /voltar ao início/i });
}

// O botão "Voltar ao Início" é filho direto do contêiner que recebe o style de altura.
function areaDoFormulario(botaoVoltar: HTMLElement) {
  return botaoVoltar.parentElement as HTMLElement;
}

describe("KioskInteractionFlow - altura da área do formulário", () => {
  beforeEach(() => {
    definirVisualViewport(undefined);
  });

  afterEach(() => {
    if (original) Object.defineProperty(window, "visualViewport", original);
    else delete (window as unknown as Record<string, unknown>).visualViewport;
  });

  it("usa a altura do visualViewport ao entrar no formulário", async () => {
    const vv = criarVisualViewportFalso(500);
    definirVisualViewport(vv);
    const user = userEvent.setup();
    render(<KioskInteractionFlow />);

    const voltar = await irParaFormulario(user);

    expect(areaDoFormulario(voltar).style.height).toBe("500px");
  });

  it.each(["resize", "scroll"])(
    "acompanha a nova altura quando o visualViewport dispara %s",
    async (evento) => {
      const vv = criarVisualViewportFalso(500);
      definirVisualViewport(vv);
      const user = userEvent.setup();
      render(<KioskInteractionFlow />);
      const voltar = await irParaFormulario(user);

      vv.height = 320;
      act(() => vv.disparar(evento));

      expect(areaDoFormulario(voltar).style.height).toBe("320px");
    }
  );

  it("usa a altura nova ao reentrar no formulário depois de voltar ao início", async () => {
    const vv = criarVisualViewportFalso(500);
    definirVisualViewport(vv);
    const user = userEvent.setup();
    render(<KioskInteractionFlow />);
    const voltar = await irParaFormulario(user);

    await user.click(voltar);
    await screen.findByRole("button", { name: /toque para iniciar/i });
    vv.height = 280;
    const voltar2 = await irParaFormulario(user);

    expect(areaDoFormulario(voltar2).style.height).toBe("280px");
  });

  it("usa height 100% quando não há visualViewport", async () => {
    definirVisualViewport(undefined);
    const user = userEvent.setup();
    render(<KioskInteractionFlow />);

    const voltar = await irParaFormulario(user);

    expect(areaDoFormulario(voltar).style.height).toBe("100%");
  });

  it("remove os listeners resize e scroll do visualViewport ao sair do formulário", async () => {
    const vv = criarVisualViewportFalso(500);
    definirVisualViewport(vv);
    const user = userEvent.setup();
    render(<KioskInteractionFlow />);
    const voltar = await irParaFormulario(user);
    expect(vv.ativos("resize")).toBe(1);
    expect(vv.ativos("scroll")).toBe(1);

    await user.click(voltar);
    await screen.findByRole("button", { name: /toque para iniciar/i });

    expect(vv.ativos("resize")).toBe(0);
    expect(vv.ativos("scroll")).toBe(0);
  });

  it("não reaproveita a altura antiga ao reentrar sem visualViewport", async () => {
    definirVisualViewport(criarVisualViewportFalso(500));
    const user = userEvent.setup();
    render(<KioskInteractionFlow />);
    const voltar = await irParaFormulario(user);
    expect(areaDoFormulario(voltar).style.height).toBe("500px");

    await user.click(voltar);
    await screen.findByRole("button", { name: /toque para iniciar/i });
    definirVisualViewport(undefined);
    const voltar2 = await irParaFormulario(user);

    expect(areaDoFormulario(voltar2).style.height).toBe("100%");
  });

  it("remove os listeners ao desmontar dentro do formulário", async () => {
    const vv = criarVisualViewportFalso(500);
    definirVisualViewport(vv);
    const user = userEvent.setup();
    const { unmount } = render(<KioskInteractionFlow />);
    await irParaFormulario(user);
    expect(vv.ativos("resize")).toBe(1);
    expect(vv.ativos("scroll")).toBe(1);

    unmount();

    expect(vv.ativos("resize")).toBe(0);
    expect(vv.ativos("scroll")).toBe(0);
  });
});

describe("KioskInteractionFlow - campo de nome", () => {
  it("limita a digitação do nome a 60 caracteres", async () => {
    definirVisualViewport(undefined);
    const user = userEvent.setup();
    render(<KioskInteractionFlow />);
    await irParaFormulario(user);

    const campo = screen.getByRole("textbox");

    expect(campo.getAttribute("maxlength")).toBe("60");
  });
});
