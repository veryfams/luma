import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LumaStoreService } from '../../core/services/luma-store.service';
import { Invitation } from '../../core/models/luma.models';
import {
  buildWhatsAppShareUrl,
  downloadIcsFile,
  formatSpanishShortDate,
  formatTimeDisplay,
} from '../../core/utils/date-tz';
import { RESPONSE_LABELS, STATUS_META } from '../../core/utils/status-meta';
import { AbstractPosterComponent } from '../../shared/components/abstract-poster.component';

@Component({
  selector: 'app-invitations-list',
  standalone: true,
  imports: [RouterLink, AbstractPosterComponent],
  template: `
    <div class="list-page">
      <header class="list-head">
        <div>
          <p class="list-kicker">Gestión de experiencias</p>
          <h1>Invitaciones</h1>
        </div>
        <a routerLink="/panel/crear" class="luma-btn luma-btn--primary">+ Crear invitación</a>
      </header>

      <div class="inv-grid">
        @for (inv of store.sortedInvitations(); track inv.id) {
          <article class="luma-surface inv-card">
            <div class="inv-cover">
              @if (primaryPhoto(inv); as photo) {
                <img (error)="$any($event.target).alt='Imagen no disponible'" [src]="photo.dataUrl" [alt]="photo.alt" [style.object-position]="photo.focalX + '% ' + photo.focalY + '%'" />
              } @else {
                <app-abstract-poster
                  [variant]="inv.templateId === 'SUNFLOWER' ? 'PARK' : 'CINEMA'"
                  [title]="inv.title"
                  [primaryColor]="inv.theme.primaryColor"
                  [secondaryColor]="inv.theme.secondaryColor"
                  [bgColor]="inv.theme.backgroundColor"
                />
              }
              <span class="inv-tpl">{{ inv.templateId }}</span>
            </div>

            <div class="inv-body">
              <div class="inv-row-top">
                <span class="luma-chip" [class]="statusChip(inv.status)">{{ statusLabel(inv.status) }}</span>
                @if (store.cloud) {
                <span class="inv-link-state" [class.is-off]="!inv.link.active || !!inv.link.revokedAt">
                  {{ inv.link.revokedAt ? 'Revocado' : inv.link.active ? 'Enlace activo' : 'Pausado' }}
                </span>
                }
              </div>

              <h2>{{ inv.title }}</h2>
              <p class="inv-meta">
                {{ shortDate(inv.eventDate) }} · {{ timeLabel(inv.startTime) }} · {{ inv.venueName || 'Lugar por definir' }}
              </p>

              @if (inv.responses.length > 0) {
                <div class="inv-last-resp">
                  <strong>Última respuesta:</strong>
                  {{ responseLabel(inv.responses[0].choice) }}
                  @if (inv.responses[0].comment) {
                    <span> — “{{ inv.responses[0].comment }}”</span>
                  }
                </div>
              }

              <div class="inv-actions">
                <a [routerLink]="['/i', inv.link.token]" class="luma-btn luma-btn--sun luma-btn--sm">Abrir ↗</a>
                @if (store.canShare(inv.id)) {
                <button type="button" class="luma-btn luma-btn--soft luma-btn--sm" (click)="copy(inv)">Copiar enlace</button>
                <a [href]="waUrl(inv)" target="_blank" rel="noopener noreferrer" class="luma-btn luma-btn--turquoise luma-btn--sm">WhatsApp</a>}
                <a [routerLink]="['/panel/editar', inv.id]" class="luma-btn luma-btn--ghost luma-btn--sm">Editar</a>
                <button type="button" class="luma-btn luma-btn--ghost luma-btn--sm" (click)="ics(inv)">.ics</button>
                <button type="button" class="luma-btn luma-btn--ghost luma-btn--sm" (click)="store.duplicateInvitation(inv.id)">Duplicar</button>
              </div>

              <div class="inv-security">
                @if (!store.cloud) {
                <button type="button" class="sec-link" (click)="store.updateStatus(inv.id, 'CONFIRMED', 'Confirmó por WhatsApp')">
                  Dijo que sí
                </button>
                <button type="button" class="sec-link" (click)="store.updateStatus(inv.id, 'DECLINED', 'Esta vez no puede')">
                  No puede
                </button>
                } @else {
                <button type="button" class="sec-link" (click)="store.toggleLinkActive(inv.id)">
                  {{ inv.link.active ? 'Pausar enlace' : 'Reactivar enlace' }}
                </button>
                <button type="button" class="sec-link" (click)="store.regenerateLink(inv.id)">
                  Regenerar token
                </button>
                <button type="button" class="sec-link sec-link--danger" (click)="store.revokeLink(inv.id)">
                  Revocar
                </button>
                }
                <button type="button" class="sec-link sec-link--danger" (click)="store.deleteInvitation(inv.id)">
                  Eliminar
                </button>
              </div>
            </div>
          </article>
        }
      </div>
    </div>
  `,
  styles: `
    .list-page {
      display: flex;
      flex-direction: column;
      gap: 1.2rem;
    }

    .list-head {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 0.8rem;

      h1 { font-size: clamp(1.9rem, 5vw, 2.5rem); color: var(--luma-forest); }
    }

    .list-kicker {
      font-size: 0.75rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.14em;
      color: var(--luma-leaf);
    }

    .inv-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 1rem;
    }

    @media (min-width: 780px) {
      .inv-grid {
        grid-template-columns: repeat(2, 1fr);
      }
    }

    .inv-card {
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .inv-cover {
      position: relative;
      aspect-ratio: 16 / 9;
      overflow: hidden;

      img { width: 100%; height: 100%; object-fit: cover; }
    }

    .inv-tpl {
      position: absolute;
      top: 12px;
      right: 12px;
      padding: 0.24rem 0.65rem;
      border-radius: 999px;
      background: rgba(11, 33, 27, 0.78);
      color: #FFD43B;
      font-size: 0.7rem;
      font-weight: 800;
      letter-spacing: 0.08em;
    }

    .inv-body {
      padding: 1.15rem;
      display: flex;
      flex-direction: column;
      gap: 0.7rem;

      h2 { font-size: 1.5rem; color: var(--luma-forest); }
    }

    .inv-row-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
    }

    .inv-link-state {
      font-size: 0.74rem;
      font-weight: 800;
      color: #13552E;

      &.is-off { color: #9E2A22; }
    }

    .inv-meta {
      font-size: 0.86rem;
      color: var(--luma-muted);
    }

    .inv-last-resp {
      padding: 0.6rem 0.8rem;
      border-radius: 12px;
      background: #EFFBF7;
      font-size: 0.82rem;
      color: var(--luma-forest);
    }

    .inv-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.45rem;
    }

    .inv-security {
      display: flex;
      flex-wrap: wrap;
      gap: 0.8rem;
      padding-top: 0.6rem;
      border-top: 1px solid var(--luma-line);
    }

    .sec-link {
      font-size: 0.76rem;
      font-weight: 700;
      color: var(--luma-muted);
      text-decoration: underline;
      text-underline-offset: 2px;
    }

    .sec-link--danger {
      color: var(--luma-danger);
    }
  `,
})
export class InvitationsListComponent {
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

  waUrl(inv: Invitation) {
    return buildWhatsAppShareUrl(this.store.buildShareUrl(inv.link.token));
  }

  ics(inv: Invitation) {
    downloadIcsFile(inv);
    this.store.showToast('Archivo .ics descargado.');
  }

  async copy(inv: Invitation) {
    try {
      await navigator.clipboard.writeText(this.store.buildShareUrl(inv.link.token));
      this.store.showToast('Enlace privado copiado.');
    } catch {
      this.store.showToast('No se pudo copiar automáticamente.', 'info');
    }
  }
}
