// Armazenamento: Firestore (com cópia offline no aparelho) ou, sem
// configuração, só o aparelho (modo teste).
//
// Toda alteração passa por aplicar(), que grava o dado e a linha do histórico
// juntos. É isso que permite desfazer qualquer coisa.
import { firebaseConfig } from './firebase-config.js';

export const nuvem = !!firebaseConfig.projectId && !Object.values(firebaseConfig).some(v => /COLE_AQUI/.test(v));
const COLECOES = ['config', 'gas', 'reservas', 'mudancas', 'envios'];

export const estado = {
  pronto: false, erro: '',
  pendente: false, online: navigator.onLine,
  config: {}, gas: {}, reservas: {}, mudancas: {}, envios: {}, historico: {},
};
export const config = () => estado.config.geral || {};
export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

let avisar = () => {};
let aoFalhar = () => {};
let banco;

// ---------- caminhos ("leituras.101") ----------
const ler = (obj, caminho) => caminho.split('.').reduce((o, k) => o?.[k], obj) ?? null;
function escrever(obj, caminho, valor) {
  const partes = caminho.split('.'), fim = partes.pop();
  let o = obj;
  for (const p of partes) o = o[p] ??= {};
  if (valor === null) delete o[fim]; else o[fim] = valor;
}
const copia = x => x == null ? null : JSON.parse(JSON.stringify(x));
// Compara sem depender da ordem dos campos (o Firestore devolve em outra ordem)
const ordenado = x => x && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.keys(x).sort().filter(k => x[k] != null).map(k => [k, ordenado(x[k])])) : x ?? null;
const igual = (a, b) => JSON.stringify(ordenado(a)) === JSON.stringify(ordenado(b));

// ---------- montar alterações ----------
export function criar(col, dados, id = novoId()) {
  return { col, id, inteiro: true, antes: null, depois: ordenado({ criadoEm: Date.now(), ...dados }) };
}
export function mudar(col, id, campos) {
  const doc = estado[col][id];
  const antes = {}, depois = {};
  for (const [c, v] of Object.entries(campos)) {
    const valor = v === '' || v === undefined ? null : v;
    if (igual(ler(doc, c), valor)) continue;
    antes[c] = copia(ler(doc, c));
    depois[c] = copia(valor);
  }
  return { col, id, antes, depois };
}

function aplicarLocal({ col, id, inteiro, depois }) {
  if (inteiro) {
    if (depois) estado[col][id] = copia(depois); else delete estado[col][id];
  } else {
    const doc = estado[col][id] ? copia(estado[col][id]) : {};
    for (const [c, v] of Object.entries(depois)) escrever(doc, c, copia(v));
    estado[col][id] = doc;
  }
}

// ---------- alterar, desfazer, refazer ----------
let ultimaMexida = 0;
export const mexeuAqui = () => Date.now() - ultimaMexida < 4000;
const pilhaDesfazer = [], pilhaRefazer = [];
export const podeDesfazer = () => pilhaDesfazer.at(-1) || null;
export const podeRefazer = () => pilhaRefazer.at(-1) || null;

export function aplicar(descricao, mudancas, extra = {}) {
  const uteis = mudancas.filter(m => m && (m.inteiro || Object.keys(m.depois).length));
  if (!uteis.length) return null;
  const registro = {
    em: Date.now(), descricao,
    mudancas: JSON.stringify(uteis), ...extra,
  };
  const id = novoId();
  uteis.forEach(aplicarLocal);
  estado.historico[id] = registro;
  ultimaMexida = Date.now();
  banco.gravar([...uteis, { col: 'historico', id, inteiro: true, depois: registro }]);
  if (!extra.desfaz && !extra.refaz) { pilhaDesfazer.push(id); pilhaRefazer.length = 0; }
  avisar();
  return id;
}

const inverter = ms => ms.map(m => ({ ...m, antes: m.depois, depois: m.antes })).reverse();
// Alguém mexeu no mesmo dado depois?
export function mudouDepois(id) {
  return JSON.parse(estado.historico[id].mudancas).some(m => {
    const doc = estado[m.col][m.id];
    return m.inteiro ? !igual(doc, m.depois) : Object.entries(m.depois).some(([c, v]) => !igual(ler(doc, c), v));
  });
}
export const foiDesfeito = id => {
  const depois = Object.values(estado.historico).filter(h => h.desfaz === id || h.refaz === id).sort((a, b) => b.em - a.em)[0];
  return !!depois?.desfaz;
};
const tirar = (pilha, id) => { const i = pilha.lastIndexOf(id); if (i >= 0) pilha.splice(i, 1); };

export function desfazer(id) {
  const h = estado.historico[id];
  if (!h) return null;
  aplicar(`Desfez: ${h.descricao}`, inverter(JSON.parse(h.mudancas)), { desfaz: id });
  tirar(pilhaDesfazer, id); pilhaRefazer.push(id);
  avisar();
  return h.descricao;
}
export function refazer(id) {
  const h = estado.historico[id];
  if (!h) return null;
  aplicar(`Refez: ${h.descricao}`, JSON.parse(h.mudancas), { refaz: id });
  tirar(pilhaRefazer, id); pilhaDesfazer.push(id);
  avisar();
  return h.descricao;
}

// Gravação de bastidor, sem histórico (situação da planilha do Google)
export function gravarSemHistorico(mudancas) {
  const uteis = mudancas.filter(m => m.inteiro || Object.keys(m.depois).length);
  if (!uteis.length) return;
  uteis.forEach(aplicarLocal);
  banco.gravar(uteis);
  avisar();
}

// ---------- cópia de segurança ----------
export async function copiaDeSeguranca() {
  const c = { formato: 'condominio-1', feitoEm: new Date().toISOString() };
  for (const col of COLECOES) c[col] = copia(estado[col]);
  c.historico = await banco.historicoCompleto();
  return c;
}
export function analisarCopia(c) {
  if (c?.formato !== 'condominio-1') throw new Error('Este arquivo não é uma cópia de segurança deste aplicativo.');
  const novos = [], diferentes = [];
  for (const col of COLECOES) for (const [id, doc] of Object.entries(c[col] || {})) {
    if (!estado[col][id]) novos.push({ col, id, doc });
    else if (!igual(estado[col][id], doc)) diferentes.push({ col, id, doc });
  }
  return { novos, diferentes, historico: c.historico || {} };
}
export function importar(itens, historico) {
  const ops = itens.map(({ col, id, doc }) => ({ col, id, inteiro: true, depois: ordenado(doc) }));
  ops.forEach(aplicarLocal);
  for (const [id, h] of Object.entries(historico)) if (!estado.historico[id]) ops.push({ col: 'historico', id, inteiro: true, depois: h });
  const registro = { em: Date.now(), descricao: `Importou um arquivo com ${itens.length} registros`, mudancas: '[]' };
  ops.push({ col: 'historico', id: novoId(), inteiro: true, depois: registro });
  banco.gravar(ops);
  avisar();
}

// ---------- só no aparelho (modo teste) ----------
function bancoLocal() {
  const NOME = 'condominio-teste';
  return {
    async iniciar() {
      try {
        const salvo = JSON.parse(localStorage.getItem(NOME) || '{}');
        for (const c of [...COLECOES, 'historico']) estado[c] = salvo[c] || {};
      } catch { /* começa vazio */ }
      estado.pronto = true;
      avisar();
    },
    gravar(ops) {
      ops.filter(o => o.col === 'historico').forEach(aplicarLocal);
      const s = {};
      for (const c of [...COLECOES, 'historico']) s[c] = estado[c];
      try { localStorage.setItem(NOME, JSON.stringify(s)); } catch (e) { aoFalhar('Não consegui salvar neste aparelho: ' + e.message); }
    },
    historicoCompleto: async () => copia(estado.historico),
    maisHistorico() {},
  };
}

// ---------- Firestore ----------
async function bancoNuvem() {
  const [{ initializeApp }, F] = await Promise.all([
    import('./bibliotecas/firebase-app.js'),
    import('./bibliotecas/firebase-firestore.js'),
  ]);
  const app = initializeApp(firebaseConfig);
  const db = F.initializeFirestore(app, {
    localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }),
  });
  /*TESTE*/
  let limite = 200, pararHistorico = () => {};
  const pendentes = {}, chegaram = new Set();

  const falhou = e => {
    console.error(e);
    aoFalhar(e.code === 'permission-denied'
      ? 'A nuvem recusou o acesso. Confira se as regras do Firestore foram publicadas (passo a passo, etapa 1).'
      : e.code === 'resource-exhausted' ? 'O limite gratuito de hoje do Firebase acabou. Os dados estão salvos no aparelho e sobem amanhã.'
      : `A nuvem respondeu com um erro: ${e.message}`);
  };
  const escutar = (col, consulta) => F.onSnapshot(consulta, { includeMetadataChanges: true }, s => {
    estado[col] = Object.fromEntries(s.docs.map(d => [d.id, d.data()]));
    pendentes[col] = s.metadata.hasPendingWrites;
    estado.pendente = Object.values(pendentes).some(Boolean);
    // Primeira vez no aparelho e a nuvem ainda não respondeu: espera, para não
    // parecer que o aplicativo está vazio
    if (col === 'gas' && !s.metadata.fromCache) localStorage.setItem('condominio-ja-abriu', '1');
    if (col !== 'historico' && (!s.metadata.fromCache || !s.empty || localStorage.getItem('condominio-ja-abriu'))) chegaram.add(col);
    estado.pronto = chegaram.size === COLECOES.length;
    avisar();
  }, e => { estado.erro = e.code === 'permission-denied' ? 'sem-permissao' : ''; falhou(e); avisar(); });
  const ouvirHistorico = () => {
    pararHistorico();
    pararHistorico = escutar('historico', F.query(F.collection(db, 'historico'), F.orderBy('em', 'desc'), F.limit(limite)));
  };

  return {
    async iniciar() {
      COLECOES.forEach(c => escutar(c, F.collection(db, c)));
      ouvirHistorico();
    },
    // Não esperamos a resposta: sem internet o Firestore guarda no aparelho e
    // envia sozinho quando a conexão volta.
    gravar(ops) {
      for (let i = 0; i < ops.length; i += 400) {
        const lote = F.writeBatch(db);
        for (const { col, id, inteiro, depois } of ops.slice(i, i + 400)) {
          const ref = F.doc(db, col, id);
          if (inteiro) { if (depois) lote.set(ref, depois); else lote.delete(ref); continue; }
          const dados = {};
          for (const [c, v] of Object.entries(depois)) escrever(dados, c, v === null ? F.deleteField() : v);
          lote.set(ref, dados, { mergeFields: Object.keys(depois) });
        }
        lote.commit().catch(falhou);
      }
    },
    async historicoCompleto() {
      const s = await F.getDocs(F.collection(db, 'historico'));
      return Object.fromEntries(s.docs.map(d => [d.id, d.data()]));
    },
    maisHistorico() { limite += 300; ouvirHistorico(); },
  };
}

export async function iniciar(aoMudar, aoErro) {
  avisar = aoMudar; aoFalhar = aoErro;
  addEventListener('online', () => { estado.online = true; avisar(); });
  addEventListener('offline', () => { estado.online = false; avisar(); });
  banco = nuvem ? await bancoNuvem() : bancoLocal();
  await banco.iniciar();
}
export const maisHistorico = () => banco.maisHistorico();
