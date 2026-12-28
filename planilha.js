// Ligação opcional com a planilha do Google (veja o PASSO-A-PASSO, etapa 5).
import { estado, config, gravarSemHistorico, mudar } from './dados.js';
import { chaveGas } from './regras.js';

export const ligada = () => /^https:\/\/script\.google\.com\/.+\/exec$/.test(config().planilhaUrl || '');
export const emDia = mes => { const g = estado.gas[mes]; return !g || g.planilha?.chave === chaveGas(g); };

async function chamar(corpo) {
  // text/plain evita uma verificação que o Google Apps Script não responde
  const r = await fetch(config().planilhaUrl, {
    method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ senha: config().planilhaSenha || '', ...corpo }),
  });
  const j = await r.json();
  if (!j.ok) throw new Error(j.erro || 'A planilha não respondeu como esperado.');
  return j;
}
export const testar = () => chamar({ acao: 'teste' });

export async function enviarMes(mes) {
  const g = estado.gas[mes], chave = chaveGas(g);
  const j = await chamar({ acao: 'gas', ano: +mes.slice(0, 4), mes: +mes.slice(5), leituras: g.leituras || {} });
  gravarSemHistorico([mudar('gas', mes, { planilha: { em: Date.now(), chave } })]);
  return j;
}

// Manda sozinho, alguns segundos depois da última leitura
let relogio, ocupado = false;
export function agendar() {
  clearTimeout(relogio);
  if (!ligada()) return;
  relogio = setTimeout(async () => {
    if (ocupado || !navigator.onLine) return;
    ocupado = true;
    try { for (const mes of Object.keys(estado.gas)) if (!emDia(mes)) await enviarMes(mes); }
    catch (e) { console.warn('Planilha:', e.message); }
    ocupado = false;
  }, 6000);
}
