import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LumaStoreService } from '../../core/services/luma-store.service';
import {
  buildWhatsAppShareUrl,
  formatSpanishShortDate,
  formatTimeDisplay,
  getCountdownLabel,
} from '../../core/utils/date-tz';
import { RESPONSE_LABELS, STATUS_META } from '../../core/utils/status-meta';
import { SunflowerMarkComponent } from '../../shared/components/sunflower-mark.component';
import { AbstractPosterComponent } from '../../shared/components/abstract-poster.component';
import { Invitation } from '../../core/models/luma.models';

@Component({
  selector: 'app-panel-home',
  standalone: true,
  imports: [RouterLink, SunflowerMarkComponent, AbstractPosterComponent],
  template: `
    <div class="home-grid">
      <header class="home-head">
        <div>
          <p class="home-kicker">Panel creativo</p>
          <h1>Hola, {{ store.settings().defaultOrganizer || 'creador' }}.</h1>
        </div>
        <a routerLink="/panel/crear" class="luma-btn luma-btn--primary">
          + Nueva invitación
        </a>
      </header>

      <!-- Próximo plan protagonista -->
      @if (store.upcomingPlan(); as next) {
        <section class="hero-card" aria-label="Próximo plan">
          <div class="hero-visual">
            @if (primaryPhoto(next); as photo) {
              <img
                [src]="photo.dataUrl"
                [alt]="photo.alt || next.title"
                [style.object-position]="photo.focalX + '% ' + photo.focalY + '%'"
              />
            } @else {
              <app-abstract-poster
                [variant]="next.templateId === 'SUNFLOWER' ? 'PARK' : 'CINEMA'"
                [title]="next.title"
                [primaryColor]="next.theme.primaryColor"
                [secondaryColor]="next.theme.secondaryColor"
                [bgColor]="next.theme.backgroundColor"
              />
            }
          </div>

          <div class="hero-info">
            <div class="hero-badges">
              <span class="luma-chip" [class]="statusChip(next.status)">
                {{ statusLabel(next.status) }}
              </span>
              <span class="countdown-pill">{{ countdown(next) }}</span>
            </div>

            <h2>{{ next.title }}</h2>
            <p class="hero-meta">
              {{ shortDate(next.eventDate) }} · {{ timeLabel(next.startTime) }} ·
              {{ next.venueName || 'Lugar por definir' }}
            </p>
            <p class="hero-sub">
              Plantilla <strong>{{ next.templateId }}</strong> · {{ next.peopleCount }} personas
            </p>

            <div class="hero-actions">
              <a [routerLink]="['/i', next.link.token]" class="luma-btn luma-btn--sun">
                Abrir experiencia ↗
              </a>
              <a [routerLink]="['/panel/editar', next.id]" class="luma-btn luma-btn--ghost-light">
                Editar detalles
              </a>
              <a [href]="!store.cloud||store.crossDeviceReady()?waUrl(next):null" target="_blank" rel="noopener noreferrer" class="luma-btn luma-btn--ghost-light">
                WhatsApp
              </a>
            </div>
          </div>
        </section>
      }

      <!-- Estadísticas compactas -->
      <section class="stats-row" aria-label="Resumen de invitaciones">
        <div class="stat-pill">
          <strong>{{ store.stats().pending }}</strong>
          <span>Pendientes</span>
        </div>
        <div class="stat-pill stat-pill--green">
          <strong>{{ store.stats().confirmed }}</strong>
          <span>Confirmados</span>
        </div>
        <div class="stat-pill stat-pill--turq">
          <strong>{{ store.stats().drafts }}</strong>
          <span>Borradores</span>
        </div>
        <div class="stat-pill stat-pill--dark">
          <strong>{{ store.stats().completed }}</strong>
          <span>Completados</span>
        </div>
      </section>

      <!-- Accesos y respuestas recientes -->
      <div class="two-col">
        <section class="luma-surface panel-box">
          <div class="box-head">
            <h3>Respuestas recientes</h3>
            <a routerLink="/panel/invitaciones" class="box-link">Ver todas →</a>
          </div>
          @if (store.recentResponses().length === 0) {
            <div class="empty-inline">
              <app-sunflower-mark [size]="48" [spin]="false" [bloom]="false" />
              <p>Aún no llegan respuestas. Abre la invitación de prueba y responde para ver cómo aparece aquí.</p>
            </div>
          } @else {
            <ul class="resp-list">
              @for (item of store.recentResponses(); track item.response.id) {
                <li>
                  <div>
                    <strong>{{ item.invitation.title }}</strong>
                    <span class="resp-choice">{{ responseLabel(item.response.choice) }}</span>
                    @if (item.response.proposedTime) {
                      <small> · Propone {{ timeLabel(item.response.proposedTime) }}</small>
                    }
                    @if (item.response.proposedDate) {
                      <small> · Propone {{ shortDate(item.response.proposedDate) }}</small>
                    }
                    @if (item.response.comment) {
                      <p class="resp-comment">“{{ item.response.comment }}”</p>
                    }
                  </div>
                </li>
              }
            </ul>
          }
        </section>

        <section class="luma-surface panel-box">
          <div class="box-head">
            <h3>Tus invitaciones</h3>
            <a routerLink="/panel/calendario" class="box-link">Calendario →</a>
          </div>
          <div class="mini-plans">
            @for (inv of store.sortedInvitations(); track inv.id) {
              <a [routerLink]="['/panel/editar', inv.id]" class="mini-plan">
                <span class="mini-dot" [style.background]="inv.theme.primaryColor"></span>
                <div class="mini-body">
                  <strong>{{ inv.title }}</strong>
                  <span>{{ shortDate(inv.eventDate) }} · {{ inv.templateId }}</span>
                </div>
                <span class="luma-chip" [class]="statusChip(inv.status)">
                  {{ statusLabel(inv.status) }}
                </span>
              </a>
            }
          </div>
        </section>
      </div>
    </div>
  `,
  styles: `
    .home-grid {
      display: flex;
      flex-direction: column;
      gap: 1.4rem;
    }

    .home-head {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 1rem;

      h1 {
        font-size: clamp(2rem, 6vw, 2.7rem);
        color: var(--luma-forest);
      }
    }

    .home-kicker {
      font-size: 0.76rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.14em;
      color: var(--luma-leaf);
      margin-bottom: 0.2rem;
    }

    .hero-card {
      display: grid;
      grid-template-columns: 1fr;
      overflow: hidden;
      border-radius: 28px;
      background: #0E1F1A;
      color: #FFFDF3;
      box-shadow: var(--shadow-pop);
    }

    @media (min-width: 720px) {
      .hero-card {
        grid-template-columns: 260px 1fr;
      }
    }

    .hero-visual {
      aspect-ratio: 4 / 3;
      overflow: hidden;

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    }

    @media (min-width: 720px) {
      .hero-visual {
        aspect-ratio: auto;
        min-height: 250px;
      }
    }

    .hero-info {
      padding: 1.5rem 1.4rem;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 0.7rem;

      h2 {
        font-size: clamp(2rem, 6vw, 2.9rem);
        color: var(--luma-sunflower);
      }
    }

    .hero-badges {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
    }

    .countdown-pill {
      padding: 0.28rem 0.72rem;
      border-radius: 999px;
      font-size: 0.76rem;
      font-weight: 800;
      background: rgba(37, 213, 196, 0.2);
      color: #25D5C4;
    }

    .hero-meta {
      color: rgba(255, 253, 243, 0.9);
      font-weight: 600;
    }

    .hero-sub {
      font-size: 0.85rem;
      color: rgba(255, 253, 243, 0.65);
    }

    .hero-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.6rem;
      margin-top: 0.5rem;
    }

    .luma-btn--ghost-light {
      border: 1.5px solid rgba(255, 253, 243, 0.24);
      color: #FFFDF3;

      &:hover {
        background: rgba(255, 253, 243, 0.1);
      }
    }

    .stats-row {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 0.8rem;
    }

    @media (min-width: 680px) {
      .stats-row {
        grid-template-columns: repeat(4, 1fr);
      }
    }

    .stat-pill {
      padding: 1rem 1.1rem;
      border-radius: 20px;
      background: #FFF2BE;
      color: #5C4300;
      display: flex;
      flex-direction: column;
      gap: 0.15rem;

      strong {
        font-family: var(--font-display);
        font-size: 1.9rem;
        line-height: 1;
      }
      span {
        font-size: 0.78rem;
        font-weight: 700;
      }
    }

    .stat-pill--green { background: #E3F7E8; color: #13552E; }
    .stat-pill--turq { background: #DFF8F5; color: #0B5D56; }
    .stat-pill--dark { background: #133D32; color: #FFD43B; }

    .two-col {
      display: grid;
      grid-template-columns: 1fr;
      gap: 1rem;
    }

    @media (min-width: 780px) {
      .two-col {
        grid-template-columns: repeat(2, 1fr);
      }
    }

    .panel-box {
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.9rem;
    }

    .box-head {
      display: flex;
      align-items: center;
      justify-content: space-between;

      h3 {
        font-size: 1.15rem;
        color: var(--luma-forest);
      }
    }

    .box-link {
      font-size: 0.82rem;
      font-weight: 700;
      color: var(--luma-forest);
      text-decoration: underline;
      text-underline-offset: 3px;
    }

    .empty-inline {
      display: flex;
      align-items: center;
      gap: 0.9rem;
      color: var(--luma-muted);
      font-size: 0.88rem;
      padding: 0.5rem 0;
    }

    .resp-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.7rem;

      li {
        padding: 0.75rem 0.9rem;
        border-radius: 14px;
        background: var(--luma-ivory-warm);
      }
    }

    .resp-choice {
      margin-left: 0.5rem;
      font-size: 0.82rem;
      font-weight: 700;
      color: var(--luma-forest);
    }

    .resp-comment {
      font-size: 0.82rem;
      color: var(--luma-muted);
      margin-top: 0.25rem;
    }

    .mini-plans {
      display: flex;
      flex-direction: column;
      gap: 0.55rem;
    }

    .mini-plan {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.7rem 0.85rem;
      border-radius: 14px;
      border: 1px solid var(--luma-line);
      transition: transform 0.2s ease, background-color 0.2s ease;

      &:hover {
        background: var(--luma-ivory-warm);
        transform: translateX(3px);
      }
    }

    .mini-dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      flex-shrink: 0;
      border: 2px solid #133D32;
    }

    .mini-body {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;

      strong {
        font-size: 0.95rem;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      span {
        font-size: 0.76rem;
        color: var(--luma-muted);
      }
    }
  `,
})
export class PanelHomeComponent {
  readonly store = inject(LumaStoreService);

  primaryPhoto(inv: Invitation) {
    return inv.media.find((m) => m.isPrimary) ?? inv.media[0] ?? null;
  }

  statusLabel(status: Invitation['status']) {
    return STATUS_META[status]?.label ?? status;
  }

  statusChip(status: Invitation['status']) {
    return STATUS_META[status]?.chipClass ?? '';
  }

  responseLabel(choice: keyof typeof RESPONSE_LABELS) {
    return RESPONSE_LABELS[choice];
  }

  shortDate(d: string) {
    return formatSpanishShortDate(d);
  }

  timeLabel(t: string) {
    return formatTimeDisplay(t);
  }

  countdown(inv: Invitation) {
    return getCountdownLabel(inv.eventDate, inv.startTime, inv.timezone);
  }

  waUrl(inv: Invitation) {
    return buildWhatsAppShareUrl(this.store.buildShareUrl(inv.link.token));
  }
}
