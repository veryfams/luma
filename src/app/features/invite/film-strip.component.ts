import { Component, input, output } from '@angular/core';
import { InvitationMedia } from '../../core/models/luma.models';
@Component({
  selector: 'app-film-strip',
  template: ` <div class="frames" aria-label="Galería">
    @for (m of media(); track m.id) {
      @if (!failed().includes(m.id)) {
        <button
          type="button"
          (click)="selectPhoto.emit(m.id)"
          [attr.aria-pressed]="active() === m.id"
        >
          <img [src]="m.dataUrl" [alt]="m.alt" (error)="missing.emit(m.id)" loading="lazy" />
        </button>
      }
    }
  </div>`,
  styles: `
    :host {
      max-width: 100%;
    }
    .frames {
      display: flex;
      gap: 8px;
      overflow: auto;
      max-width: 100%;
    }
    .frames button {
      flex: none;
      border: 2px solid transparent;
      border-radius: 10px;
      padding: 2px;
    }
    .frames button[aria-pressed='true'] {
      border-color: var(--inv-primary);
    }
    .frames img {
      width: 58px;
      height: 52px;
      object-fit: cover;
      border-radius: 6px;
    }
  `,
})
export class FilmStrip {
  media = input.required<InvitationMedia[]>();
  active = input<string>();
  failed = input.required<string[]>();
  selectPhoto = output<string>();
  missing = output<string>();
}
@Component({
  selector: 'app-light-field',
  template: ` <div
      class="shaft"
      [class.space]="profile() === 'Ciencia ficción'"
      aria-hidden="true"
    ></div>
    <div class="dust" aria-hidden="true">
      @for (n of points; track $index) {
        <i [style.left.%]="($index * 37) % 100" [style.animation-delay.s]="-$index * 0.8"></i>
      }
    </div>`,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
    }
    .shaft,
    .dust {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      object-fit: cover;
      opacity: 0.19;
    }
    .shaft {
      opacity: 0.32;
      background: conic-gradient(
        from 125deg at 80% -20%,
        transparent 12deg,
        var(--beam) 23deg,
        transparent 31deg,
        var(--beam) 43deg,
        transparent 51deg
      );
      filter: blur(24px);
    }
    .dust {
      opacity: 0.75;
      overflow: hidden;
    }
    .dust i {
      position: absolute;
      bottom: -5px;
      width: 3px;
      height: 3px;
      background: var(--inv-accent);
      border-radius: 50%;
      box-shadow: 0 0 12px var(--beam);
      animation: drift 10s linear infinite;
    }
    @keyframes drift {
      to {
        transform: translate(30px, -105vh);
      }
    }
    .shaft.space {
      background: repeating-radial-gradient(
        circle at 20% 50%,
        transparent 0 60px,
        var(--beam) 61px,
        transparent 62px
      );
      filter: none;
    }
    @media (prefers-reduced-motion: reduce) {
      .dust i {
        animation: none;
      }
    }
    :host-context(.motion-subtle) .dust i {
      animation: none;
    }
  `,
})
export class LightField {
  profile = input<string>();
  points = Array(24);
}
