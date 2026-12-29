import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LumaStoreService } from '../../core/services/luma-store.service';
import { BUILTIN_THEME_PRESETS } from '../../core/data/seed';

@Component({
  selector: 'app-personalization-page',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="pz-page">
      <header class="pz-head">
        <p class="pz-kicker">Temas reutilizables</p>
        <h1>Personalización</h1>
        <p class="pz-sub">Guarda paletas personalizadas para tus próximas invitaciones. Las invitaciones ya creadas conservan su propio tema.</p>
      </header>

      <div class="preset-grid">
        @for (p of store.themePresets(); track p.id) {
          <article class="luma-surface preset-card">
            <div class="preset-banner" [style.background]="p.theme.backgroundColor">
              <span [style.background]="p.theme.primaryColor"></span>
              <span [style.background]="p.theme.secondaryColor"></span>
              <span [style.background]="p.theme.accentColor"></span>
            </div>
            <h3>{{ p.name }}</h3>
            <p>{{ p.description }}</p>
            <div class="preset-actions">
              <button type="button" class="luma-btn luma-btn--soft luma-btn--sm" (click)="store.duplicateThemePreset(p.id)">
                Duplicar
              </button>
              @if (!p.isBuiltin) {
                <button type="button" class="luma-btn luma-btn--danger luma-btn--sm" (click)="store.deleteThemePreset(p.id)">
                  Eliminar
                </button>
              }
            </div>
          </article>
        }
      </div>

      <section class="luma-surface pz-new">
        <h2>Crear nueva paleta</h2>
        <div class="pz-grid">
          <input class="luma-input" [(ngModel)]="name" placeholder="Nombre del tema" />
          <input class="luma-input" [(ngModel)]="description" placeholder="Descripción breve" />
          <label class="color-mini">Principal <input type="color" [(ngModel)]="primary" /></label>
          <label class="color-mini">Secundario <input type="color" [(ngModel)]="secondary" /></label>
          <label class="color-mini">Fondo <input type="color" [(ngModel)]="bg" /></label>
          <label class="color-mini">Acento <input type="color" [(ngModel)]="accent" /></label>
        </div>
        <button type="button" class="luma-btn luma-btn--primary" (click)="save()">Guardar tema</button>
      </section>
    </div>
  `,
  styles: `
    .pz-page { display: flex; flex-direction: column; gap: 1.3rem; }
    .pz-head h1 { font-size: clamp(1.9rem, 5vw, 2.5rem); color: var(--luma-forest); }
    .pz-kicker { font-size: 0.75rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.14em; color: var(--luma-leaf); }
    .pz-sub { color: var(--luma-muted); max-width: 560px; margin-top: 0.2rem; }
    .preset-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 0.9rem; }
    .preset-card {
      padding: 1rem; display: flex; flex-direction: column; gap: 0.55rem;
      h3 { font-size: 1.15rem; color: var(--luma-forest); }
      p { font-size: 0.82rem; color: var(--luma-muted); flex: 1; }
    }
    .preset-banner {
      height: 76px; border-radius: 16px; display: flex; align-items: center; justify-content: center; gap: 0.55rem;
      span { width: 32px; height: 32px; border-radius: 50%; border: 2px solid rgba(255,255,255,0.45); }
    }
    .preset-actions { display: flex; gap: 0.45rem; margin-top: 0.2rem; }
    .pz-new { padding: 1.3rem; display: flex; flex-direction: column; gap: 1rem; h2 { font-size: 1.25rem; color: var(--luma-forest); } }
    .pz-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 0.75rem; align-items: center; }
    .color-mini {
      display: flex; align-items: center; justify-content: space-between; padding: 0.5rem 0.75rem;
      border-radius: 12px; border: 1.5px solid var(--luma-line); font-size: 0.82rem; font-weight: 700;
      input { width: 36px; height: 32px; border: none; background: none; cursor: pointer; }
    }
  `,
})
export class PersonalizationPageComponent {
  readonly store = inject(LumaStoreService);
  name = '';
  description = '';
  primary = '#FFD43B';
  secondary = '#25D5C4';
  bg = '#0E1F1A';
  accent = '#FFB800';

  save(): void {
    this.store.saveThemePreset(this.name || 'Tema personalizado', this.description || 'Paleta propia', {
      ...BUILTIN_THEME_PRESETS[0].theme,
      primaryColor: this.primary,
      secondaryColor: this.secondary,
      backgroundColor: this.bg,
      accentColor: this.accent,
      buttonColor: this.primary,
    });
    this.name = '';
    this.description = '';
  }
}
