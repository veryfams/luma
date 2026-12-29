const fold = (s) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
export async function catalog({ action, query = '', id }, reply) {
  const q = String(query).trim().slice(0, 100);
  const { TMDB_READ_TOKEN, PLACE_SEARCH_URL } = process.env;
  if (action === 'places') {
    if (!PLACE_SEARCH_URL?.startsWith('https://')) return reply({}, 503);
    const u = new URL(PLACE_SEARCH_URL);
    u.search = new URLSearchParams({
      q,
      format: 'jsonv2',
      limit: '6',
      extratags: '1',
      'accept-language': 'es',
    });
    const r = await fetch(u, { signal: AbortSignal.timeout(7000) });
    if (!r.ok) return reply({}, r.status);
    return reply(
      (await r.json()).map((x) => ({
        title: x.name || x.display_name,
        address: x.display_name,
        category: x.type,
        lat: x.lat,
        lon: x.lon,
        website: x.extratags?.website,
        hours: x.extratags?.opening_hours,
      })),
    );
  }
  if (!TMDB_READ_TOKEN) return reply({}, 503);
  async function get(path, params) {
    const r = await fetch(
      'https://api.themoviedb.org/3/' +
        path +
        '?' +
        new URLSearchParams({ language: 'es-MX', ...params }),
      {
        headers: { Authorization: 'Bearer ' + TMDB_READ_TOKEN },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!r.ok) throw Object.assign(Error(), { status: r.status });
    return r.json();
  }
  try {
    if (action === 'search') {
      const terms = fold(q).split(' ');
      if (fold(q).length < 2) return reply([]);
      const search = async (query) =>
        (await get('search/movie', { query, include_adult: 'false' })).results || [];
      let results = await search(q);
      const match = (m) => terms.every((t) => fold(m.title + ' ' + m.original_title).includes(t));
      if (!results.some(match) && terms.length > 1)
        results.push(...(await search(terms.slice(0, -1).join(' '))).filter(match));
      return reply(
        [...new Map(results.filter((m) => !m.adult).map((m) => [m.id, m])).values()]
          .sort((a, b) => Number(match(b)) - Number(match(a)))
          .slice(0, 10),
      );
    }
    if (!Number.isSafeInteger(id)) return reply({}, 400);
    const m = await get('movie/' + id, {
      append_to_response: 'images,videos,release_dates',
      include_image_language: 'es,null,en',
    });
    if (m.adult || !m.title) return reply({}, 404);
    const trailer = (x) =>
      x.videos?.results?.find((v) => v.official && v.type === 'Trailer' && v.site === 'YouTube');
    let en = {};
    if (!m.overview || !trailer(m))
      en = await get('movie/' + id, { language: 'en-US', append_to_response: 'videos' }).catch(
        () => ({}),
      );
    const rating = (country) =>
      m.release_dates?.results
        ?.find((x) => x.iso_3166_1 === country)
        ?.release_dates?.find((x) => x.certification)?.certification;
    const assets = [];
    for (const [kind, path] of [
      ['posters', m.poster_path],
      ['backdrops', m.backdrop_path],
      ['logos', null],
    ]) {
      const list = m.images?.[kind] || [];
      if (path && !list.some((i) => i.file_path === path)) list.unshift({ file_path: path });
      for (const i of list
        .sort(
          (a, b) =>
            Number(b.file_path === path) - Number(a.file_path === path) ||
            Number(b.iso_639_1 === 'es') - Number(a.iso_639_1 === 'es'),
        )
        .slice(0, 12)) {
        if (!i.file_path) continue;
        assets.push({
          kind,
          width: i.width,
          height: i.height,
          provider: 'TMDB',
          externalId: id,
          id: i.file_path,
          dataUrl:
            'https://image.tmdb.org/t/p/' + (kind === 'backdrops' ? 'w1280' : 'w500') + i.file_path,
          attribution: 'TMDB',
          terms: 'https://www.themoviedb.org/api-terms-of-use',
          alt: m.title + ' · ' + kind,
          isPrimary: false,
          focalX: 50,
          focalY: 50,
          order: assets.length,
        });
      }
    }
    const video = trailer(m) || trailer(en);
    return reply({
      id,
      title: m.title,
      original: m.original_title,
      release: m.release_date,
      genres: m.genres?.map((g) => g.name) || [],
      runtime: m.runtime,
      overview: m.overview || en.overview || '',
      rating: ['EC', 'MX', 'US'].map((c) => rating(c) && c + ' ' + rating(c)).find(Boolean),
      trailer: video ? 'https://www.youtube.com/watch?v=' + encodeURIComponent(video.key) : '',
      assets,
    });
  } catch (e) {
    return reply({}, e.status || 502);
  }
}
