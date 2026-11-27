export interface OpcaoEmbaralhada {
  texto: string;
  indiceOriginal: number;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Embaralha as alternativas de uma questão de forma determinística a partir de uma semente
 * (ex.: sessaoId + questaoId), preservando `indiceOriginal` para validação do gabarito.
 */
export function embaralharOpcoes(opcoes: string[], semente: string): OpcaoEmbaralhada[] {
  const itens: OpcaoEmbaralhada[] = opcoes.map((texto, indiceOriginal) => ({
    texto,
    indiceOriginal,
  }));

  let state = hashSeed(semente) || 1;
  for (let i = itens.length - 1; i > 0; i -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = itens[i];
    const swap = itens[j];
    if (tmp && swap) {
      itens[i] = swap;
      itens[j] = tmp;
    }
  }

  return itens;
}
