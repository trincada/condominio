// Ligação opcional com as duas planilhas do Google (PASSO-A-PASSO, etapa 5).
// Vai só do aplicativo para as planilhas.
import { estado, config, gravarSemHistorico, mudar } from './dados.js';
import { chaveGas, mesParaPlanilha, mesDe } from './regras.js';

export const ligada = () => /^https:\/\/script\.google\.com\/.+\/exec$/.test(config().planilhaUrl || '');
export let erro = '';

const gasEmDia = mes => estado.gas[mes].planilha?.chave === chaveGas(estado.gas[mes]);
const saloes = mes => mesParaPlanilha(estado.reservas, estado.mudancas, mes);
const guardado = mes => config().planilhaSaloes?.[mes];
const mesesSaloes = () => [...new Set([
  ...Object.values(estado.reservas), ...Object.values(estado.mudancas)].map(x => mesDe(x.data)).concat(Object.keys(config().planilhaSaloes || {})))].sort();
const saloesEmDia = mes => {
  const d = saloes(mes), g = guardado(mes);
  return g ? g === JSON.stringify(d) : !d.reservas.length && !d.mudancas.length;
};
export const pendentes = () => [
  ...Object.keys(estado.gas).filter(m => !gasEmDia(m)).sort().map(m => ['gas', m]),
  ...mesesSaloes().filter(m => !saloesEmDia(m)).map(m => ['saloes', m]),
];

async function chamar(corpo) {
  // text/plain evita uma verificação que o Google Apps Script não responde
  let r;
  try {
    r = await fetch(config().planilhaUrl, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ senha: config().planilhaSenha || '', ...corpo }),
    });
  } catch { throw new Error('sem resposta do Google. Confira a internet e se "Quem pode acessar" está em "Qualquer pessoa".'); }
  let j;
  try { j = await r.json(); } catch { throw new Error('o endereço do script não respondeu como esperado. Confira a implantação.'); }
  if (!j.ok) throw new Error(j.erro || 'resposta inesperada.');
  return j;
}
export const testar = () => chamar({ acao: 'teste' });

async function enviar(tipo, mes) {
  const quando = { ano: +mes.slice(0, 4), mes: +mes.slice(5) };
  if (tipo === 'gas') {
    const g = estado.gas[mes], chave = chaveGas(g);
    await chamar({ acao: 'gas', ...quando, leituras: g.leituras || {} });
    gravarSemHistorico([mudar('gas', mes, { planilha: { em: Date.now(), chave } })]);
  } else {
    const d = saloes(mes);
    await chamar({ acao: 'saloes', ...quando, ...d });
    gravarSemHistorico([mudar('config', 'geral', { [`planilhaSaloes.${mes}`]: JSON.stringify(d) })]);
  }
}

// Manda tudo que falta. Devolve quantos meses foram atualizados.
let andamento = null;
export function sincronizar() {
  return andamento ??= (async () => {
    let n = 0;
    try {
      for (const [tipo, mes] of pendentes()) { await enviar(tipo, mes); n++; }
      erro = '';
      return n;
    } catch (e) { erro = e.message; throw e; } finally { andamento = null; }
  })();
}

// Depois de mexer aqui espera 5 s. Se a mudança veio de outro aparelho, espera
// mais, porque normalmente ele mesmo já atualiza a planilha.
let relogio, prazo = Infinity;
export function agendar(espera = 5000, aoTerminar = () => {}) {
  if (!ligada() || !pendentes().length) return;
  const fim = Date.now() + espera;
  if (espera > 5000 && prazo < Infinity) return;
  clearTimeout(relogio); prazo = fim;
  relogio = setTimeout(async () => {
    prazo = Infinity;
    if (!navigator.onLine) return;
    try { await sincronizar(); } catch (e) { console.warn('Planilha:', e.message); }
    aoTerminar();
  }, espera);
}
