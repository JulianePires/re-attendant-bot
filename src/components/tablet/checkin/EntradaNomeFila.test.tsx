import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/actions/atendimento", () => ({ registrarEEntrarNaFila: vi.fn() }));

import { EntradaNomeFila } from "./EntradaNomeFila";

describe("EntradaNomeFila", () => {
  it("limita a digitação do nome a 60 caracteres", () => {
    render(
      <EntradaNomeFila classeCartao="" classeBotao="" onConcluido={vi.fn()} onErro={vi.fn()} />
    );

    const campo = screen.getByRole("textbox", { name: "Seu nome" });

    expect(campo.getAttribute("maxlength")).toBe("60");
  });
});
