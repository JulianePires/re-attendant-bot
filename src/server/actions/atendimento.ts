"use server";

import { limitadorEntradaFila } from "@/lib/crm/limitador";
import { prisma } from "@/lib/prisma";
import { criarNotificacoesParaEquipe } from "@/server/fila";
import { obterIpOrigem } from "@/server/origem";
import { exigirEquipe } from "@/server/sessao";
import { obterTurnoAtual } from "@/lib/utils/turnos";
import { schemaEntradaKiosk, StatusAtendimento, TipoChamada, TipoChamadaValue } from "@/types";
import { z } from "zod";

const schemaAtendimentoId = z.string().cuid("ID de atendimento inválido");

// Schema simplificado: atendimento não tem mais relação com User
const schemaAtendimentoNaFila = z.object({
  id: z.string(),
  nomePaciente: z.string(),
  tipoChamada: z.enum([TipoChamada.NORMAL, TipoChamada.URGENTE]),
  status: z.enum([StatusAtendimento.AGUARDANDO, StatusAtendimento.FINALIZADO]),
  criadoEm: z.date(),
  finalizadoEm: z.date().nullable(),
});

/**
 * AÇÃO PRINCIPAL DO KIOSK
 * Registra um novo atendimento na fila.
 * Não cria usuário - salva o nome direto no atendimento.
 */
export async function registrarEEntrarNaFila(dados: {
  nome: string;
  tipoChamada: TipoChamadaValue;
  /** Só o totem de teste envia; sem ele, as notificações ficam como no /recepcao. */
  semAgendamento?: boolean;
}) {
  try {
    // A action é pública: o tipo da assinatura não vale para quem a chama direto.
    const { nome: nomePaciente, tipoChamada } = schemaEntradaKiosk.parse(dados);

    if (!limitadorEntradaFila.permitir(await obterIpOrigem())) {
      throw new Error("Limite de entradas por origem atingido.");
    }

    // Cria o atendimento diretamente, sem relação com User
    const atendimento = await prisma.atendimento.create({
      data: {
        nomePaciente,
        tipoChamada,
        status: StatusAtendimento.AGUARDANDO,
      },
    });

    // Notifica os profissionais
    await criarNotificacoesParaEquipe(prisma, {
      nomePaciente,
      tipoChamada,
      semAgendamento: dados.semAgendamento === true,
    });

    return atendimento;
  } catch (error) {
    console.error("[registrarEEntrarNaFila]", error);
    throw new Error("Não foi possível registrar o atendimento.");
  }
}

export async function finalizarAtendimento(atendimentoId: string) {
  await exigirEquipe();

  try {
    const atendimentoIdValidado = schemaAtendimentoId.parse(atendimentoId);

    return await prisma.atendimento.update({
      where: { id: atendimentoIdValidado },
      data: {
        status: StatusAtendimento.FINALIZADO,
        finalizadoEm: new Date(),
      },
    });
  } catch (error) {
    console.error("[finalizarAtendimento]", error);
    throw new Error("Não foi possível finalizar o atendimento.");
  }
}

export async function obterFilaAtiva() {
  await exigirEquipe();

  try {
    const atendimentos = await prisma.atendimento.findMany({
      where: { status: StatusAtendimento.AGUARDANDO },
      orderBy: [{ tipoChamada: "desc" }, { criadoEm: "asc" }],
      select: {
        id: true,
        nomePaciente: true,
        tipoChamada: true,
        status: true,
        criadoEm: true,
        finalizadoEm: true,
      },
    });

    return atendimentos.map((item) => schemaAtendimentoNaFila.parse(item));
  } catch (error) {
    console.error("[obterFilaAtiva]", error);
    throw new Error("Não foi possível carregar a fila ativa.");
  }
}

/**
 * AÇÃO PÚBLICA PARA TELA DA TV
 * Retorna fila ativa sem verificação de sessão (acesso anônimo)
 * Utilizada pela tela pública /tv que será exibida na sala de espera
 */
export async function obterFilaPublica() {
  try {
    const atendimentos = await prisma.atendimento.findMany({
      where: { status: StatusAtendimento.AGUARDANDO },
      orderBy: [{ tipoChamada: "desc" }, { criadoEm: "asc" }],
      select: {
        id: true,
        nomePaciente: true,
        tipoChamada: true,
        status: true,
        criadoEm: true,
        finalizadoEm: true,
      },
    });

    return atendimentos.map((item) => schemaAtendimentoNaFila.parse(item));
  } catch (error) {
    console.error("[obterFilaPublica]", error);
    throw new Error("Não foi possível carregar a fila pública.");
  }
}

export async function obterAtendimentosDoDia() {
  await exigirEquipe();

  try {
    const turnoAtual = obterTurnoAtual(new Date());

    const atendimentos = await prisma.atendimento.findMany({
      where: {
        status: StatusAtendimento.FINALIZADO,
        arquivadoTurno: false,
        finalizadoEm: {
          gte: turnoAtual.inicio,
          lte: turnoAtual.fim,
        },
      },
      orderBy: { finalizadoEm: "desc" },
      select: {
        id: true,
        nomePaciente: true,
        tipoChamada: true,
        status: true,
        criadoEm: true,
        finalizadoEm: true,
      },
    });

    return atendimentos.map((item) => schemaAtendimentoNaFila.parse(item));
  } catch (error) {
    console.error("[obterAtendimentosDoDia]", error);
    throw new Error("Não foi possível carregar os atendimentos do dia.");
  }
}

export async function arquivarAtendimentosDoTurno() {
  await exigirEquipe();

  try {
    const turnoAtual = obterTurnoAtual(new Date());

    const resultado = await prisma.atendimento.updateMany({
      where: {
        status: StatusAtendimento.FINALIZADO,
        arquivadoTurno: false,
        finalizadoEm: {
          gte: turnoAtual.inicio,
          lte: turnoAtual.fim,
        },
      },
      data: {
        arquivadoTurno: true,
      },
    });

    return {
      totalArquivados: resultado.count,
      turno: turnoAtual,
    };
  } catch (error) {
    console.error("[arquivarAtendimentosDoTurno]", error);
    throw new Error("Não foi possível limpar os atendimentos do turno.");
  }
}

export async function obterResumoAtendimento(atendimentoId: string) {
  await exigirEquipe();

  try {
    const atendimentoIdValidado = schemaAtendimentoId.parse(atendimentoId);

    const atendimento = await prisma.atendimento.findUnique({
      where: { id: atendimentoIdValidado },
      select: {
        nomePaciente: true,
        tipoChamada: true,
      },
    });

    if (!atendimento) {
      return null;
    }

    return {
      nomePaciente: atendimento.nomePaciente,
      tipoChamada: atendimento.tipoChamada as TipoChamadaValue,
    };
  } catch (error) {
    console.error("[obterResumoAtendimento]", error);
    return null;
  }
}
