// Regras do que entra na lista.
export const plano = t => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const texto = t => (t || '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
export const segundos = d => { const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(d || ''); return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0; };
export const DIAS = 60, SEGUIDORES = 100000;
const FORA = /\b(kids?|infantil|infantis|criancas?|criancada|desenho|animacao|playback|karaoke|cover|instrumental|cifra|tutorial|aula|como tocar|coletanea|playlist|as melhores|os melhores|melhores (musicas|louvores|hinos)|mais tocad[ao]s|top \d+|\d+ (hora|horas|minutos)|album completo|dvd completo|show completo|vlog|podcast|pregacao|entrevista|bastidores|making of|react|reacao|remix|sped up|slowed|shorts?|teaser|trailer|previa|live|premio|esse louvor vai|vai tocar o? ?seu coracao|se emociona|emocionantes?|inteligencia artificial|ia|suno)\b/;
const LOUVOR = /\b(gospel|louvor(es)?|adoracao|worship|deus|jesus|cristo|senhor|igreja|ministerio|espirito santo|aleluia|yeshua)\b/;
// devolve o motivo para ficar de fora, ou vazio quando o video entra
export function motivo(v, escolhido, seguidores, bloq) {
  const s = v.snippet, c = v.contentDetails, t = plano(s.title), seg = segundos(c.duration), idade = Date.now() - Date.parse(s.publishedAt), r = c.regionRestriction || {};
  if (bloq.videos.includes(v.id) || bloq.canais.includes(s.channelId)) return 'bloqueado';
  if (!v.status.embeddable || v.status.privacyStatus !== 'public' || s.liveBroadcastContent !== 'none') return 'nao toca no app';
  if (v.status.madeForKids || (c.contentRating || {}).ytRating) return 'infantil ou com idade';
  if ((r.blocked || []).includes('BR') || (r.allowed && !r.allowed.includes('BR'))) return 'nao toca no Brasil';
  if (idade > DIAS * 864e5 || idade < 0) return 'data';
  if (seg < 100 || seg > 780) return 'duracao';
  if (s.categoryId !== '10') return 'nao e musica';
  if (FORA.test(t) || /\bkids?\b|infantil/.test(plano(s.channelTitle))) return 'palavra barrada';
  if (escolhido) return '';
  if (seguidores < SEGUIDORES) return 'canal pequeno'; // aqui caem as copias e coletaneas
  if (!LOUVOR.test(plano([s.title, s.channelTitle, s.description].concat(s.tags || []).join(' ')))) return 'nao parece louvor';
  if (s.defaultAudioLanguage && !/^pt/.test(s.defaultAudioLanguage)) return 'outra lingua';
  return '';
}
