import { describe, expect, it } from 'vitest';
import { embaralharOpcoes } from './shuffleOptions.js';

describe('embaralharOpcoes', () => {
  it('embaralha deterministicamente preservando todos os textos e índices originais', () => {
    const opcoes = ['Opção A', 'Opção B', 'Opção C', 'Opção D'];
    const r1 = embaralharOpcoes(opcoes, 'sessao-abc-q1');
    const r2 = embaralharOpcoes(opcoes, 'sessao-abc-q1');

    expect(r1).toEqual(r2);
    expect(r1).toHaveLength(4);
    expect(r1.map((o) => o.indiceOriginal).sort()).toEqual([0, 1, 2, 3]);
    for (const item of r1) {
      expect(item.texto).toBe(opcoes[item.indiceOriginal]);
    }
  });
});
