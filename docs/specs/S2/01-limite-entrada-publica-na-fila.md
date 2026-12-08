# S2-01 · Limite na entrada pública da fila

**Sprint:** S2 · **Estimativa:** 3 h · **Branch:** `fix/limite-entrada-fila`
**Rastreabilidade:** Especificação do sistema: RF-SIS-01, RNF-SIS-22, seção 8.4, NC-03 (não há UC do `/recepcao`)

## Objetivo

A Server Action pública `registrarEEntrarNaFila` passa a recusar nome com mais de 60 caracteres, tipo de chamada inválido e excesso de entradas de uma mesma origem.

## Contexto (o Claude lê só isto)

- `src/server/actions/atendimento.ts` e `atendimento.test.ts`
- `src/lib/crm/limitador.ts`
- `src/types/index.ts` (`schemaEntradaKiosk`)
- `src/components/tablet/KioskInteractionFlow.tsx` e `src/components/tablet/checkin/EntradaNomeFila.tsx`

## Referências (context7 / doc oficial)

- Next.js 16: `headers()` de `next/headers` em Server Action
- Vercel: o cabeçalho `x-forwarded-for` é sobrescrito pela plataforma com o IP do cliente

## Requisitos

- O nome, depois de remover os espaços das pontas, tem de 2 a 60 caracteres. Fora disso, nada é gravado.
- O tipo de chamada é validado no servidor: só `normal` ou `urgente`. Fora disso, nada é gravado.
- Cada origem (IP do cliente, 1º valor de `x-forwarded-for`) faz até 30 entradas por minuto. A 31ª no mesmo minuto é recusada sem gravar atendimento nem notificação. Outras origens não são afetadas. Requisições sem IP dividem uma mesma cota.
- Toda recusa devolve o mesmo erro genérico ("Não foi possível registrar o atendimento."), sem dizer qual regra barrou. O totem mostra a mensagem atual, que orienta procurar a recepção.
- Os campos de nome do `/recepcao` e do totem de teste limitam a digitação a 60 caracteres.

## Fora de escopo

- Limite compartilhado entre instâncias (Redis ou firewall da Vercel): o limite é por instância, de melhor esforço, como em S1-04.
- Autorização de dispositivo no `/recepcao`.
- Filtro de conteúdo no nome.
- Reduzir os campos devolvidos pela action e remover o `PatientQueueForm.tsx` sem uso.

## Cenários (BDD)

```gherkin
# language: pt
Funcionalidade: Limite na entrada pública da fila

  Cenário: Paciente entra na fila com nome válido
    Dado um nome com 60 caracteres e tipo "normal"
    Quando o totem registra a entrada
    Então o atendimento é criado e a equipe é notificada

  Cenário: Nome longo demais
    Dado um nome com 61 caracteres
    Quando o totem registra a entrada
    Então a entrada é recusada com o erro genérico
    E nenhum atendimento é criado

  Cenário: Tipo de chamada inválido
    Dado o tipo de chamada "vip"
    Quando alguém chama a action diretamente
    Então a entrada é recusada com o erro genérico
    E nenhuma notificação é criada

  Cenário: Excesso de entradas da mesma origem
    Dado que uma origem já fez 30 entradas no último minuto
    Quando ela tenta a 31ª
    Então a entrada é recusada com o erro genérico
    E nenhum atendimento é criado

  Cenário: Outra origem não é afetada
    Dado que a origem A atingiu o limite
    Quando a origem B registra uma entrada
    Então o atendimento é criado

  Cenário: A cota volta depois da janela
    Dado que uma origem atingiu o limite
    Quando passa 1 minuto
    Então ela volta a registrar entradas

  Cenário: Campo do totem limita a digitação
    Dado o campo de nome do /recepcao
    Então ele aceita no máximo 60 caracteres
```

## Critérios de aceite

- [ ] Nome com 2 e 60 caracteres aceito; 1 e 61 recusados
- [ ] `tipoChamada` fora do enum recusado no servidor
- [ ] 31ª entrada por minuto da mesma origem recusada, sem gravar nada
- [ ] Erro devolvido é sempre o genérico
- [ ] Campos de nome com `maxLength` 60
- [ ] NC-03 e RNF-SIS-22 atualizadas na especificação

## Plano de testes (TDD)

| Cenário                       | Técnica             | Tipo | Arquivo                                               |
| ----------------------------- | ------------------- | ---- | ----------------------------------------------------- |
| Nome válido / longo demais    | valor limite        | unit | `src/server/actions/atendimento.test.ts`              |
| Tipo de chamada inválido      | partição            | unit | `src/server/actions/atendimento.test.ts`              |
| Excesso, outra origem, janela | transição de estado | unit | `src/server/actions/atendimento.test.ts`              |
| Campo limita a digitação      | partição            | unit | `src/components/tablet/KioskInteractionFlow.test.tsx` |

## Limites

- Até 20 arquivos (ver `.nos-ai.json`). Sem dependência nova.
