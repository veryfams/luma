import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LumaStoreService } from '../../core/services/luma-store.service';
import { SunflowerMarkComponent } from '../../shared/components/sunflower-mark.component';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [RouterLink, SunflowerMarkComponent],
  template: `
    <main class="lp">
      <header class="lp-top">
        <span class="lp-brand">
          <span class="lp-dot"></span>
          {{ store.settings().appName }}
        </span>
        <a href="/panel" class="luma-btn luma-btn--ghost luma-btn--sm">Panel privado</a>
      </header>

      <section class="lp-hero">
        <div class="lp-flower">
          <app-sunflower-mark [size]="210" [interactive]="true" [bloom]="true" />
        </div>
        <p class="lp-kicker">Invitaciones interactivas</p>
        <h1 class="lp-title">{{ store.settings().aboutHeadline }}</h1>
        <p class="lp-lead">
          Crea experiencias personalizadas para invitar al cine, al parque o a cualquier plan, y compártelas con un enlace privado.
        </p>

        <div class="lp-actions">
          @if (doomInvite(); as doom) {
            <a [routerLink]="['/i', doom.link.token]" class="luma-btn luma-btn--primary">
              Ver invitación DOOM ↗
            </a>
          }
          <a href="/panel" class="luma-btn luma-btn--sun">
            Abrir mi panel
          </a>
        </div>
      </section>

      <section class="lp-about" aria-label="Sobre Luma">
        <div class="lp-about-card">
          <span class="lp-about-tag">Sobre {{ store.settings().appName }}</span>
          <p class="lp-about-text">{{ store.settings().aboutBody }}</p>
          <details><summary>Créditos de cine</summary>
          <a href="https://www.themoviedb.org/" rel="noreferrer" target="_blank"><img width="95" loading="lazy" alt="TMDB" src="https://www.themoviedb.org/assets/2/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg"></a>
          <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p></details>
        </div>
      </section>
    </main>
  `,
  styles: `
    .lp {
      min-height: 100dvh;
      background:
        radial-gradient(circle at 50% 18%, rgba(255, 212, 59, 0.56), transparent 46%),
        radial-gradient(circle at 86% 68%, rgba(37, 213, 196, 0.2), transparent 40%),
        var(--luma-ivory);
      color: var(--luma-forest);
      padding: calc(var(--safe-top) + 1rem) 1.25rem calc(var(--safe-bottom) + 3rem);
    }

    .lp-top {
      max-width: 960px;
      margin: 0 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .lp-brand {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      font-family: var(--font-display);
      font-weight: 800;
      font-size: 1.15rem;
      letter-spacing: 0.08em;
    }

    .lp-dot {
      width: 11px;
      height: 11px;
      border-radius: 50%;
      background: var(--luma-turquoise);
      border: 2px solid var(--luma-forest);
    }

    .lp-hero {
      max-width: 660px;
      margin: 3.2rem auto 3rem;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1rem;
    }

    .lp-kicker {
      font-size: 0.78rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.16em;
      color: #2f6c3c;
    }

    .lp-title {
      font-size: clamp(2.5rem, 9vw, 4.1rem);
      font-weight: 800;
      color: var(--luma-forest-deep);
      line-height: 1;
      letter-spacing: -0.035em;
    }

    .lp-lead {
      max-width: 480px;
      font-size: 1.06rem;
      color: #364f45;
    }

    .lp-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.7rem;
      margin-top: 0.6rem;
    }

    .lp-about {
      max-width: 640px;
      margin: 0 auto;
    }

    .lp-about-card {
      padding: 1.8rem 1.6rem;
      border-radius: 28px;
      background: #133D32;
      color: #FFFDF3;
      text-align: center;
      box-shadow: var(--shadow-card);
      display: flex;
      flex-direction: column;
      gap: 0.85rem;
    }

    .lp-about-tag {
      font-size: 0.74rem;
      font-weight: 800;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: #FFD43B;
    }

    .lp-about-text {
      white-space: pre-line;
      font-size: 1.02rem;
      line-height: 1.65;
      color: rgba(255, 253, 243, 0.92);
    }
  `,
})
export class HomePageComponent {
  readonly store = inject(LumaStoreService);

  doomInvite() {
    return (
      this.store.invitations().find((i) => i.id === 'inv_doom_cinema') ??
      this.store.invitations()[0] ??
      null
    );
  }
}
