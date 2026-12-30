// Monta louvores.json com os lancamentos de louvor em portugues, uma vez por dia. A chave vem do segredo YOUTUBE_KEY.
import fs from 'node:fs';
import { plano, texto, motivo, DIAS } from './filtros.mjs';
const CHAVE = process.env.YOUTUBE_KEY, BASE = process.env.YT_BASE || 'https://www.googleapis.com/youtube/v3/', SAIDA = process.env.SAIDA || 'louvores.json';
if (!CHAVE) { console.error('Falta o segredo YOUTUBE_KEY.'); process.exit(1); }
const le = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8')), canais = le('canais.json'), bloq = le('bloqueio.json');
let antes = []; try { antes = JSON.parse(fs.readFileSync(SAIDA, 'utf8')).itens || []; } catch {}
// em caso de erro mostra so a resposta, sem o endereco, para a chave nao aparecer no registro
async function yt(rota, p) {
  try { const r = await fetch(BASE + rota + '?' + new URLSearchParams({ ...p, key: CHAVE })); if (!r.ok) throw new Error('resposta ' + r.status); return (await r.json()).items || []; }
  catch (e) { console.error(rota + ': ' + (/^resposta/.test(e.message) ? e.message : 'sem conexao')); return []; }
}
const lotes = l => Array.from({ length: Math.ceil(l.length / 50) }, (_, i) => l.slice(i * 50, i * 50 + 50).join(','));
const ids = new Map(); // id do video: veio de canal escolhido?
for (const c of canais) {
  const r = await yt('channels', { part: 'contentDetails', forHandle: c }), l = r[0] && r[0].contentDetails.relatedPlaylists.uploads;
  if (!l) { console.error('canal nao encontrado: ' + c); continue; }
  for (const v of await yt('playlistItems', { part: 'contentDetails', playlistId: l, maxResults: 20 })) ids.set(v.contentDetails.videoId, true);
}
for (const q of ['louvor clipe oficial', 'gospel lançamento clipe oficial', 'adoração ao vivo ministério', 'worship português ao vivo', 'música gospel nova'])
  for (const v of await yt('search', { part: 'id', q, type: 'video', order: 'date', maxResults: 50, regionCode: 'BR', relevanceLanguage: 'pt', safeSearch: 'strict', videoCategoryId: 10, videoEmbeddable: true, publishedAfter: new Date(Date.now() - DIAS * 864e5).toISOString() })) if (!ids.has(v.id.videoId)) ids.set(v.id.videoId, false);
const videos = [], donos = {};
for (const l of lotes([...ids.keys()])) videos.push(...await yt('videos', { part: 'snippet,contentDetails,status', id: l, maxResults: 50 }));
for (const l of lotes([...new Set(videos.map(v => v.snippet.channelId))])) for (const c of await yt('channels', { part: 'statistics', id: l, maxResults: 50 })) donos[c.id] = +c.statistics.subscriberCount || 0;
const conta = {}, porCanal = {}, vistos = new Set(), itens = [], velhos = Object.fromEntries(antes.map(x => [x.id, x]));
for (const v of videos.sort((a, b) => b.snippet.publishedAt.localeCompare(a.snippet.publishedAt))) {
  const s = v.snippet, nome = plano(s.title).replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const m = motivo(v, ids.get(v.id), donos[s.channelId] || 0, bloq) || (vistos.has(nome) ? 'repetido' : (porCanal[s.channelId] || 0) > 2 ? 'muitos do mesmo canal' : '');
  if (m) { conta[m] = (conta[m] || 0) + 1; continue; }
  vistos.add(nome); porCanal[s.channelId] = (porCanal[s.channelId] || 0) + 1;
  const x = { id: v.id, t: texto(s.title), a: texto(s.channelTitle), d: s.publishedAt.slice(0, 10) }; if (velhos[v.id] && velhos[v.id].m) x.m = velhos[v.id].m;
  itens.push(x); if (itens.length === 24) break;
}
// versao so de musica, dos canais "Artista - Topic". No maximo 12 buscas por dia, so para o que e novo
for (const x of itens.filter(x => !x.m && !velhos[x.id]).slice(0, 12)) {
  const p = x.t.split(/\s*[|–]\s*|\s+-\s+/).map(y => y.replace(/\([^)]*\)|\[[^\]]*\]/g, '').trim()).filter(Boolean), musica = p.find(y => !plano(y).startsWith(plano(x.a))) || p[0];
  const a = (await yt('search', { part: 'snippet', q: musica + ' ' + x.a + ' topic', type: 'video', videoEmbeddable: true, maxResults: 5 })).find(v => / - (Topic|Tópico)$/.test(v.snippet.channelTitle) && plano(v.snippet.channelTitle).startsWith(plano(x.a)) && plano(texto(v.snippet.title)).includes(plano(musica)));
  if (a) x.m = a.id.videoId;
}
console.log('candidatos', videos.length, 'escolhidos', itens.length, 'barrados', JSON.stringify(conta));
if (itens.length < 5) { console.error('Poucos itens. A lista anterior foi mantida.'); process.exit(1); }
fs.writeFileSync(SAIDA, JSON.stringify({ atualizado: new Date().toISOString(), itens }, null, 1) + '\n');
