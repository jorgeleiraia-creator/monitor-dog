/**
 * Central Shopee — servidor (Google Apps Script), igual ao do Investing.
 * Guarda as fichas numa planilha do Google e responde ao app e à rotina do Claude.
 *
 * COMO INSTALAR (uma vez só, uns 5 minutos):
 * 1) Crie uma planilha nova no Google Sheets chamada "Central Shopee - dados".
 * 2) Na planilha: Extensões → Apps Script. Apague o que tiver e cole ESTE arquivo inteiro.
 * 3) Clique em ⚙ Configurações do projeto → Propriedades do script → Adicionar:
 *      CHAVE = (uma senha sua, ex.: a mesma ideia do Investing)
 * 4) Implantar → Nova implantação → tipo "App da Web"
 *      Executar como: Eu   |   Quem pode acessar: Qualquer pessoa
 *    Autorize e copie o link que termina em /exec. Mande esse link para o Claude.
 */

var ABAS = { casos: 'casos', grades: 'grades', atividade: 'atividade' };

function aba_(nome) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(nome);
  if (!sh) { sh = ss.insertSheet(nome); sh.appendRow(['id', 'json', 'atualizado']); sh.setFrozenRows(1); }
  return sh;
}

function chaveOk_(k) {
  var c = PropertiesService.getScriptProperties().getProperty('CHAVE');
  return c && k && String(k) === String(c);
}

function saida_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function ler_(nome, max) {
  var sh = aba_(nome), n = sh.getLastRow();
  if (n < 2) return [];
  var ini = max ? Math.max(2, n - max + 1) : 2;
  var vals = sh.getRange(ini, 1, n - ini + 1, 2).getValues();
  var out = [];
  vals.forEach(function (r) { if (r[0]) { try { var o = JSON.parse(r[1]); o._id = String(r[0]); out.push(o); } catch (e) {} } });
  return out;
}

function salvar_(nome, id, dados, substituir) {
  var sh = aba_(nome), n = sh.getLastRow(), linha = -1, atual = {};
  if (n >= 2) {
    var ids = sh.getRange(2, 1, n - 1, 1).getValues();
    for (var i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === String(id)) { linha = i + 2; break; }
  }
  if (linha > 0 && !substituir) { try { atual = JSON.parse(sh.getRange(linha, 2).getValue()) || {}; } catch (e) {} }
  for (var k in dados) { if (dados[k] === null) delete atual[k]; else atual[k] = dados[k]; }
  delete atual._id;
  var agora = new Date().toISOString();
  if (linha > 0) sh.getRange(linha, 2, 1, 2).setValues([[JSON.stringify(atual), agora]]);
  else sh.appendRow([String(id), JSON.stringify(atual), agora]);
  return atual;
}

function hojeBR_() { return Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd'); }
function horaBR_() { return Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'HH:mm'); }

// GET ?k=CHAVE  → tudo o que o app precisa
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (!chaveOk_(p.k)) return saida_({ ok: false, erro: 'negado' });
  return saida_({
    ok: true,
    agora: new Date().toISOString(),
    casos: ler_(ABAS.casos, 400),
    grades: ler_(ABAS.grades, 300),
    atividade: ler_(ABAS.atividade, 7)
  });
}

// POST texto JSON: {k, acao, ...}
//  acao "salvar": {tipo:"casos"|"grades", id, dados:{...}}  (mescla os campos; valor null apaga o campo)
//  acao "log":    {loja, texto}                              (registra no histórico do dia)
function doPost(e) {
  var b = {};
  try { b = JSON.parse(e.postData.contents); } catch (err) { return saida_({ ok: false, erro: 'json' }); }
  if (!chaveOk_(b.k)) return saida_({ ok: false, erro: 'negado' });
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (b.acao === 'salvar' && ABAS[b.tipo] && b.id) {
      var r = salvar_(ABAS[b.tipo], b.id, b.dados || {}, false);
      return saida_({ ok: true, dados: r });
    }
    if (b.acao === 'log') {
      var dia = hojeBR_(), lista = ler_(ABAS.atividade).filter(function (x) { return x._id === dia; });
      var itens = (lista[0] && lista[0].itens) || [];
      itens.push({ hora: horaBR_(), loja: b.loja || '', texto: String(b.texto || '').slice(0, 500) });
      salvar_(ABAS.atividade, dia, { itens: itens.slice(-300) }, false);
      return saida_({ ok: true });
    }
    return saida_({ ok: false, erro: 'acao' });
  } finally { lock.releaseLock(); }
}
