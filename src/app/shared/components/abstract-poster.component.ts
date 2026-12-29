import { Component, Input } from '@angular/core';

/**
 * Composiciones abstractas originales (SVG + CSS) usadas cuando todavía
 * no se han subido fotografías reales en referencias/ o el editor.
 * Preserva las proporciones sin deformar ni inventar material protegido.
 */
@Component({
  selector: 'app-abstract-poster',
  standalone: true,
  template: `
    @if (variant === 'CINEMA') {
      <div class="poster poster--cinema" [style.--p1]="primaryColor" [style.--p2]="secondaryColor" [style.--pbg]="bgColor">
        <svg viewBox="0 0 360 500" class="poster-svg" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <radialGradient id="cp-beam" cx="50%" cy="22%" r="78%">
              <stop offset="0%" [attr.stop-color]="primaryColor" stop-opacity="0.48" />
              <stop offset="48%" [attr.stop-color]="secondaryColor" stop-opacity="0.14" />
              <stop offset="100%" [attr.stop-color]="bgColor" stop-opacity="0.98" />
            </radialGradient>
            <radialGradient id="cp-eclipse" cx="50%" cy="46%" r="36%">
              <stop offset="0%" stop-color="#07120F" />
              <stop offset="76%" stop-color="#0D261F" />
              <stop offset="100%" [attr.stop-color]="primaryColor" />
            </radialGradient>
            <linearGradient id="cp-cone" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" [attr.stop-color]="primaryColor" stop-opacity="0.32" />
              <stop offset="100%" [attr.stop-color]="primaryColor" stop-opacity="0" />
            </linearGradient>
          </defs>

          <rect width="360" height="500" [attr.fill]="bgColor" />
          <rect width="360" height="500" fill="url(#cp-beam)" />

          <!-- Haces de proyector -->
          <polygon points="180,0 18,500 342,500" fill="url(#cp-cone)" />
          <line x1="180" y1="0" x2="52" y2="500" [attr.stroke]="primaryColor" stroke-opacity="0.18" stroke-width="1" />
          <line x1="180" y1="0" x2="308" y2="500" [attr.stroke]="secondaryColor" stroke-opacity="0.22" stroke-width="1" />

          <!-- Órbitas geométricas -->
          <circle cx="180" cy="212" r="134" fill="none" [attr.stroke]="secondaryColor" stroke-opacity="0.22" stroke-width="1.2" stroke-dasharray="6 8" />
          <circle cx="180" cy="212" r="108" fill="none" [attr.stroke]="primaryColor" stroke-opacity="0.38" stroke-width="1.5" />

          <!-- Eclipse principal -->
          <circle cx="180" cy="212" r="84" [attr.fill]="primaryColor" opacity="0.25" class="cp-halo" />
          <circle cx="180" cy="212" r="76" fill="url(#cp-eclipse)" />
          <circle cx="180" cy="212" r="76" fill="none" [attr.stroke]="primaryColor" stroke-width="2.5" stroke-opacity="0.88" />
          <circle cx="180" cy="212" r="24" fill="none" [attr.stroke]="secondaryColor" stroke-width="2" />
          <circle cx="180" cy="212" r="7" [attr.fill]="primaryColor" />

          <!-- Perforaciones laterales sutiles de película -->
          @for (y of perfY; track y) {
            <rect x="14" [attr.y]="y" width="10" height="16" rx="2.5" fill="#FFFDF3" opacity="0.13" />
            <rect x="336" [attr.y]="y" width="10" height="16" rx="2.5" fill="#FFFDF3" opacity="0.13" />
          }

          <!-- Marco inferior editorial -->
          <line x1="42" y1="402" x2="318" y2="402" stroke="#FFFDF3" stroke-opacity="0.22" stroke-width="1" />
          <text x="180" y="428" text-anchor="middle" fill="#FFFDF3" fill-opacity="0.72" font-size="11" font-weight="700" letter-spacing="4">
            FUNCIÓN ESPECIAL · ARTE TEMPORAL
          </text>
          <text x="180" y="452" text-anchor="middle" [attr.fill]="secondaryColor" font-size="10" font-weight="600" letter-spacing="2">
            REEMPLAZABLE CON PÓSTER REAL
          </text>
        </svg>
        <div class="poster-caption">
          <span class="poster-tag">Composición original</span>
          <strong>{{ title }}</strong>
        </div>
      </div>
    } @else {
      <div class="poster poster--park" [style.--p1]="primaryColor" [style.--p2]="secondaryColor">
        <svg viewBox="0 0 360 440" class="poster-svg" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="pk-sky" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#FFF5C4" />
              <stop offset="55%" stop-color="#FFFDF3" />
              <stop offset="100%" stop-color="#DDF6EF" />
            </linearGradient>
          </defs>
          <rect width="360" height="440" fill="url(#pk-sky)" />
          <circle cx="255" cy="112" r="56" [attr.fill]="primaryColor" opacity="0.88" />
          <circle cx="255" cy="112" r="82" [attr.fill]="primaryColor" opacity="0.18" />

          <!-- Colinas orgánicas -->
          <path d="M0 290 Q90 232 195 278 T360 250 L360 440 L0 440 Z" fill="#75B84B" opacity="0.34" />
          <path d="M0 326 Q115 270 235 316 T360 292 L360 440 L0 440 Z" fill="#75B84B" opacity="0.62" />
          <path d="M0 368 Q130 330 255 362 T360 342 L360 440 L0 440 Z" fill="#133D32" />

          <!-- Tallos y girasoles abstractos desplazados abajo-derecha para no tocar el titular -->
          <g stroke="#133D32" stroke-width="5" stroke-linecap="round">
            <line x1="210" y1="400" x2="210" y2="270" />
            <line x1="262" y1="406" x2="256" y2="296" />
            <line x1="312" y1="395" x2="306" y2="262" />
          </g>
          <g [attr.fill]="primaryColor">
            <circle cx="210" cy="262" r="21" />
            <circle cx="256" cy="288" r="16" />
            <circle cx="306" cy="254" r="19" />
          </g>
          <g fill="#133D32">
            <circle cx="210" cy="262" r="8.5" />
            <circle cx="256" cy="288" r="6.5" />
            <circle cx="306" cy="254" r="8" />
          </g>
          <g fill="#25D5C4">
            <circle cx="210" cy="262" r="3" />
            <circle cx="256" cy="288" r="2.4" />
            <circle cx="306" cy="254" r="2.8" />
          </g>

          <!-- Hojas suaves -->
          <ellipse cx="192" cy="332" rx="20" ry="8" transform="rotate(-24 192 332)" fill="#133D32" opacity="0.82" />
          <ellipse cx="232" cy="346" rx="16" ry="7" transform="rotate(20 232 346)" fill="#25D5C4" opacity="0.55" />
        </svg>
        <div class="poster-caption poster-caption--dark">
          <span class="poster-tag poster-tag--dark">Escena temporal</span>
          <strong>{{ title }}</strong>
        </div>
      </div>
    }
  `,
  styles: `
    .poster {
      position: relative;
      width: 100%;
      height: 100%;
      overflow: hidden;
      border-radius: inherit;
    }

    .poster-svg {
      width: 100%;
      height: 100%;
      display: block;
    }

    .cp-halo {
      transform-origin: 180px 212px;
      animation: lumaPulseGlow 5s ease-in-out infinite;
    }

    .poster-caption {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 1.5rem;
      text-align: center;
      pointer-events: none;
      color: #FFFDF3;

      strong {
        font-family: var(--font-display);
        font-size: clamp(2.1rem, 8vw, 3.2rem);
        font-weight: 800;
        letter-spacing: -0.03em;
        line-height: 0.96;
        text-shadow: 0 12px 34px rgba(0, 0, 0, 0.55);
      }
    }

    .poster-caption--dark {
      align-items: flex-start;
      justify-content: flex-start;
      text-align: left;
      padding: 1.2rem 1.35rem;
      color: #133D32;

      strong {
        font-size: clamp(1.35rem, 4.8vw, 2rem);
        text-shadow: none;
        max-width: 72%;
      }
    }

    .poster-tag {
      margin-bottom: 0.55rem;
      padding: 0.28rem 0.78rem;
      border-radius: 999px;
      font-size: 0.65rem;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      background: rgba(7, 18, 15, 0.88);
      border: 1px solid rgba(255, 212, 59, 0.45);
      color: #FFD43B;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
    }

    .poster-tag--dark {
      background: rgba(255, 253, 243, 0.9);
      border-color: rgba(19, 61, 50, 0.16);
      color: #133D32;
      box-shadow: none;
    }
  `,
})
export class AbstractPosterComponent {
  @Input() variant: 'CINEMA' | 'PARK' = 'CINEMA';
  @Input() title = 'DOOM';
  @Input() primaryColor = '#FFD43B';
  @Input() secondaryColor = '#25D5C4';
  @Input() bgColor = '#0E1F1A';

  readonly perfY = Array.from({ length: 14 }, (_, i) => 16 + i * 34);
}
