import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { obterUsuarios, removerUsuario } = vi.hoisted(() => ({
  obterUsuarios: vi.fn(),
  removerUsuario: vi.fn(),
}));

vi.mock("@/server/actions/usuarios", () => ({ obterUsuarios, removerUsuario }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import UsersList from "./UsersList";

const usuarios = [
  { id: "admin-1", name: "Ana Admin", email: "ana@clinica.com", role: "admin" },
  { id: "u-2", name: "Bruno Lima", email: "bruno@clinica.com", role: "profissional" },
  { id: "u-3", name: "Carla Souza", email: "carla@clinica.com", role: "profissional" },
];

function renderizar() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <UsersList loggedInUserId="admin-1" />
    </QueryClientProvider>
  );
}

describe("UsersList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    obterUsuarios.mockResolvedValue(usuarios);
    removerUsuario.mockResolvedValue({ id: "removido" });
  });

  it("não oferece remover a própria conta", async () => {
    renderizar();
    await screen.findByText("Bruno Lima");

    // Só os outros dois usuários têm a lixeira.
    expect(screen.getAllByRole("button")).toHaveLength(2);
  });

  it("remove exatamente o usuário cuja lixeira foi clicada", async () => {
    const usuario = userEvent.setup();
    renderizar();
    await screen.findByText("Bruno Lima");

    const [, lixeiraCarla] = screen.getAllByRole("button");
    await usuario.click(lixeiraCarla);

    const dialogo = await screen.findByRole("alertdialog");
    expect(within(dialogo).getByText("Carla Souza")).toBeInTheDocument();
    expect(screen.getAllByRole("alertdialog")).toHaveLength(1);

    await usuario.click(within(dialogo).getByRole("button", { name: "Remover" }));

    expect(removerUsuario).toHaveBeenCalledTimes(1);
    expect(removerUsuario).toHaveBeenCalledWith({ usuarioId: "u-3" });
  });
});
