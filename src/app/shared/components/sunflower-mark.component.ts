import { Component, Input, signal } from '@angular/core';

/**
 * Emblema contemporáneo de girasol geométrico de LUMA.
 * Soporta pétalos animados independientes, apertura progresiva (bloom),
 * reacción sutil al toque y paleta personalizable.
 */
@Component({
  selector: 'app-sunflower-mark',
  standalone: true,
  template: `
    <div
      class="sf-wrap"
      [class.sf-wrap--interactive]="interactive"
      [class.sf-wrap--bloom]="bloom"
      [class.sf-wrap--spinning]="spin"
      [class.sf-wrap--pulse]="pulsed()"
      [style.width.px]="size"
      [style.height.px]="size"
      (click)="onTap()"
      [attr.role]="interactive ? 'button' : null"
      [attr.tabindex]="interactive ? 0 : null"
      [attr.aria-label]="interactive ? 'Girasol interactivo de LUMA' : null"
      (keydown.enter)="onTap()"
      (keydown.space)="onTap($event)"
    >
      <svg viewBox="0 0 220 220" class="sf-svg" aria-hidden="true">
        <defs>
          <radialGradient id="sf-petal-grad" cx="50%" cy="15%" r="85%">
            <stop offset="0%" [attr.stop-color]="outerColor" />
            <stop offset="68%" [attr.stop-color]="innerColor" />
            <stop offset="100%" stop-color="#E69A00" />
          </radialGradient>
          <radialGradient id="sf-core-grad" cx="42%" cy="38%" r="65%">
            <stop offset="0%" stop-color="#28584A" />
            <stop offset="65%" [attr.stop-color]="centerColor" />
            <stop offset="100%" stop-color="#0B211B" />
          </radialGradient>
        </defs>

        <!-- Halo geométrico sutil -->
        <circle cx="110" cy="110" r="98" [attr.fill]="accentColor" fill-opacity="0.09" class="sf-halo" />

        <!-- Capa trasera de pétalos (rotada 15 deg) -->
        <g class="sf-layer sf-layer--back">
          @for (angle of backAngles; track angle; let i = $index) {
            <g [attr.transform]="'rotate(' + angle + ' 110 110)'">
              <path
                class="sf-petal sf-petal--back"
                [style.--petal-delay]="(i * 42) + 'ms'"
                d="M110 14 C122 38, 126 62, 110 88 C94 62, 98 38, 110 14 Z"
                [attr.fill]="innerColor"
                opacity="0.82"
              />
            </g>
          }
        </g>

        <!-- Capa principal de 12 pétalos esculpidos -->
        <g class="sf-layer sf-layer--front">
          @for (angle of frontAngles; track angle; let i = $index) {
            <g [attr.transform]="'rotate(' + angle + ' 110 110)'">
              <path
                class="sf-petal sf-petal--front"
                [style.--petal-delay]="(i * 52) + 'ms'"
                d="M110 10 C125 38, 129 66, 110 92 C91 66, 95 38, 110 10 Z"
                fill="url(#sf-petal-grad)"
              />
              <line
                x1="110"
                y1="26"
                x2="110"
                y2="76"
                stroke="#FFFDF3"
                stroke-opacity="0.45"
                stroke-width="1.6"
                stroke-linecap="round"
              />
            </g>
          }
        </g>

        <!-- Centro orgánico tipo bosque con semillas Fibonacci -->
        <circle cx="110" cy="110" r="36" fill="url(#sf-core-grad)" class="sf-core" />
        <circle cx="110" cy="110" r="31" fill="none" [attr.stroke]="accentColor" stroke-opacity="0.38" stroke-width="1.5" stroke-dasharray="3 4" />

        @for (dot of seedDots; track $index) {
          <circle
            [attr.cx]="dot.x"
            [attr.cy]="dot.y"
            [attr.r]="dot.r"
            [attr.fill]="dot.c"
            [attr.opacity]="dot.o"
          />
        }

        <circle cx="110" cy="110" r="7" [attr.fill]="accentColor" />
      </svg>
    </div>
  `,
  styles: `
    .sf-wrap {
      display: inline-grid;
      place-items: center;
      user-select: none;
      transition: transform 0.35s var(--ease-spring);
      transform-origin: center;
    }

    .sf-wrap--interactive {
      cursor: pointer;

      &:hover {
        transform: scale(1.06) rotate(4deg);
      }

      &:active {
        transform: scale(0.94) rotate(-4deg);
      }
    }

    .sf-wrap--pulse {
      animation: sfTapBounce 0.6s var(--ease-spring);
    }

    .sf-svg {
      width: 100%;
      height: 100%;
      overflow: visible;
      filter: drop-shadow(0 18px 34px rgba(11, 33, 27, 0.2));
    }

    .sf-layer {
      transform-origin: 110px 110px;
    }

    .sf-wrap--spinning .sf-layer--front {
      animation: lumaSlowSpin 28s linear infinite;
    }
    .sf-wrap--spinning .sf-layer--back {
      animation: lumaSlowSpin 40s linear infinite reverse;
    }

    .sf-halo {
      transform-origin: 110px 110px;
      animation: lumaPulseGlow 4.5s ease-in-out infinite;
    }

    .sf-petal {
      transform-origin: 110px 110px;
    }

    .sf-wrap--bloom .sf-petal--front {
      animation: sfPetalUnfold 0.9s var(--ease-spring) backwards;
      animation-delay: var(--petal-delay, 0ms);
    }

    .sf-wrap--bloom .sf-petal--back {
      animation: sfPetalUnfoldBack 1s var(--ease-spring) backwards;
      animation-delay: calc(var(--petal-delay, 0ms) + 80ms);
    }

    .sf-wrap--bloom .sf-core {
      transform-origin: 110px 110px;
      animation: sfCorePop 0.65s var(--ease-spring) backwards;
    }

    @keyframes sfPetalUnfold {
      from {
        opacity: 0;
        transform: scale(0.18) rotate(-22deg);
      }
      to {
        opacity: 1;
        transform: scale(1) rotate(0deg);
      }
    }

    @keyframes sfPetalUnfoldBack {
      from {
        opacity: 0;
        transform: scale(0.15) rotate(18deg);
      }
      to {
        opacity: 0.82;
        transform: scale(1) rotate(0deg);
      }
    }

    @keyframes sfCorePop {
      from {
        transform: scale(0.3);
        opacity: 0;
      }
      to {
        transform: scale(1);
        opacity: 1;
      }
    }

    @keyframes sfTapBounce {
      0% { transform: scale(1) rotate(0deg); }
      35% { transform: scale(1.16) rotate(14deg); }
      70% { transform: scale(0.96) rotate(-5deg); }
      100% { transform: scale(1) rotate(0deg); }
    }
  `,
})
export class SunflowerMarkComponent {
  @Input() size = 180;
  @Input() outerColor = '#FFD43B';
  @Input() innerColor = '#FFB800';
  @Input() centerColor = '#133D32';
  @Input() accentColor = '#25D5C4';
  @Input() bloom = true;
  @Input() spin = true;
  @Input() interactive = false;

  readonly pulsed = signal(false);
  readonly frontAngles = Array.from({ length: 12 }, (_, i) => i * 30);
  readonly backAngles = Array.from({ length: 12 }, (_, i) => i * 30 + 15);
  readonly seedDots = Array.from({ length: 24 }, (_, i) => {
    const golden = 2.399963229728653;
    const r = 10 + Math.sqrt(i) * 4.1;
    const a = i * golden;
    return {
      x: (110 + Math.cos(a) * r).toFixed(1),
      y: (110 + Math.sin(a) * r).toFixed(1),
      r: i % 3 === 0 ? 2.4 : 1.7,
      c: i % 4 === 0 ? '#FFD43B' : i % 5 === 0 ? '#25D5C4' : '#FFFDF3',
      o: i % 4 === 0 ? '0.9' : '0.45',
    };
  });

  onTap(event?: Event): void {
    if (!this.interactive) return;
    if (event) event.preventDefault();
    this.pulsed.set(false);
    requestAnimationFrame(() => {
      this.pulsed.set(true);
      setTimeout(() => this.pulsed.set(false), 620);
    });
  }
}
