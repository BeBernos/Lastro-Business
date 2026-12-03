// v11.17 (A3): o formato da lista de ideias (feedback/ideias.md), o mesmo no app e no Worker — o Worker grava as ideias de
// quem não tem o token do GitHub (o Rafael, o computador sem configurar), mandadas cifradas com a chave da família.
export const CAMINHO_FEEDBACK = 'feedback/ideias.md';
export const CABECALHO_FEEDBACK = '# Ideias e feedback do Lastro\n\nAnotadas no app (menu ⋮ → Ideias e feedback). O Claude lê esta lista no começo de cada sessão\ne marca [x] o que já entrou numa versão (com o número dela).\n';
export const linhaFeedback = f => {
  const d = new Date(f.em);
  const quando = `${d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })} ${d.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })}`;
  const prints = (f.links || []).map((l, i) => ` ![print ${i + 1}](${l})`).join('');
  return `- [ ] ${f.texto.replace(/\s*\n\s*/g, ' / ')}${prints}\n  <sub>${quando} · v${f.versao}${f.tela ? ` · ${f.tela}` : ''}</sub>`;
};
// nome do print no repositório (feedback/imagens/…), pelo horário da ideia
export const nomePrint = (em, i) => `imagens/${String(em).replace(/[^0-9]/g, '').slice(0, 14)}-${i + 1}.jpg`;
