import {FilmStrip,LightField} from './film-strip.component'
import {
  Component,
  EventEmitter,
  Input,
  Output,
  computed,
  signal,
} from '@angular/core';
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
  getRelativeQuestion,
} from '../../core/utils/date-tz';
import { generateId } from '../../core/utils/token';
import { SunflowerMarkComponent } from '../../shared/components/sunflower-mark.component';
import { AbstractPosterComponent } from '../../shared/components/abstract-poster.component';
import { ConfettiCanvasComponent } from '../../shared/components/confetti-canvas.component';
import { LumaStoreService } from '../../core/services/luma-store.service';

@Component({
  selector: 'app-cinema-experience',
  standalone: true,
  imports: [FilmStrip,LightField,
    CommonModule,
    FormsModule,
    SunflowerMarkComponent,
    AbstractPosterComponent,
    ConfettiCanvasComponent,
  ],
  template: `
    <div
      class="cinema-shell"
      [attr.data-profile]="invitation.theme.profile"
      [style.--beam]="invitation.theme.glowColor || invitation.theme.secondaryColor"
      [attr.data-scene]="scene()"
      [style.--inv-primary]="invitation.theme.primaryColor"
      [style.--inv-secondary]="invitation.theme.secondaryColor"
      [style.--inv-bg]="invitation.theme.backgroundColor"
      [style.--inv-surface]="invitation.theme.surfaceColor"
      [style.--inv-text]="invitation.theme.textColor"
      [style.--inv-btn]="invitation.theme.buttonColor"
      [style.--inv-btn-text]="invitation.theme.buttonTextColor"
      [style.--inv-accent]="invitation.theme.accentColor"
      [class.motion-subtle]="invitation.theme.motionIntensity === 'SUBTLE'"
    >
      @if (showConfetti()) {
        <app-confetti-canvas
          [colors]="[invitation.theme.primaryColor, invitation.theme.secondaryColor, '#FFB800', '#75B84B', '#FFFDF3']"
          [count]="confettiCount()"
        />
      }

      <!-- Barra mínima superior (navegación de escenas + omitir) -->
      @if (scene() !== 'CONFIRM') {
        <header class="cx-top" [class.cx-top--light]="scene() === 'OPENING'">
          <span class="cx-brand">
            <span class="cx-brand-dot"></span>
            LUMA
          </span>

          <div class="cx-dots" role="tablist" aria-label="Escenas de la invitación">
            @for (s of sceneOrder; track s.id; let i = $index) {
              <button
                type="button"
                class="cx-dot"
                [class.is-active]="scene() === s.id"
                [class.is-done]="currentIndex() > i"
                [attr.aria-label]="'Ir a ' + s.label"
                [attr.aria-selected]="scene() === s.id"
                (click)="goTo(s.id)"
              ></button>
            }
          </div>

          @if (scene() === 'OPENING') {
            <button type="button" class="cx-skip" (click)="skipIntro()">Omitir</button>
          } @else {
            <button type="button" class="cx-skip" (click)="prevScene()">Atrás</button>
          }
        </header>
      }

      <!-- ESCENA 1: APERTURA SOLAR CON GIRASOL INTERACTIVO -->
      @if (scene() === 'OPENING') {
        <section class="cx-stage cx-opening" aria-label="Apertura de la invitación">
          <div class="cx-sun-rings" aria-hidden="true"></div>
          <div class="cx-opening-inner">
            <div class="cx-eyebrow-pill">
              <span class="cx-dot-mini"></span>
              {{ invitation.recipientName ? 'Para ' + invitation.recipientName : 'Invitación privada' }}
            </div>

            <div class="cx-flower-stage">
              <app-sunflower-mark
                [size]="198"
                [outerColor]="'#FFD43B'"
                [innerColor]="'#FFB800'"
                [accentColor]="invitation.theme.secondaryColor"
                [interactive]="true" (click)="goTo('TRANSITION')" (keydown.enter)="goTo('TRANSITION')" (keydown.space)="goTo('TRANSITION')"
                [bloom]="true"
                [spin]="invitation.theme.motionIntensity !== 'SUBTLE'"
              />
              <span class="cx-tap-hint">Toca el girasol</span>
            </div>

            <h1 class="cx-opening-title">
              {{ invitation.copy.openingLine1 || 'Hey, tengo un plan.' }}
            </h1>
            <p class="cx-opening-sub">
              {{ openingLine2() }}
            </p>

            <div class="cx-opening-actions">
              <button type="button" class="cx-cta-dark" (click)="goTo('TRANSITION')">
                {{ invitation.copy.openingCta || 'A ver, sorpréndeme' }}
                <span aria-hidden="true">→</span>
              </button>
              <button type="button" class="cx-link-quiet" (click)="skipIntro()">
                Omitir introducción
              </button>
            </div>
          </div>
        </section>
      }

      <!-- ESCENA 2: TRANSFORMACIÓN CINEMATOGRÁFICA -->
      @if (scene() === 'TRANSITION') {
        <section class="cx-stage cx-transition" aria-label="Revelación del tipo de plan">
          <div class="cx-iris-layer" aria-hidden="true"></div>

          <!-- Perforaciones laterales de rollo de película -->
          <div class="cx-film-strip cx-film-strip--left" aria-hidden="true">
            @for (n of stripItems; track n) { <span></span> }
          </div>
          <div class="cx-film-strip cx-film-strip--right" aria-hidden="true">
            @for (n of stripItems; track n) { <span></span> }
          </div>

          <!-- Motas de luz ambiental -->
          <div class="cx-motes" aria-hidden="true">
            @for (m of motes; track $index) {
              <span
                class="cx-mote"
                [style.left.%]="m.x"
                [style.top.%]="m.y"
                [style.width.px]="m.s"
                [style.height.px]="m.s"
                [style.animation-delay]="m.d + 's'"
              ></span>
            }
          </div>

          <div class="cx-trans-inner">
            <!-- Ilustraciones originales: palomitas + tickets flotantes -->
            <div class="cx-props" aria-hidden="true">
              <div class="cx-prop cx-prop--ticket">
                <svg viewBox="0 0 110 64" fill="none">
                  <path d="M8 6H102V22C96 22 92 26.5 92 32C92 37.5 96 42 102 42V58H8V42C14 42 18 37.5 18 32C18 26.5 14 22 8 22V6Z" fill="#FFD43B"/>
                  <line x1="34" y1="14" x2="34" y2="50" stroke="#133D32" stroke-width="2" stroke-dasharray="4 4"/>
                  <circle cx="66" cy="32" r="10" fill="#133D32"/>
                  <circle cx="66" cy="32" r="4" fill="#25D5C4"/>
                </svg>
              </div>
              <div class="cx-prop cx-prop--popcorn">
                <svg viewBox="0 0 88 96" fill="none">
                  <circle cx="28" cy="26" r="11" fill="#FFFDF3"/>
                  <circle cx="44" cy="19" r="13" fill="#FFF4B8"/>
                  <circle cx="60" cy="26" r="11" fill="#FFFDF3"/>
                  <circle cx="38" cy="32" r="10" fill="#FFE680"/>
                  <circle cx="52" cy="33" r="10" fill="#FFFDF3"/>
                  <path d="M18 36H70L61 88H27L18 36Z" fill="#25D5C4"/>
                  <path d="M31 36H41L39 88H33L31 36Z" fill="#FFFDF3" opacity="0.88"/>
                  <path d="M49 36H59L55 88H49L49 36Z" fill="#FFFDF3" opacity="0.88"/>
                  <rect x="16" y="34" width="56" height="8" rx="4" fill="#133D32"/>
                </svg>
              </div>
            </div>

            <p class="cx-kicker">Escena 02 · Cambio de luz</p>
            <h2 class="cx-kinetic-title">
              <span class="cx-line" style="--d: 0ms">{{ revealWords()[0] }}</span>
              @if (revealWords()[1]) {
                <span class="cx-line cx-line--accent" style="--d: 140ms">{{ revealWords()[1] }}</span>
              }
            </h2>
            <p class="cx-trans-sub">
              Un plan para compartir la pantalla grande.
            </p>

            <button type="button" class="cx-cta-sun" (click)="goTo('POSTER')">
              Revelar la película
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </section>
      }

      <!-- ESCENA 3: REVELACIÓN DEL PÓSTER -->
      @if (scene() === 'POSTER') {
        <section
          class="cx-stage cx-poster-stage"
          aria-label="Revelación de la película"
          (pointermove)="onPosterTilt($event)"
          (pointerleave)="resetPosterTilt()"
        >
          @if(backdrop();as bg){<img class="still" alt="" [src]="bg.dataUrl" [style.object-position]="bg.focalX+'% '+bg.focalY+'%'" (error)="lost(bg.id)">}
          <app-light-field [profile]="invitation.theme.profile"/>
          <div class="cx-poster-layout">
            <div
              class="cx-poster-frame"
              [style.transform]="'perspective(1100px) rotateX(' + posterTiltY() + 'deg) rotateY(' + posterTiltX() + 'deg)'"
            >
              @if (primaryPhoto(); as photo) {
                <img
                  [src]="photo.dataUrl"
                  [alt]="photo.alt || invitation.title"
                  class="cx-poster-img" [style.object-fit]="photo.kind==='logos'||photo.width && photo.height && photo.width>photo.height?'contain':'cover'" (error)="lost(photo.id)"
                  [style.object-position]="photo.focalX + '% ' + photo.focalY + '%'"
                />
                <div class="cx-poster-vignette" aria-hidden="true"></div>
              } @else {
                <app-abstract-poster
                  variant="CINEMA"
                  [title]="invitation.title"
                  [primaryColor]="invitation.theme.primaryColor"
                  [secondaryColor]="invitation.theme.secondaryColor"
                  [bgColor]="invitation.theme.backgroundColor"
                />
              }
              <span class="cx-poster-badge">
                {{ formattedShortDate() }}
              </span>
            </div>

            <div class="cx-poster-copy">
              <p class="cx-kicker">Una noche de cine</p>
              <h2 class="cx-poster-title">{{ invitation.title }}</h2>
              <p class="cx-poster-sub">
                {{ invitation.copy.subtitle || 'Una película, algo de comer y un buen plan.' }}
              </p>

              @if(invitation.media.length>1){
                <app-film-strip [media]="invitation.media" [active]="primaryPhoto()?.id" [failed]="failed()" (selectPhoto)="focus.set($event)" (missing)="lost($event)"/>
              }
              @if(invitation.movie;as movie){
                <p>{{movie.genres.join(' · ')}} @if(movie.runtime){ · {{movie.runtime}} min} {{movie.rating}}</p>
                @if(movie.overview){<details><summary>Sinopsis</summary><p>{{movie.overview}}</p></details>}
                @if(movie.trailer){<a [href]="movie.trailer" target="_blank" rel="noreferrer">Ver tráiler ↗</a>}
                <small>Datos e imágenes · <a [href]="'https://www.themoviedb.org/movie/'+movie.id" target="_blank" rel="noreferrer">TMDB</a></small>
              }
              <div class="cx-poster-meta">
                <span>{{ invitation.peopleCount }} personas</span>
                <span aria-hidden="true">·</span>
                <span>Con {{ invitation.organizerName }}</span>
              </div>

              <button type="button" class="cx-cta-sun" (click)="goTo('TICKET')">
                Ver mi entrada
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </section>
      }

      <!-- ESCENA 4: ENTRADA DIGITAL INTERACTIVA -->
      @if (scene() === 'TICKET') {
        <section class="cx-stage cx-ticket-stage" aria-label="Entrada digital interactiva">
          <div class="cx-ticket-wrap">
            <p class="cx-kicker">Tu pase especial</p>
            <h2 class="cx-section-title">Entrada digital</h2>
            <p class="cx-section-hint">
              {{ ticketTorn() ? '¡Talón desprendido! Todo listo para confirmar.' : 'Inclina la tarjeta o toca el talón para desprenderlo.' }}
            </p>

            <div
              class="cx-ticket luma-grain"
              [class.is-torn]="ticketTorn()"
              (pointermove)="onTicketTilt($event)"
              (pointerleave)="resetTicketTilt()"
              [style.transform]="'perspective(1100px) rotateX(' + ticketTiltY() + 'deg) rotateY(' + ticketTiltX() + 'deg)'"
            >
              <div class="cx-ticket-sheen" aria-hidden="true"></div>

              <!-- Cuerpo principal de la entrada -->
              <div class="cx-ticket-main">
                <div class="cx-ticket-head">
                  <div class="cx-ticket-brand">
                    <span class="cx-dot-sun"></span>
                    <span>LUMA · CINEMA</span>
                  </div>
                  <span class="cx-ticket-edition">{{ formattedShortDate() }}</span>
                </div>

                <h3 class="cx-ticket-title">{{ invitation.title }}</h3>

                <dl class="cx-ticket-grid">
                  <div>
                    <dt>Fecha</dt>
                    <dd>{{ formattedFullDate() }}</dd>
                  </div>
                  <div>
                    <dt>Hora</dt>
                    <dd [class.is-pending]="!invitation.startTime">{{ formattedTime() }}</dd>
                  </div>
                  <div>
                    <dt>Lugar</dt>
                    <dd [class.is-pending]="!invitation.venueName">{{ invitation.venueName || 'Por definir' }}</dd>
                  </div>
                  <div>
                    <dt>Personas</dt>
                    <dd>{{ invitation.peopleCount }}</dd>
                  </div>
                  <div>
                    <dt>Organiza</dt>
                    <dd>{{ invitation.organizerName || 'Por definir' }}</dd>
                  </div>
                  <div>
                    <dt>Zona horaria</dt>
                    <dd>{{ invitation.timezone }}</dd>
                  </div>
                </dl>

                @if (invitation.copy.ticketNotes || invitation.address) {
                  <p class="cx-ticket-notes">
                    {{ invitation.address ? invitation.address + ' — ' : '' }}{{ invitation.copy.ticketNotes }}
                  </p>
                }

                @if (invitation.mapUrl) {
                  <a
                    [href]="invitation.mapUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="cx-map-pill"
                  >
                    Consultar ubicación ↗
                  </a>
                }
              </div>

              <!-- Perforación + Talón desgarable -->
              <div class="cx-ticket-perf" aria-hidden="true"></div>

              <button
                type="button"
                class="cx-ticket-stub"
                (click)="toggleTear()"
                [attr.aria-label]="ticketTorn() ? 'Volver a unir talón decorativo' : 'Desprender talón decorativo'"
              >
                <span class="cx-stub-label">{{ ticketTorn() ? 'TALÓN LISTO ✓' : 'TOCA PARA RASGAR' }}</span>
                <div class="cx-barcode" aria-hidden="true">
                  @for (w of barcodeBars; track $index) {
                    <span [style.width.px]="w"></span>
                  }
                </div>
                <span class="cx-stub-disclaimer">Diseño decorativo · no válido como boleto real</span>
              </button>
            </div>

            <button type="button" class="cx-cta-sun" (click)="goTo('RSVP')">
              Continuar a responder
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </section>
      }

      <!-- ESCENA 5: RESPUESTA (ACCESIBLE, SIN PATRONES MANIPULATIVOS) -->
      @if (scene() === 'RSVP') {
        <section class="cx-stage cx-rsvp-stage" aria-label="Responder a la invitación">
          <div class="cx-rsvp-card">
            <div class="cx-rsvp-flower">
              <app-sunflower-mark
                [size]="68"
                [outerColor]="invitation.theme.primaryColor"
                [innerColor]="invitation.theme.accentColor"
                [accentColor]="invitation.theme.secondaryColor"
                [spin]="false"
              />
            </div>

            <h2 class="cx-rsvp-title">
              {{ invitation.copy.questionHeadline || 'Entonces... ¿qué dices?' }}
            </h2>
            <p class="cx-rsvp-meta">
              {{ invitation.title }} · {{ formattedShortDate() }} · {{ formattedTime() }}
            </p>

            <div class="cx-choices" role="radiogroup" aria-label="Opciones de respuesta">
              <button
                type="button"
                class="cx-choice"
                [class.is-selected]="selectedChoice() === 'ACCEPT'"
                (click)="selectChoice('ACCEPT')"
              >
                <span class="cx-choice-title">¡De una!</span>
                <span class="cx-choice-sub">Cuenta conmigo</span>
              </button>

              <button
                type="button"
                class="cx-choice"
                [class.is-selected]="selectedChoice() === 'CHANGE_TIME'"
                (click)="selectChoice('CHANGE_TIME')"
              >
                <span class="cx-choice-title">¿Cambiamos la hora?</span>
                <span class="cx-choice-sub">Propón otra hora</span>
              </button>

              <button
                type="button"
                class="cx-choice"
                [class.is-selected]="selectedChoice() === 'CHANGE_DAY'"
                (click)="selectChoice('CHANGE_DAY')"
              >
                <span class="cx-choice-title">Mejor otro día.</span>
                <span class="cx-choice-sub">Elige una fecha alternativa</span>
              </button>

              <button
                type="button"
                class="cx-choice"
                [class.is-selected]="selectedChoice() === 'DECLINE'"
                (click)="selectChoice('DECLINE')"
              >
                <span class="cx-choice-title">Esta vez no puedo.</span>
                <span class="cx-choice-sub">Quizá para la próxima</span>
              </button>
            </div>

            @if (selectedChoice() === 'CHANGE_TIME') {
              <div class="cx-extra-field">
                <label class="cx-label-light" for="cx-prop-time">¿Qué hora te queda mejor?</label>
                <input
                  id="cx-prop-time"
                  type="time"
                  class="cx-input"
                  [(ngModel)]="proposedTime"
                />
              </div>
            }

            @if (selectedChoice() === 'CHANGE_DAY') {
              <div class="cx-extra-field">
                <label class="cx-label-light" for="cx-prop-date">¿Qué otro día te funciona?</label>
                <input
                  id="cx-prop-date"
                  type="date"
                  class="cx-input"
                  [(ngModel)]="proposedDate"
                />
              </div>
            }

            @if (selectedChoice()) {
              <div class="cx-extra-field">
                <label class="cx-label-light" for="cx-comment">Comentario opcional</label>
                <textarea
                  id="cx-comment"
                  rows="2"
                  class="cx-input cx-textarea"
                  placeholder="Ej: Llevo ganas de palomitas..."
                  [(ngModel)]="comment"
                ></textarea>
              </div>
            }

            @if (submitError()) {
              <p class="cx-error" role="alert">{{ submitError() }}</p>
            }

            <button
              type="button"
              class="cx-cta-sun cx-cta-full"
              [disabled]="!selectedChoice() || submitting()"
              (click)="sendResponse()"
            >
              {{ submitting() ? 'Guardando respuesta...' : store.received() ? 'Responder por WhatsApp' : 'Enviar mi respuesta' }}
            </button>
          </div>
        </section>
      }

      <!-- ESCENA 6: CONFIRMACIÓN / RESULTADO -->
      @if (scene() === 'CONFIRM') {
        <section class="cx-stage cx-confirm-stage" aria-label="Respuesta registrada">
          <div class="cx-confirm-card">
            <div class="cx-confirm-bloom">
              <app-sunflower-mark
                [size]="136"
                [outerColor]="invitation.theme.primaryColor"
                [innerColor]="invitation.theme.accentColor"
                [accentColor]="invitation.theme.secondaryColor"
                [bloom]="true"
                [spin]="true"
              />
            </div>
            @if (store.received()) {
              <p class="cx-confirm-sub"><strong>Envía el mensaje que se abrió en WhatsApp para avisar a {{ invitation.organizerName || 'quien te invitó' }}.</strong></p>
            }

            @if (lastChoice() === 'ACCEPT') {
              <span class="cx-confirm-badge">{{ store.received() ? 'Un último paso' : 'Guardado en el plan' }}</span>
              <h2 class="cx-confirm-title">{{ invitation.copy.confirmHeadline || 'Plan confirmado.' }}</h2>
              <p class="cx-confirm-sub">{{ confirmationLine2() }}</p>

              <div class="cx-cal-pill">
                <div class="cx-cal-box">
                  <span>{{ calMonth() }}</span>
                  <strong>{{ calDay() }}</strong>
                </div>
                <div class="cx-cal-info">
                  <strong>{{ invitation.title }}</strong>
                  <span>{{ formattedTime() }} · {{ invitation.venueName || 'Lugar por definir' }}</span>
                </div>
              </div>

              <div class="cx-confirm-actions">
                <button type="button" class="cx-cta-sun" (click)="downloadIcs()">
                  Descargar archivo .ics
                </button>
                <a
                  [href]="googleCalUrl()"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="cx-cta-outline"
                >
                  Abrir en Google Calendar ↗
                </a>
                @if (invitation.mapUrl) {
                  <a
                    [href]="invitation.mapUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="cx-cta-outline"
                  >
                    Ver ubicación ↗
                  </a>
                }
                <button type="button" class="cx-link-quiet-light" (click)="replay()">
                  Volver a ver la invitación
                </button>
              </div>
              <p class="cx-cal-note">
                Descargar el .ics o abrir Google Calendar prepara el evento para que tú decidas guardarlo.
              </p>
            } @else if (lastChoice() === 'CHANGE_TIME' || lastChoice() === 'CHANGE_DAY') {
              <span class="cx-confirm-badge">{{ store.received() ? 'Un último paso' : 'Propuesta enviada' }}</span>
              <h2 class="cx-confirm-title">Anotado tu cambio.</h2>
              <p class="cx-confirm-sub">
                {{ invitation.organizerName }} verá tu propuesta
                @if (proposedTime && lastChoice() === 'CHANGE_TIME') { ({{ formatTimeOnly(proposedTime) }}) }
                @if (proposedDate && lastChoice() === 'CHANGE_DAY') { ({{ formatShortOnly(proposedDate) }}) }
                {{ store.received() ? 'cuando envíes el mensaje.' : 'en su panel.' }}
              </p>
              <button type="button" class="cx-cta-sun" (click)="replay()">
                Volver a ver la invitación
              </button>
            } @else {
              <span class="cx-confirm-badge">Gracias por avisar</span>
              <h2 class="cx-confirm-title">Queda para la próxima.</h2>
              <p class="cx-confirm-sub">
                Siempre habrá más planes.
              </p>
              <button type="button" class="cx-cta-sun" (click)="replay()">
                Volver a ver la invitación
              </button>
            }
          </div>
        </section>
      }
    </div>
  `,
  styles: `
    .cinema-shell {
      position: relative;
      min-height: 100dvh;
      width: 100%;
      overflow: hidden;
      background: var(--inv-bg, #0E1F1A);
      color: var(--inv-text, #FFFDF3);
      font-family: var(--font-body);
    }

    /* Header flotante */
    .cx-top {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      z-index: 40;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: calc(var(--safe-top) + 0.9rem) 1.15rem 0.75rem;
      color: #FFFDF3;
    }

    .cx-top--light {
      color: #133D32;
    }

    .cx-brand {
      display: inline-flex;
      align-items: center;
      gap: 0.42rem;
      font-family: var(--font-display);
      font-weight: 800;
      font-size: 0.95rem;
      letter-spacing: 0.08em;
    }

    .cx-brand-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--inv-secondary, #25D5C4);
    }

    .cx-dots {
      display: flex;
      align-items: center;
      gap: 0.4rem;
    }

    .cx-dot {
      width: 8px;
      height: 8px;
      padding: 0;
      border-radius: 999px;
      background: currentColor;
      opacity: 0.28;
      transition: width 0.3s var(--ease-spring), opacity 0.25s ease, background-color 0.25s ease;

      &.is-done {
        opacity: 0.55;
      }

      &.is-active {
        width: 24px;
        opacity: 1;
        background: var(--inv-primary, #FFD43B);
      }
    }

    .cx-top--light .cx-dot.is-active {
      background: #133D32;
    }

    .cx-skip {
      font-size: 0.84rem;
      font-weight: 700;
      padding: 0.35rem 0.75rem;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.14);
      backdrop-filter: blur(8px);
      transition: transform 0.2s ease;

      &:active {
        transform: scale(0.95);
      }
    }

    .cx-top--light .cx-skip {
      background: rgba(19, 61, 50, 0.09);
      color: #133D32;
    }

    /* Escena base */
    .cx-stage {
      min-height: 100dvh;
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: calc(var(--safe-top) + 4.5rem) 1.25rem calc(var(--safe-bottom) + 2rem);
      position: relative;
      animation: lumaFadeRise 0.5s var(--ease-editorial);
    }

    /* ESCENA 1 — APERTURA */
    .cx-opening {
      background:
        radial-gradient(circle at 50% 34%, #FFF1A8 0%, var(--inv-primary, #FFD43B) 48%, var(--inv-accent, #FFB800) 100%);
      color: #133D32;
      text-align: center;
    }

    .cx-sun-rings {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background:
        radial-gradient(circle at 50% 38%, transparent 150px, rgba(19, 61, 50, 0.05) 151px, transparent 154px),
        radial-gradient(circle at 50% 38%, transparent 250px, rgba(19, 61, 50, 0.04) 251px, transparent 254px);
    }

    .cx-opening-inner {
      position: relative;
      z-index: 2;
      width: 100%;
      max-width: 440px;
      display: flex;
      flex-direction: column;
      align-items: center;
    }

    .cx-eyebrow-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      padding: 0.35rem 0.9rem;
      border-radius: 999px;
      font-size: 0.78rem;
      font-weight: 700;
      background: rgba(19, 61, 50, 0.09);
      color: #133D32;
      margin-bottom: 1.4rem;
    }

    .cx-dot-mini {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--inv-secondary, #25D5C4);
    }

    .cx-flower-stage {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.55rem;
      margin-bottom: 1.6rem;
    }

    .cx-tap-hint {
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: rgba(19, 61, 50, 0.62);
    }

    .cx-opening-title {
      font-size: clamp(2.15rem, 9vw, 3.2rem);
      font-weight: 800;
      color: #0B211B;
      letter-spacing: -0.03em;
      margin-bottom: 0.55rem;
    }

    .cx-opening-sub {
      font-size: clamp(1.12rem, 4.4vw, 1.38rem);
      font-weight: 600;
      color: #133D32;
      margin-bottom: 2rem;
    }

    .cx-opening-actions {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.75rem;
      width: 100%;
    }

    .cx-cta-dark {
      width: 100%;
      max-width: 310px;
      min-height: 54px;
      padding: 0.9rem 1.6rem;
      border-radius: 999px;
      background: #133D32;
      color: #FFFDF3;
      font-family: var(--font-display);
      font-size: 1.05rem;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      box-shadow: 0 16px 36px rgba(11, 33, 27, 0.28);
      transition: transform 0.28s var(--ease-spring), background-color 0.2s ease;

      &:hover {
        transform: translateY(-2px) scale(1.01);
        background: #0B211B;
      }
      &:active {
        transform: scale(0.97);
      }
    }

    .cx-link-quiet {
      font-size: 0.85rem;
      font-weight: 700;
      color: rgba(19, 61, 50, 0.75);
      padding: 0.35rem 0.75rem;
      text-decoration: underline;
      text-underline-offset: 4px;
    }

    .cx-link-quiet-light {
      font-size: 0.85rem;
      font-weight: 600;
      color: rgba(255, 253, 243, 0.78);
      padding: 0.4rem 0.75rem;
      text-decoration: underline;
      text-underline-offset: 4px;
    }

    /* Botones oscuros */
    .cx-cta-sun {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      min-height: 52px;
      padding: 0.85rem 1.7rem;
      border-radius: 999px;
      background: var(--inv-btn, #FFD43B);
      color: var(--inv-btn-text, #0B211B);
      font-family: var(--font-display);
      font-weight: 800;
      font-size: 1rem;
      box-shadow: 0 14px 32px rgba(255, 184, 0, 0.26);
      transition: transform 0.26s var(--ease-spring), opacity 0.2s ease;

      &:hover:not(:disabled) {
        transform: translateY(-2px);
      }
      &:active:not(:disabled) {
        transform: scale(0.96);
      }
      &:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
    }

    .cx-cta-full {
      width: 100%;
    }

    .cx-cta-outline {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 46px;
      padding: 0.7rem 1.35rem;
      border-radius: 999px;
      border: 1.5px solid rgba(255, 253, 243, 0.28);
      color: #FFFDF3;
      font-weight: 700;
      font-size: 0.92rem;
    }

    /* ESCENA 2 — TRANSFORMACIÓN */
    .cx-transition {
      background:
        radial-gradient(circle at 50% 30%, rgba(255, 212, 59, 0.2), transparent 52%),
        radial-gradient(circle at 80% 75%, rgba(37, 213, 196, 0.16), transparent 50%),
        var(--inv-bg, #0E1F1A);
      text-align: center;
      animation: lumaIrisOpen 0.85s var(--ease-cinematic);
    }

    .cx-iris-layer {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background: radial-gradient(circle at center, transparent 40%, rgba(0, 0, 0, 0.45) 100%);
    }

    .cx-film-strip {
      position: absolute;
      top: 0;
      bottom: 0;
      width: 22px;
      display: flex;
      flex-direction: column;
      justify-content: space-around;
      padding: 0.5rem 5px;
      opacity: 0.2;
      pointer-events: none;

      span {
        display: block;
        width: 12px;
        height: 18px;
        border-radius: 3px;
        background: #FFFDF3;
      }
    }
    .cx-film-strip--left { left: 4px; }
    .cx-film-strip--right { right: 4px; }

    .cx-motes {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }

    .cx-mote {
      position: absolute;
      border-radius: 50%;
      background: var(--inv-primary, #FFD43B);
      opacity: 0.45;
      animation: lumaFloat 5.2s ease-in-out infinite;
    }

    .cx-trans-inner {
      position: relative;
      z-index: 2;
      max-width: 520px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1.15rem;
    }

    .cx-props {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 1.4rem;
      margin-bottom: 0.5rem;
    }

    .cx-prop--ticket {
      width: 108px;
      transform: rotate(-10deg);
      animation: lumaFloat 4.4s ease-in-out infinite;
    }

    .cx-prop--popcorn {
      width: 82px;
      transform: rotate(7deg);
      animation: lumaFloat 4.9s ease-in-out infinite reverse;
    }

    .cx-kicker {
      font-size: 0.74rem;
      font-weight: 800;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: var(--inv-secondary, #25D5C4);
    }

    .cx-kinetic-title {
      display: flex;
      flex-direction: column;
      font-size: clamp(2.8rem, 11vw, 4.6rem);
      font-weight: 800;
      line-height: 0.96;
      letter-spacing: -0.04em;
    }

    .cx-line {
      display: inline-block;
      animation: lumaFadeRise 0.65s var(--ease-spring) backwards;
      animation-delay: var(--d, 0ms);
    }

    .cx-line--accent {
      color: var(--inv-primary, #FFD43B);
    }

    .cx-trans-sub {
      color: rgba(255, 253, 243, 0.8);
      font-size: 1.05rem;
      max-width: 340px;
      margin-bottom: 0.6rem;
    }

    /* ESCENA 3 — PÓSTER */
    .cx-poster-stage {
      background:
        radial-gradient(circle at 30% 25%, rgba(255, 212, 59, 0.2), transparent 55%),
        radial-gradient(circle at 80% 70%, rgba(37, 213, 196, 0.18), transparent 50%),
        var(--inv-bg, #0E1F1A);
    }

    .cx-poster-layout {
      position: relative;
      z-index: 2;
      width: 100%;
      max-width: 940px;
      display: grid;
      grid-template-columns: 1fr;
      gap: 1.15rem;
      align-items: center;
      justify-items: center;
      text-align: center;
    }

    @media (min-width: 780px) {
      .cx-poster-layout {
        grid-template-columns: minmax(280px, 360px) 1fr;
        text-align: left;
        justify-items: start;
        gap: 3rem;
      }
    }

    .cx-poster-frame {
      position: relative;
      width: min(260px, 68vw);
      aspect-ratio: 3 / 3.9;
      border-radius: 26px;
      overflow: hidden;
      box-shadow: 0 30px 70px rgba(0, 0, 0, 0.52), 0 0 0 1px rgba(255, 253, 243, 0.16);
      transition: transform 0.25s ease-out;
      will-change: transform;
    }

    @media (min-width: 780px) {
      .cx-poster-frame {
        width: 340px;
        aspect-ratio: 3 / 4.1;
      }
    }

    .cx-poster-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .cx-poster-vignette {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, transparent 58%, rgba(11, 33, 27, 0.72) 100%);
      pointer-events: none;
    }

    .cx-poster-badge {
      position: absolute;
      top: 14px;
      left: 14px;
      padding: 0.32rem 0.78rem;
      border-radius: 999px;
      background: rgba(11, 33, 27, 0.72);
      color: var(--inv-primary, #FFD43B);
      font-size: 0.76rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      backdrop-filter: blur(8px);
    }

    .cx-poster-copy {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.55rem;
    }

    @media (min-width: 780px) {
      .cx-poster-copy {
        align-items: flex-start;
      }
    }

    .cx-poster-title {

      font-weight: 800;
      line-height: 0.92;
      color: var(--inv-primary, #FFD43B);
      letter-spacing: -0.04em;
    }

    .cx-poster-sub {
      font-size: clamp(1.05rem, 3.8vw, 1.25rem);
      color: rgba(255, 253, 243, 0.9);
      max-width: 390px;
    }

    .cx-poster-meta {
      display: inline-flex;
      gap: 0.5rem;
      font-size: 0.88rem;
      font-weight: 700;
      color: var(--inv-secondary, #25D5C4);
      margin-bottom: 0.6rem;
    }

    /* ESCENA 4 — ENTRADA DIGITAL */
    .cx-ticket-stage {
      background:
        radial-gradient(circle at 50% 15%, rgba(37, 213, 196, 0.16), transparent 50%),
        var(--inv-bg, #0E1F1A);
    }

    .cx-ticket-wrap {
      width: 100%;
      max-width: 440px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1rem;
      text-align: center;
    }

    .cx-section-title {
      font-size: clamp(1.9rem, 7vw, 2.5rem);
      font-weight: 800;
    }

    .cx-section-hint {
      font-size: 0.88rem;
      color: rgba(255, 253, 243, 0.72);
      margin-bottom: 0.3rem;
    }

    .cx-ticket {
      position: relative;
      width: 100%;
      background: var(--inv-surface, #FFFDF3);
      color: #133D32;
      border-radius: 26px;
      overflow: hidden;
      text-align: left;
      box-shadow: 0 28px 70px rgba(0, 0, 0, 0.45);
      transition: transform 0.25s ease-out;
      will-change: transform;
    }

    .cx-ticket-sheen {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background: linear-gradient(125deg, transparent 20%, rgba(255, 212, 59, 0.16) 50%, transparent 80%);
      z-index: 1;
    }

    .cx-ticket-main {
      position: relative;
      z-index: 2;
      padding: 1.5rem 1.4rem 1.2rem;
    }

    .cx-ticket-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 0.72rem;
      font-weight: 800;
      letter-spacing: 0.12em;
      color: #133D32;
      margin-bottom: 0.9rem;
    }

    .cx-ticket-brand {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
    }

    .cx-dot-sun {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--inv-primary, #FFD43B);
      box-shadow: 0 0 0 3px rgba(255, 212, 59, 0.3);
    }

    .cx-ticket-edition {
      padding: 0.24rem 0.6rem;
      border-radius: 999px;
      background: #133D32;
      color: #FFD43B;
      letter-spacing: 0.04em;
    }

    .cx-ticket-title {
      font-size: clamp(2rem, 8vw, 2.7rem);
      font-weight: 800;
      color: #0B211B;
      margin-bottom: 1.1rem;
      line-height: 0.98;
    }

    .cx-ticket-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 0.85rem 1rem;
      margin: 0 0 1rem;

      dt {
        font-size: 0.68rem;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.09em;
        color: #556159;
      }

      dd {
        margin: 0.12rem 0 0;
        font-size: 0.92rem;
        font-weight: 700;
        color: #133D32;

        &.is-pending {
          color: #826400;
          font-style: italic;
        }
      }
    }

    .cx-ticket-notes {
      font-size: 0.82rem;
      color: #46544b;
      padding-top: 0.7rem;
      border-top: 1px dashed rgba(19, 61, 50, 0.16);
    }

    .cx-map-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      margin-top: 0.75rem;
      padding: 0.42rem 0.85rem;
      border-radius: 999px;
      background: rgba(37, 213, 196, 0.2);
      color: #0b5d56;
      font-size: 0.82rem;
      font-weight: 700;
    }

    .cx-ticket-perf {
      position: relative;
      height: 0;
      border-top: 2px dashed rgba(19, 61, 50, 0.22);
      margin: 0 1.2rem;

      &::before,
      &::after {
        content: '';
        position: absolute;
        top: -12px;
        width: 24px;
        height: 24px;
        border-radius: 50%;
        background: var(--inv-bg, #0E1F1A);
      }
      &::before { left: -2.1rem; }
      &::after { right: -2.1rem; }
    }

    .cx-ticket-stub {
      position: relative;
      z-index: 2;
      width: 100%;
      padding: 1rem 1.4rem 1.2rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.55rem;
      background: var(--inv-primary, #FFD43B);
      color: #0B211B;
      transition: transform 0.5s var(--ease-spring), opacity 0.35s ease;
    }

    .cx-ticket.is-torn .cx-ticket-stub {
      transform: translateY(10px) rotate(-1.8deg);
      background: #25D5C4;
    }

    .cx-stub-label {
      font-size: 0.72rem;
      font-weight: 800;
      letter-spacing: 0.14em;
    }

    .cx-barcode {
      display: flex;
      align-items: stretch;
      gap: 2.5px;
      height: 30px;

      span {
        display: block;
        background: #0B211B;
        border-radius: 1px;
      }
    }

    .cx-stub-disclaimer {
      font-size: 0.68rem;
      font-weight: 600;
      opacity: 0.78;
    }

    /* ESCENA 5 — RSVP */
    .cx-rsvp-stage {
      background:
        radial-gradient(circle at 50% 22%, rgba(255, 212, 59, 0.18), transparent 52%),
        var(--inv-bg, #0E1F1A);
    }

    .cx-rsvp-card {
      width: 100%;
      max-width: 440px;
      padding: 1.8rem 1.4rem;
      border-radius: 28px;
      background: rgba(255, 253, 243, 0.06);
      border: 1px solid rgba(255, 253, 243, 0.14);
      backdrop-filter: blur(12px);
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 1rem;
    }

    .cx-rsvp-title {
      font-size: clamp(1.9rem, 7vw, 2.4rem);
      font-weight: 800;
    }

    .cx-rsvp-meta {
      font-size: 0.88rem;
      color: var(--inv-secondary, #25D5C4);
      font-weight: 700;
    }

    .cx-choices {
      width: 100%;
      display: grid;
      grid-template-columns: 1fr;
      gap: 0.65rem;
    }

    .cx-choice {
      width: 100%;
      padding: 0.95rem 1.15rem;
      border-radius: 18px;
      border: 1.5px solid rgba(255, 253, 243, 0.2);
      background: rgba(255, 253, 243, 0.05);
      color: #FFFDF3;
      display: flex;
      align-items: center;
      justify-content: space-between;
      text-align: left;
      transition: border-color 0.2s ease, background-color 0.2s ease, transform 0.2s var(--ease-spring);

      &:hover {
        background: rgba(255, 253, 243, 0.1);
      }

      &.is-selected {
        background: var(--inv-primary, #FFD43B);
        border-color: var(--inv-primary, #FFD43B);
        color: #0B211B;
        transform: scale(1.015);

        .cx-choice-sub {
          color: rgba(11, 33, 27, 0.72);
        }
      }
    }

    .cx-choice-title {
      font-family: var(--font-display);
      font-weight: 800;
      font-size: 1.05rem;
    }

    .cx-choice-sub {
      font-size: 0.78rem;
      color: rgba(255, 253, 243, 0.68);
    }

    .cx-extra-field {
      width: 100%;
      text-align: left;
      display: flex;
      flex-direction: column;
      gap: 0.38rem;
    }

    .cx-label-light {
      font-size: 0.8rem;
      font-weight: 700;
      color: rgba(255, 253, 243, 0.86);
    }

    .cx-input {
      width: 100%;
      min-height: 46px;
      padding: 0.7rem 0.9rem;
      border-radius: 14px;
      border: 1.5px solid rgba(255, 253, 243, 0.24);
      background: rgba(11, 33, 27, 0.72);
      color: #FFFDF3;

      &:focus {
        outline: none;
        border-color: var(--inv-secondary, #25D5C4);
      }
    }

    .cx-textarea {
      resize: vertical;
      min-height: 70px;
    }

    .cx-error {
      width: 100%;
      padding: 0.7rem 0.9rem;
      border-radius: 12px;
      background: rgba(217, 72, 59, 0.2);
      border: 1px solid #f08a80;
      color: #ffe2de;
      font-size: 0.86rem;
      font-weight: 600;
    }

    /* ESCENA 6 — CONFIRMACIÓN */
    .cx-confirm-stage {
      background:
        radial-gradient(circle at 50% 30%, rgba(255, 212, 59, 0.28), transparent 55%),
        radial-gradient(circle at 80% 80%, rgba(37, 213, 196, 0.22), transparent 50%),
        var(--inv-bg, #0E1F1A);
    }

    .cx-confirm-card {
      width: 100%;
      max-width: 440px;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 0.95rem;
    }

    .cx-confirm-badge {
      padding: 0.3rem 0.8rem;
      border-radius: 999px;
      background: rgba(37, 213, 196, 0.2);
      color: var(--inv-secondary, #25D5C4);
      font-size: 0.76rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    .cx-confirm-title {
      font-size: clamp(2.2rem, 9vw, 3.2rem);
      font-weight: 800;
      color: var(--inv-primary, #FFD43B);
    }

    .cx-confirm-sub {
      font-size: 1.15rem;
      color: rgba(255, 253, 243, 0.9);
      margin-bottom: 0.4rem;
    }

    .cx-cal-pill {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 0.95rem;
      padding: 0.9rem;
      border-radius: 20px;
      background: #FFFDF3;
      color: #133D32;
      text-align: left;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.32);
      margin: 0.4rem 0;
    }

    .cx-cal-box {
      flex-shrink: 0;
      width: 58px;
      height: 58px;
      border-radius: 14px;
      background: #133D32;
      color: #FFD43B;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      line-height: 1;

      span {
        font-size: 0.65rem;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.08em;
      }

      strong {
        font-family: var(--font-display);
        font-size: 1.5rem;
        margin-top: 2px;
      }
    }

    .cx-cal-info {
      display: flex;
      flex-direction: column;
      gap: 0.15rem;

      strong {
        font-family: var(--font-display);
        font-size: 1.1rem;
      }
      span {
        font-size: 0.84rem;
        color: #556159;
      }
    }

    .cx-confirm-actions {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
      margin-top: 0.4rem;
    }

    .cx-cal-note {
      font-size: 0.74rem;
      color: rgba(255, 253, 243, 0.62);
      max-width: 340px;
    }

    .still{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.19}
    .cx-opening{--inv-primary:#ffd43b;--inv-accent:#ffb800}
    .cx-poster-layout,.cx-poster-copy{min-width:0;max-width:100%;overflow-wrap:anywhere}

    .cx-poster-copy{width:100%}
    .cx-poster-title{font-size:clamp(2rem,10vw,4.8rem);text-wrap:balance}
    .cx-poster-copy a,summary{color:var(--inv-primary);cursor:pointer;text-decoration:underline}
    .cx-poster-copy details{max-width:42ch;line-height:1.55}
    .cx-transition{animation:aperture .65s ease-out}
    @keyframes aperture{from{clip-path:circle(3% at 50% 44%);background-color:#ffd43b}to{clip-path:circle(95% at 50% 44%)}}
    [data-profile="Acción"] .cx-poster-title{text-transform:uppercase;font-weight:900;letter-spacing:-.055em}

    [data-profile="Terror"] .cx-poster-stage{animation-duration:2s;box-shadow:inset 0 0 130px #000}
    [data-profile="Comedia"] .cx-poster-stage{animation-timing-function:cubic-bezier(.3,1.6,.4,1)}
    [data-profile="Comedia"] .cx-poster-title{rotate:-3deg}
    [data-profile="Animación"] .cx-poster-frame{border-radius:44% 56% 40% 60% / 38% 36% 64% 62%}
    [data-profile="Drama"] .cx-poster-title{font:italic 500 clamp(2.4rem,10vw,5rem)/1 Georgia,serif}
    @media(prefers-reduced-motion:reduce){.cinema-shell *{animation:none!important;transition:none!important}}
    .motion-subtle * {
      animation: none !important;
    }
  `,
})
export class CinemaExperienceComponent {
  @Input({ required: true }) invitation!: Invitation;
  @Input() previewMode = false;
  @Output() responded = new EventEmitter<void>();

  readonly sceneOrder: Array<{ id: 'OPENING' | 'TRANSITION' | 'POSTER' | 'TICKET' | 'RSVP'; label: string }> = [
    { id: 'OPENING', label: 'Apertura' },
    { id: 'TRANSITION', label: 'Cine' },
    { id: 'POSTER', label: 'Póster' },
    { id: 'TICKET', label: 'Entrada' },
    { id: 'RSVP', label: 'Responder' },
  ];

  readonly scene = signal<'OPENING' | 'TRANSITION' | 'POSTER' | 'TICKET' | 'RSVP' | 'CONFIRM'>('OPENING');
  readonly ticketTorn = signal(false);
  readonly selectedChoice = signal<ResponseChoice | null>(null);
  readonly lastChoice = signal<ResponseChoice | null>(null);
  readonly submitting = signal(false);
  readonly submitError = signal<string | null>(null);
  readonly showConfetti = signal(false);

  readonly posterTiltX = signal(0);
  readonly posterTiltY = signal(0);
  readonly ticketTiltX = signal(0);
  readonly ticketTiltY = signal(0);

  proposedTime = '';
  proposedDate = '';
  comment = '';
  private idempotencyKey = generateId('idem');

  readonly stripItems = Array.from({ length: 12 }, (_, i) => i);
  readonly motes = Array.from({ length: 14 }, (_, i) => ({
    x: (i * 29 + 7) % 94,
    y: (i * 41 + 11) % 92,
    s: 3 + (i % 4) * 2,
    d: (i % 5) * 0.7,
  }));
  readonly barcodeBars = [2, 1, 3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 1, 2, 1, 3, 1, 2, 2, 1, 3, 2];

  readonly currentIndex = computed(() =>
    this.sceneOrder.findIndex((s) => s.id === this.scene())
  );

  constructor(readonly store: LumaStoreService) {}

  openingLine2(): string {
    return (
      this.invitation.copy.openingLine2Override?.trim() ||
      getRelativeQuestion(this.invitation.eventDate, this.invitation.timezone)
    );
  }

  confirmationLine2(): string {
    return (
      this.invitation.copy.confirmSublineOverride?.trim() ||
      getRelativeConfirmation(this.invitation.eventDate, this.invitation.timezone)
    );
  }

  revealWords(): [string, string] {
    const headline = (this.invitation.copy.revealHeadline || 'Nos vamos al cine.').trim();
    const parts = headline.split(' ');
    if (parts.length <= 2) return [headline, ''];
    return [parts.slice(0, 2).join(' '), parts.slice(2).join(' ')];
  }

  readonly focus=signal('')
  readonly failed=signal<string[]>([])
  lost(id:string){this.failed.update(ids=>[...ids,id])}
  backdrop(){return this.invitation.media.find(m=>m.background&&!this.failed().includes(m.id))}
  primaryPhoto():Invitation['media'][number]|null {
    const list=this.invitation.media.filter(m=>!this.failed().includes(m.id))
    return list.find(m=>m.id===this.focus())??list.find(m=>m.isPrimary)??list[0]??null
  }

  formattedFullDate(): string {
    return formatSpanishDate(this.invitation.eventDate, true);
  }

  formattedShortDate(): string {
    return formatSpanishShortDate(this.invitation.eventDate);
  }

  formattedTime(): string {
    return formatTimeDisplay(this.invitation.startTime);
  }

  formatTimeOnly(t: string): string {
    return formatTimeDisplay(t);
  }

  formatShortOnly(d: string): string {
    return formatSpanishShortDate(d);
  }

  calMonth(): string {
    if (!this.invitation.eventDate) return 'MES';
    const [y, m, d] = this.invitation.eventDate.split('-').map(Number);
    return new Intl.DateTimeFormat('es-EC', { timeZone: 'UTC', month: 'short' })
      .format(new Date(Date.UTC(y, m - 1, d, 12)))
      .replace('.', '');
  }

  calDay(): string {
    return this.invitation.eventDate?.split('-')[2] ?? '--';
  }

  confettiCount(): number {
    return Math.max(24, Math.round((this.invitation.theme.particleDensity ?? 70) * 1.1));
  }

  googleCalUrl(): string {
    return buildGoogleCalendarUrl(this.invitation);
  }

  goTo(target: 'OPENING' | 'TRANSITION' | 'POSTER' | 'TICKET' | 'RSVP' | 'CONFIRM'): void {
    this.scene.set(target);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  skipIntro(): void {
    this.goTo('TICKET');
  }

  prevScene(): void {
    const idx = this.currentIndex();
    if (idx > 0) this.goTo(this.sceneOrder[idx - 1].id);
  }

  toggleTear(): void {
    this.ticketTorn.update((v) => !v);
  }

  selectChoice(choice: ResponseChoice): void {
    this.selectedChoice.set(choice);
    this.submitError.set(null);
  }

  onPosterTilt(event: PointerEvent): void {
    if (this.invitation.theme.motionIntensity === 'SUBTLE') return;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const rx = ((event.clientX - rect.left) / rect.width - 0.5) * 8;
    const ry = ((event.clientY - rect.top) / rect.height - 0.5) * -8;
    this.posterTiltX.set(Number(rx.toFixed(2)));
    this.posterTiltY.set(Number(ry.toFixed(2)));
  }

  resetPosterTilt(): void {
    this.posterTiltX.set(0);
    this.posterTiltY.set(0);
  }

  onTicketTilt(event: PointerEvent): void {
    if (this.invitation.theme.motionIntensity === 'SUBTLE') return;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const rx = ((event.clientX - rect.left) / rect.width - 0.5) * 10;
    const ry = ((event.clientY - rect.top) / rect.height - 0.5) * -10;
    this.ticketTiltX.set(Number(rx.toFixed(2)));
    this.ticketTiltY.set(Number(ry.toFixed(2)));
  }

  resetTicketTilt(): void {
    this.ticketTiltX.set(0);
    this.ticketTiltY.set(0);
  }

  async sendResponse(): Promise<void> {
    const choice = this.selectedChoice();
    if (!choice || this.submitting()) return;
    this.submitError.set(null);

    if (choice === 'CHANGE_TIME' && !this.proposedTime) {
      this.submitError.set('Elige una hora propuesta o agrega un comentario.');
      return;
    }
    if (choice === 'CHANGE_DAY' && !this.proposedDate) {
      this.submitError.set('Selecciona una fecha alternativa.');
      return;
    }

    if (this.previewMode) {
      this.lastChoice.set(choice);
      this.goTo('CONFIRM');
      if (choice === 'ACCEPT') this.triggerConfetti();
      return;
    }

    this.submitting.set(true);
    const res = await this.store.submitResponse({
      invitationId: this.invitation.id,
      token: this.invitation.link.token,
      idempotencyKey: this.idempotencyKey,
      choice,
      proposedTime: choice === 'CHANGE_TIME' ? this.proposedTime : undefined,
      proposedDate: choice === 'CHANGE_DAY' ? this.proposedDate : undefined,
      comment: this.comment,
    });
    this.submitting.set(false);

    if (!res.ok) {
      this.submitError.set(res.error ?? 'No se pudo guardar tu respuesta. Intenta de nuevo.');
      return;
    }

    this.lastChoice.set(choice);
    this.goTo('CONFIRM');
    this.responded.emit();
    if (choice === 'ACCEPT') this.triggerConfetti();
  }

  private triggerConfetti(): void {
    this.showConfetti.set(false);
    requestAnimationFrame(() => {
      this.showConfetti.set(true);
      setTimeout(() => this.showConfetti.set(false), 3800);
    });
  }

  downloadIcs(): void {
    downloadIcsFile(this.invitation);
  }

  replay(): void {
    this.idempotencyKey = generateId('idem');
    this.ticketTorn.set(false);
    this.selectedChoice.set(null);
    this.showConfetti.set(false);
    this.goTo('OPENING');
  }
}
