import { Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Invitation, ResponseChoice } from '../../core/models/luma.models';
import {
  buildGoogleCalendarUrl,
  downloadIcsFile,
  formatSpanishDate,
  formatSpanishShortDate,
  formatTimeDisplay,
  getRelativeConfirmation,
} from '../../core/utils/date-tz';
import { generateId } from '../../core/utils/token';
import { SunflowerMarkComponent } from '../../shared/components/sunflower-mark.component';
import { AbstractPosterComponent } from '../../shared/components/abstract-poster.component';
import { ConfettiCanvasComponent } from '../../shared/components/confetti-canvas.component';
import { LumaStoreService } from '../../core/services/luma-store.service';

/**
 * Plantilla reutilizable SUNFLOWER — experiencia luminosa para parques,
 * paseos y actividades al aire libre. Visualmente distinta a CINEMA.
 */
@Component({
  selector: 'app-sunflower-experience',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    SunflowerMarkComponent,
    AbstractPosterComponent,
    ConfettiCanvasComponent,
  ],
  template: `
    <div
      class="sf-exp"
      [style.--inv-primary]="invitation.theme.primaryColor"
      [style.--inv-secondary]="invitation.theme.secondaryColor"
      [style.--inv-accent]="invitation.theme.accentColor"
      [style.--inv-text]="invitation.theme.textColor"
    >
      @if (showConfetti()) {
        <app-confetti-canvas [colors]="['#FFD43B', '#75B84B', '#25D5C4', '#FFB800', '#133D32']" [count]="64" />
      }

      <!-- Hojas flotantes sutiles -->
      <div class="sf-leaves" aria-hidden="true">
        <span class="leaf leaf--1"></span>
        <span class="leaf leaf--2"></span>
        <span class="leaf leaf--3"></span>
      </div>

      <header class="sf-top">
        <span class="sf-logo">
          <span class="sf-logo-dot"></span>
          LUMA
        </span>
        <span class="sf-pill">Plan al aire libre</span>
      </header>

      <main class="sf-flow">
        <!-- Hero editorial -->
        <section class="sf-hero">
          <div class="sf-hero-flower">
            <app-sunflower-mark
              [size]="168"
              [outerColor]="invitation.theme.primaryColor"
              [innerColor]="'#FFB800'"
              [accentColor]="invitation.theme.accentColor"
              [interactive]="true"
              [bloom]="true"
            />
          </div>
          <p class="sf-eyebrow">{{ invitation.copy.openingLine1 || 'Hoy quiero llevarte a un lugar.' }}</p>
          <h1 class="sf-title">{{ invitation.title }}</h1>
          <p class="sf-sub">{{ invitation.copy.subtitle || 'Aire libre, luz cálida y un buen momento.' }}</p>
          <button type="button" class="luma-btn luma-btn--primary" (click)="scrollTo('details')">
            {{ invitation.copy.openingCta || 'Descubrir el lugar' }} ↓
          </button>
        </section>

        <!-- Galería / Escena principal -->
        <section class="sf-gallery">
          <div class="sf-photo-frame">
            @if (primaryPhoto(); as photo) {
              <img
                [src]="photo.dataUrl"
                [alt]="photo.alt || invitation.title"
                class="sf-photo"
                [style.object-position]="photo.focalX + '% ' + photo.focalY + '%'"
              />
            } @else {
              <app-abstract-poster
                variant="PARK"
                [title]="invitation.title"
                [primaryColor]="invitation.theme.primaryColor"
                [secondaryColor]="invitation.theme.secondaryColor"
              />
            }
          </div>

          @if (secondaryPhotos().length > 0) {
            <div class="sf-mini-grid">
              @for (p of secondaryPhotos(); track p.id) {
                <div class="sf-mini-frame">
                  <img [src]="p.dataUrl" [alt]="p.alt" [style.object-position]="p.focalX + '% ' + p.focalY + '%'" />
                </div>
              }
            </div>
          }
        </section>

        <!-- Detalles editoriales -->
        <section id="sf-details" class="sf-details">
          <div class="sf-card">
            <span class="sf-card-kicker">Detalles del plan</span>
            <h2>{{ invitation.copy.revealHeadline || 'Luz dorada y buena charla.' }}</h2>
            @if (invitation.description) {
              <p class="sf-desc">{{ invitation.description }}</p>
            }

            <dl class="sf-meta-grid">
              <div>
                <dt>Fecha</dt>
                <dd>{{ formattedDate() }}</dd>
              </div>
              <div>
                <dt>Hora</dt>
                <dd>{{ formattedTime() }}</dd>
              </div>
              <div>
                <dt>Lugar</dt>
                <dd>{{ invitation.venueName || 'Por definir' }}</dd>
              </div>
              <div>
                <dt>Actividad</dt>
                <dd>{{ invitation.category }}</dd>
              </div>
            </dl>

            @if (invitation.recommendations) {
              <div class="sf-tip">
                <strong>Recomendación</strong>
                <span>{{ invitation.recommendations }}</span>
              </div>
            }

            @if (invitation.mapUrl) {
              <a [href]="invitation.mapUrl" target="_blank" rel="noopener noreferrer" class="luma-btn luma-btn--soft">
                Ver ubicación ↗
              </a>
            }
          </div>
        </section>

        <!-- Respuesta -->
        <section class="sf-rsvp">
          @if (!done()) {
            <div class="sf-card sf-card--warm">
              <h2>{{ invitation.copy.questionHeadline || '¿Te apuntas?' }}</h2>
              <div class="sf-choice-grid">
                <button
                  type="button"
                  class="sf-choice"
                  [class.is-active]="choice() === 'ACCEPT'"
                  (click)="choice.set('ACCEPT')"
                >¡De una!</button>
                <button
                  type="button"
                  class="sf-choice"
                  [class.is-active]="choice() === 'CHANGE_TIME'"
                  (click)="choice.set('CHANGE_TIME')"
                >¿Otra hora?</button>
                <button
                  type="button"
                  class="sf-choice"
                  [class.is-active]="choice() === 'CHANGE_DAY'"
                  (click)="choice.set('CHANGE_DAY')"
                >Otro día</button>
                <button
                  type="button"
                  class="sf-choice"
                  [class.is-active]="choice() === 'DECLINE'"
                  (click)="choice.set('DECLINE')"
                >No puedo</button>
              </div>

              @if (choice() === 'CHANGE_TIME') {
                <input type="time" class="luma-input" [(ngModel)]="proposedTime" aria-label="Hora propuesta" />
              }
              @if (choice() === 'CHANGE_DAY') {
                <input type="date" class="luma-input" [(ngModel)]="proposedDate" aria-label="Fecha propuesta" />
              }
              @if (choice()) {
                <textarea class="luma-textarea" placeholder="Comentario opcional..." [(ngModel)]="comment"></textarea>
              }
              @if (error()) {
                <p class="sf-err" role="alert">{{ error() }}</p>
              }

              <button
                type="button"
                class="luma-btn luma-btn--primary"
                [disabled]="!choice() || submitting()"
                (click)="submit()"
              >
                {{ submitting() ? 'Guardando...' : store.received() ? 'Responder por WhatsApp' : 'Responder' }}
              </button>
            </div>
          } @else {
            <div class="sf-card sf-card--done">
              <app-sunflower-mark [size]="96" [bloom]="true" />
              <h2>{{ choice() === 'ACCEPT' ? 'Plan confirmado.' : store.received() ? 'Gracias por avisar.' : 'Respuesta guardada.' }}</h2>
              @if (store.received()) {
                <p><strong>Envía el mensaje que se abrió en WhatsApp para avisar a {{ invitation.organizerName || 'quien te invitó' }}.</strong></p>
              }
              <p>{{ choice() === 'ACCEPT' ? confirmSub() : 'Gracias por responder.' }}</p>
              @if (choice() === 'ACCEPT') {
                <div class="sf-done-actions">
                  <button type="button" class="luma-btn luma-btn--sun" (click)="downloadIcs()">Descargar .ics</button>
                  <a [href]="googleCalUrl()" target="_blank" rel="noopener noreferrer" class="luma-btn luma-btn--ghost">
                    Google Calendar ↗
                  </a>
                </div>
              }
            </div>
          }
        </section>
      </main>
    </div>
  `,
  styles: `
    .sf-exp {
      position: relative;
      min-height: 100dvh;
      background:
        radial-gradient(circle at 82% 8%, rgba(255, 212, 59, 0.42), transparent 42%),
        radial-gradient(circle at 12% 38%, rgba(37, 213, 196, 0.2), transparent 46%),
        #FFFDF3;
      color: #133D32;
      overflow: hidden;
      padding-bottom: calc(var(--safe-bottom) + 3rem);
    }

    .sf-leaves {
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 0;
    }

    .leaf {
      position: absolute;
      width: 44px;
      height: 18px;
      border-radius: 100% 0 100% 0;
      background: rgba(117, 184, 75, 0.22);
      animation: lumaFloat 6.5s ease-in-out infinite;
    }
    .leaf--1 { top: 14%; left: 6%; transform: rotate(-18deg); }
    .leaf--2 { top: 44%; right: 5%; background: rgba(37, 213, 196, 0.22); animation-delay: 1.2s; }
    .leaf--3 { bottom: 18%; left: 10%; background: rgba(255, 212, 59, 0.34); animation-delay: 2.1s; }

    .sf-top {
      position: relative;
      z-index: 2;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: calc(var(--safe-top) + 1rem) 1.25rem;
      max-width: 780px;
      margin: 0 auto;
    }

    .sf-logo {
      display: inline-flex;
      align-items: center;
      gap: 0.42rem;
      font-family: var(--font-display);
      font-weight: 800;
      letter-spacing: 0.08em;
    }

    .sf-logo-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: #FFD43B;
      border: 2px solid #133D32;
    }

    .sf-pill {
      padding: 0.28rem 0.78rem;
      border-radius: 999px;
      background: rgba(117, 184, 75, 0.18);
      color: #133D32;
      font-size: 0.75rem;
      font-weight: 700;
    }

    .sf-flow {
      position: relative;
      z-index: 2;
      max-width: 720px;
      margin: 0 auto;
      padding: 0 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 2.2rem;
    }

    .sf-hero {
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.85rem;
      padding: 1rem 0 0.5rem;
    }

    .sf-eyebrow {
      font-size: 0.96rem;
      font-weight: 700;
      color: #2f6c3c;
    }

    .sf-title {
      font-size: clamp(2.4rem, 9vw, 3.8rem);
      font-weight: 800;
      color: #133D32;
      letter-spacing: -0.03em;
    }

    .sf-sub {
      max-width: 440px;
      color: #3a5248;
      font-size: 1.05rem;
      margin-bottom: 0.4rem;
    }

    .sf-photo-frame {
      width: 100%;
      aspect-ratio: 4 / 3.2;
      border-radius: 28px;
      overflow: hidden;
      box-shadow: 0 24px 56px rgba(19, 61, 50, 0.14);
      border: 1px solid rgba(19, 61, 50, 0.1);
    }

    .sf-photo {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .sf-mini-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 0.8rem;
      margin-top: 0.8rem;
    }

    .sf-mini-frame {
      aspect-ratio: 4 / 3;
      border-radius: 18px;
      overflow: hidden;

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    }

    .sf-card {
      background: #fff;
      border: 1px solid rgba(19, 61, 50, 0.12);
      border-radius: 26px;
      padding: 1.6rem 1.4rem;
      box-shadow: var(--shadow-card);
      display: flex;
      flex-direction: column;
      gap: 1rem;

      h2 {
        font-size: clamp(1.6rem, 5.5vw, 2.1rem);
      }
    }

    .sf-card--warm {
      background: #F8F3DE;
    }

    .sf-card--done {
      align-items: center;
      text-align: center;
    }

    .sf-card-kicker {
      font-size: 0.72rem;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #75B84B;
    }

    .sf-desc {
      color: #46574f;
    }

    .sf-meta-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 0.9rem;
      margin: 0;

      dt {
        font-size: 0.72rem;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: #5b6d64;
      }
      dd {
        margin: 0.15rem 0 0;
        font-weight: 700;
      }
    }

    .sf-tip {
      padding: 0.85rem 1rem;
      border-radius: 16px;
      background: #EFFBF7;
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      font-size: 0.88rem;
    }

    .sf-choice-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 0.6rem;
    }

    .sf-choice {
      min-height: 48px;
      padding: 0.65rem 0.9rem;
      border-radius: 16px;
      background: #fff;
      border: 1.5px solid rgba(19, 61, 50, 0.16);
      font-weight: 700;
      color: #133D32;
      transition: all 0.2s ease;

      &.is-active {
        background: #133D32;
        color: #FFD43B;
        border-color: #133D32;
      }
    }

    .sf-done-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.65rem;
    }

    .sf-err {
      padding: 0.65rem 0.85rem;
      border-radius: 12px;
      background: #FDECEB;
      color: #9E2A22;
      font-size: 0.85rem;
      font-weight: 600;
    }
  `,
})
export class SunflowerExperienceComponent {
  @Input({ required: true }) invitation!: Invitation;
  @Input() previewMode = false;
  @Output() responded = new EventEmitter<void>();

  readonly choice = signal<ResponseChoice | null>(null);
  readonly submitting = signal(false);
  readonly done = signal(false);
  readonly error = signal<string | null>(null);
  readonly showConfetti = signal(false);

  proposedTime = '';
  proposedDate = '';
  comment = '';
  private idempotencyKey = generateId('idem');

  constructor(readonly store: LumaStoreService) {}

  primaryPhoto() {
    const list = (this.invitation.media ?? []).filter((m) => m.dataUrl).sort((a, b) => a.order - b.order);
    return list.find((m) => m.isPrimary) ?? list[0] ?? null;
  }

  secondaryPhotos() {
    const primary = this.primaryPhoto();
    return (this.invitation.media ?? []).filter((m) => m.dataUrl && m.id !== primary?.id);
  }

  formattedDate(): string {
    return formatSpanishDate(this.invitation.eventDate, true);
  }

  formattedShortDate(): string {
    return formatSpanishShortDate(this.invitation.eventDate);
  }

  formattedTime(): string {
    return formatTimeDisplay(this.invitation.startTime);
  }

  confirmSub(): string {
    return getRelativeConfirmation(this.invitation.eventDate, this.invitation.timezone);
  }

  googleCalUrl(): string {
    return buildGoogleCalendarUrl(this.invitation);
  }

  scrollTo(id: string): void {
    document.getElementById('sf-' + id)?.scrollIntoView({ behavior: 'smooth' });
  }

  downloadIcs(): void {
    downloadIcsFile(this.invitation);
  }

  async submit(): Promise<void> {
    const c = this.choice();
    if (!c || this.submitting()) return;
    this.error.set(null);

    if (this.previewMode) {
      this.done.set(true);
      if (c === 'ACCEPT') this.showConfetti.set(true);
      return;
    }

    this.submitting.set(true);
    const res = await this.store.submitResponse({
      invitationId: this.invitation.id,
      token: this.invitation.link.token,
      idempotencyKey: this.idempotencyKey,
      choice: c,
      proposedTime: c === 'CHANGE_TIME' ? this.proposedTime : undefined,
      proposedDate: c === 'CHANGE_DAY' ? this.proposedDate : undefined,
      comment: this.comment,
    });
    this.submitting.set(false);
    if (!res.ok) {
      this.error.set(res.error ?? 'No se pudo guardar tu respuesta.');
      return;
    }
    this.done.set(true);
    this.responded.emit();
    if (c === 'ACCEPT') {
      this.showConfetti.set(true);
      setTimeout(() => this.showConfetti.set(false), 3800);
    }
  }
}
