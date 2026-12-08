import { beforeEach, describe, expect, it, vi } from "vitest";

import { criarLimitador, limitadorBuscas } from "./limitador";

describe("limitador - Limite de buscas por minuto", () => {
  let agora: number;
  const relogio = () => agora;

  beforeEach(() => {
    agora = 1_000_000;
  });

  it("allows the 10th search in the window", () => {
    const limitador = criarLimitador({ maximo: 10, janelaMs: 60_000, agora: relogio });
    let ultima = false;
    for (let i = 0; i < 10; i++) ultima = limitador.permitir("tablet-1");
    expect(ultima).toBe(true);
  });

  it("blocks the 11th search in the window", () => {
    const limitador = criarLimitador({ maximo: 10, janelaMs: 60_000, agora: relogio });
    for (let i = 0; i < 10; i++) limitador.permitir("tablet-1");
    expect(limitador.permitir("tablet-1")).toBe(false);
  });

  it("keeps blocking further searches after the limit", () => {
    const limitador = criarLimitador({ maximo: 2, janelaMs: 60_000, agora: relogio });
    limitador.permitir("tablet-1");
    limitador.permitir("tablet-1");
    expect(limitador.permitir("tablet-1")).toBe(false);
    expect(limitador.permitir("tablet-1")).toBe(false);
  });

  it("counts each device separately", () => {
    const limitador = criarLimitador({ maximo: 10, janelaMs: 60_000, agora: relogio });
    for (let i = 0; i < 10; i++) limitador.permitir("tablet-1");
    expect(limitador.permitir("tablet-1")).toBe(false);
    expect(limitador.permitir("tablet-2")).toBe(true);
  });

  it("opens the window at the first call, not at creation", () => {
    const limitador = criarLimitador({ maximo: 1, janelaMs: 60_000, agora: relogio });
    agora += 500_000;
    expect(limitador.permitir("tablet-1")).toBe(true);
    agora += 59_999;
    expect(limitador.permitir("tablet-1")).toBe(false);
  });
});

describe("limitador - Limite renovado depois de um minuto", () => {
  it("still blocks at 59_999 ms after the window opened", () => {
    let agora = 5_000;
    const limitador = criarLimitador({ maximo: 10, janelaMs: 60_000, agora: () => agora });
    for (let i = 0; i < 10; i++) limitador.permitir("tablet-1");
    agora = 5_000 + 59_999;
    expect(limitador.permitir("tablet-1")).toBe(false);
  });

  it("allows again at exactly 60_000 ms after the window opened", () => {
    let agora = 5_000;
    const limitador = criarLimitador({ maximo: 10, janelaMs: 60_000, agora: () => agora });
    for (let i = 0; i < 10; i++) limitador.permitir("tablet-1");
    agora = 5_000 + 60_000;
    expect(limitador.permitir("tablet-1")).toBe(true);
  });

  it("starts a fresh count after the renewal", () => {
    let agora = 0;
    const limitador = criarLimitador({ maximo: 2, janelaMs: 60_000, agora: () => agora });
    limitador.permitir("tablet-1");
    limitador.permitir("tablet-1");
    agora = 60_000;
    expect(limitador.permitir("tablet-1")).toBe(true);
    expect(limitador.permitir("tablet-1")).toBe(true);
    expect(limitador.permitir("tablet-1")).toBe(false);
  });
});

describe("limitador - Janelas independentes por chave", () => {
  it("restarts an expired key with a fresh count even after other keys were used", () => {
    let agora = 0;
    const limitador = criarLimitador({ maximo: 3, janelaMs: 60_000, agora: () => agora });
    for (let i = 0; i < 3; i++) limitador.permitir("A");
    expect(limitador.permitir("A")).toBe(false);

    agora = 30_000;
    limitador.permitir("B");

    agora = 60_000;
    const resultados = Array.from({ length: 4 }, () => limitador.permitir("A"));
    expect(resultados).toEqual([true, true, true, false]);
  });

  it("keeps a still-valid window blocked until it expires, despite cleanup triggered by other keys", () => {
    let agora = 0;
    const limitador = criarLimitador({ maximo: 2, janelaMs: 60_000, agora: () => agora });
    limitador.permitir("A");

    agora = 30_000;
    limitador.permitir("B");
    limitador.permitir("B");
    expect(limitador.permitir("B")).toBe(false);

    agora = 60_000;
    limitador.permitir("A");
    expect(limitador.permitir("B")).toBe(false);

    agora = 89_999;
    expect(limitador.permitir("B")).toBe(false);

    agora = 90_000;
    expect(limitador.permitir("B")).toBe(true);
  });

  it("does not scan every key on each call under a burst with a fixed clock", () => {
    const limitador = criarLimitador({ maximo: 5, janelaMs: 60_000, agora: () => 1_000 });
    const espiao = vi.spyOn(Map.prototype, Symbol.iterator);
    try {
      for (let i = 0; i < 20_000; i++) limitador.permitir(`ip-${i}`);
      for (let i = 0; i < 20_000; i++) limitador.permitir("ip-unico");
      expect(espiao.mock.calls.length).toBeLessThanOrEqual(5);
    } finally {
      espiao.mockRestore();
    }
  });
});

describe("limitador reiniciar", () => {
  it("clears the counts of every device", () => {
    const limitador = criarLimitador({ maximo: 1, janelaMs: 60_000, agora: () => 0 });
    limitador.permitir("tablet-1");
    limitador.permitir("tablet-2");
    expect(limitador.permitir("tablet-1")).toBe(false);
    expect(limitador.permitir("tablet-2")).toBe(false);

    limitador.reiniciar();

    expect(limitador.permitir("tablet-1")).toBe(true);
    expect(limitador.permitir("tablet-2")).toBe(true);
  });
});

describe("limitadorBuscas", () => {
  it("allows 10 searches and blocks the 11th", () => {
    limitadorBuscas.reiniciar();
    const resultados = Array.from({ length: 11 }, () => limitadorBuscas.permitir("tablet-teste"));
    expect(resultados.slice(0, 10).every(Boolean)).toBe(true);
    expect(resultados[10]).toBe(false);
    limitadorBuscas.reiniciar();
  });
});
