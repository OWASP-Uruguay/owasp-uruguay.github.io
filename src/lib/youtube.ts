// Últimos videos del canal de YouTube del capítulo, desde su feed RSS público, al compilar.
// El sitio se publica todos los días, así que un video nuevo aparece solo. Si el feed no
// responde (por ejemplo, sin conexión), la portada sale sin la sección: el build no falla.
export interface Video { id: string; title: string; date: Date; url: string; thumb: string }

const decode = (s: string) =>
  s.replace(/&(amp|lt|gt|quot|#39);/g, (_m, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e as string]!);

export async function latestVideos(channelId: string, n = 3): Promise<Video[]> {
  try {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, n).map(([, e]) => {
      const id = /<yt:videoId>([^<]+)/.exec(e)![1];
      return {
        id,
        title: decode(/<title>([^<]*)/.exec(e)![1]),
        date: new Date(/<published>([^<]+)/.exec(e)![1]),
        url: `https://www.youtube.com/watch?v=${id}`,
        thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      };
    });
  } catch (err) {
    console.warn(`[youtube] sin videos en la portada: ${(err as Error).message}`);
    return [];
  }
}
