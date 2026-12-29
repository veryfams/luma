import { Component, input, output, signal, OnDestroy } from '@angular/core';
import { Movie, Place, InvitationMedia } from '../../core/models/luma.models';
import { api } from '../../core/services/cloud';
interface Hit {
  id: number;
  title: string;
  original_title: string;
  release_date?: string;
  poster_path?: string;
}
interface SearchProvider<T> {
  search(query: string, signal: AbortSignal): Promise<T[]>;
}
export const movies: SearchProvider<Hit> & {
  details(id: number, signal: AbortSignal): Promise<Movie>;
} = {
  search: (query, signal) => api({ action: 'search', query }, signal),
  details: (id, signal) => api({ action: 'movie', id }, signal),
};
export const places: SearchProvider<Place> = {
  search: (query, signal) => api({ action: 'places', query }, signal),
};
@Component({
  selector: 'app-catalog',
  template: ` <section>
    <label for="catalog">{{
      cinema() ? 'Buscar película · TMDB' : 'Buscar lugar · OpenStreetMap'
    }}</label>
    <input
      class="luma-input"
      id="catalog"
      type="search"
      autocomplete="off"
      #q
      [placeholder]="cinema() ? 'Avengers Doom' : 'Parque El Paraíso, Cuenca'"
      (input)="find(q.value)"
    />
    <small role="status">{{ message() }}</small>
    @for (m of hits(); track m.id) {
      <button (click)="choose(m)" type="button">
        @if (m.poster_path) {
          <img
            width="48"
            alt=""
            [src]="'https://image.tmdb.org/t/p/w185' + m.poster_path"
            (error)="$any($event.target).hidden = true"
          />
        }
        <span
          ><b>{{ m.title }} · {{ m.release_date?.slice(0, 4) }}</b
          ><br />{{ m.original_title }} · {{ m.release_date }}</span
        ><strong>Elegir</strong>
      </button>
    }
    @for (p of results(); track $index) {
      <button type="button" (click)="place.emit(p); results.set([])">
        {{ p.address }} · {{ p.category }} {{ p.hours }} · Elegir
      </button>
    }
    @if (cinema()) {
      <small
        ><a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">TMDB</a> · This
        product uses the TMDB API but is not endorsed or certified by TMDB.</small
      >
    } @else {
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer"
        >© OpenStreetMap contributors</a
      >
    }
  </section>`,
  styles: `
    section {
      display: grid;
      gap: 0.65rem;
      padding: 1.1rem;
      border-radius: 22px;
      background: #103c33;
      color: #fffdf3;
      margin: 1rem 0;
    }
    label {
      font-weight: 800;
    }
    small,
    a {
      font-size: 0.77rem;
      color: #ceece4;
    }
    button {
      display: flex;
      align-items: center;
      text-align: left;
      gap: 0.75rem;
      border-radius: 14px;
      padding: 0.6rem;
      background: #ffffff14;
      color: white;
    }
    button:hover {
      background: #ffffff27;
    }
    strong {
      margin-left: auto;
      color: #ffd43b;
    }
    img {
      border-radius: 7px;
    }
  `,
})
export class CatalogComponent implements OnDestroy {
  cinema = input(true);
  movie = output<Movie>();
  place = output<Place>();
  hits = signal<Hit[]>([]);
  results = signal<Place[]>([]);
  message = signal('');
  private cache = new Map<string, { time: number; data: Hit[] }>();
  private timer?: ReturnType<typeof setTimeout>;
  private ctrl = new AbortController();
  ngOnDestroy() {
    clearTimeout(this.timer);
    this.ctrl.abort();
  }
  find(value: string) {
    this.ngOnDestroy();
    this.ctrl = new AbortController();
    const signal = this.ctrl.signal;
    const query = value
      .normalize('NFC')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
    this.hits.set([]);
    this.results.set([]);
    this.message.set('');
    if (query.length < 2) return;
    this.message.set('Buscando…');
    this.timer = setTimeout(async () => {
      try {
        if (this.cinema()) {
          const cached = this.cache.get(query);
          const data =
            cached && Date.now() - cached.time < 120000
              ? cached.data
              : await movies.search(query, signal);
          if (signal.aborted) return;
          if (this.cache.size >= 20) this.cache.clear();
          this.cache.set(query, { time: Date.now(), data });
          this.hits.set(data);
        } else {
          const data = await places.search(query, signal);
          if (signal.aborted) return;
          this.results.set(data);
        }
        this.message.set(
          this.hits().length + this.results().length
            ? 'Confirma la coincidencia correcta'
            : 'Sin resultados. Prueba otro título o edita manualmente.',
        );
      } catch (e) {
        if (!signal.aborted)
          this.message.set((e as Error).message + ' También puedes subir tus fotos.');
      }
    }, 400);
  }
  async choose(hit: Hit) {
    this.ngOnDestroy();
    this.ctrl = new AbortController();
    const signal = this.ctrl.signal;
    this.message.set('Preparando imágenes…');
    try {
      const m = await movies.details(hit.id, signal);
      if (signal.aborted) return;
      this.movie.emit(m);
      this.hits.set([]);
      this.message.set(m.title + ' · Revisa tus fotos y colores.');
    } catch (e) {
      if (!signal.aborted) this.message.set((e as Error).message);
    }
  }
}
@Component({
  selector: 'app-media-picker',
  template: ` <p>
      Selecciona imágenes de TMDB que tengas permiso de usar o sube las tuyas en Fotos.
    </p>
    <div>
      @for (asset of assets(); track asset.id) {
        <button type="button" [attr.aria-pressed]="selected(asset)" (click)="toggle.emit(asset)">
          <img
            [src]="asset.dataUrl.replace('/w1280/', '/w300/').replace('/w500/', '/w185/')"
            loading="lazy"
            [alt]="asset.alt"
            (error)="$any($event.target).parentElement.hidden = true"
          />
          {{ selected(asset) ? '✓ Quitar' : '+ Añadir' }}
        </button>
      }
    </div>`,
  styles: `
    div {
      display: flex;
      overflow: auto;
      gap: 0.6rem;
      padding: 0.5rem 0;
      max-width: 100%;
    }
    button {
      flex: none;
      padding: 5px;
      border: 3px solid transparent;
      border-radius: 14px;
    }
    button[aria-pressed='true'] {
      border-color: #07806e;
    }
    img {
      display: block;
      width: 100px;
      height: 130px;
      object-fit: contain;
      background: #172e28;
      border-radius: 9px;
    }
  `,
})
export class MediaPickerComponent {
  assets = input.required<InvitationMedia[]>();
  media = input.required<InvitationMedia[]>();
  toggle = output<InvitationMedia>();
  selected(asset: InvitationMedia) {
    return this.media().some((x) => x.id === asset.id);
  }
}
