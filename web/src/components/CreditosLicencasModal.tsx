import { useEffect } from 'react';
import { BookOpen, X } from 'lucide-react';
import pecasCatalogJson from '../../../content/data/pecas.json';

interface PecaLicencaEntry {
  id: string;
  nome: string;
  modelo3d: string;
  textoAlternativo: string;
  licenca: {
    tipo: string;
    autor: string;
    origem: string;
    url?: string;
  };
}

const PECAS_CATALOGO = pecasCatalogJson.pecas as PecaLicencaEntry[];

interface CreditosLicencasModalProps {
  open: boolean;
  onClose: () => void;
}

export function CreditosLicencasModal({ open, onClose }: CreditosLicencasModalProps) {
  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-creditos-licencas"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 sm:p-6"
    >
      <div className="flex max-h-[85vh] w-full max-w-4xl flex-col rounded-xl border border-slate-700 bg-slate-900 text-slate-100">
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-sky-400" aria-hidden="true" />
            <h2 id="titulo-creditos-licencas" className="text-lg font-bold text-slate-50">
              Créditos e Licenças dos Modelos 3D (RNF-14)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de créditos e licenças"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-label="Tabela de créditos e licenças dos modelos 3D"
          className="overflow-y-auto px-6 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400"
        >
          <p className="text-sm text-slate-300">
            Todos os modelos 3D do VIRTUHAR3D utilizam licenças abertas compatíveis com uso escolar
            (CC0 ou CC-BY), sem marcas comerciais registradas e com descrição acessível para
            leitores de tela.
          </p>

          <div className="mt-4 overflow-x-auto rounded-lg border border-slate-800">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950 text-slate-400">
                  <th className="px-4 py-3 font-medium">Peça / Modelo</th>
                  <th className="px-4 py-3 font-medium">Licença</th>
                  <th className="px-4 py-3 font-medium">Autor e Origem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-200">
                {PECAS_CATALOGO.map((peca) => (
                  <tr key={peca.id} className="align-top">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-100">{peca.nome}</div>
                      <div className="mt-0.5 font-mono text-xs text-slate-400">{peca.modelo3d}</div>
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-emerald-300">
                      {peca.licenca.tipo}
                    </td>
                    <td className="px-4 py-3">
                      <div>{peca.licenca.autor}</div>
                      <div className="text-xs text-slate-400">{peca.licenca.origem}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-800 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-lg bg-sky-700 px-5 text-sm font-semibold text-white hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
