import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LumaStoreService } from '../../core/services/luma-store.service';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="set-page">
      <header>
        <p class="set-kicker">Preferencias</p>
        <h1>Configuración</h1>
      </header>

      <section class="luma-surface set-card">
        <h2>Identidad de la aplicación</h2>
        <div class="set-grid">
          <div class="luma-field">
            <label class="luma-label">Nombre</label>
            <input class="luma-input" [(ngModel)]="appName" />
          </div>
          <div class="luma-field">
            <label class="luma-label">Organizador por defecto</label>
            <input class="luma-input" [(ngModel)]="defaultOrganizer" />
          </div>
          <div class="luma-field">
            <label class="luma-label">Zona horaria</label>
            <input class="luma-input" [(ngModel)]="defaultTimezone" />
          </div>
        </div>
      </section>

      <section class="luma-surface set-card">
        <h2>Sección “Sobre Luma”</h2>
        <div class="luma-field">
          <label class="luma-label">Titular</label>
          <input class="luma-input" [(ngModel)]="aboutHeadline" />
        </div>
        <div class="luma-field">
          <label class="luma-label">Texto</label>
          <textarea class="luma-textarea" rows="5" [(ngModel)]="aboutBody"></textarea>
        </div>
      </section>

      <section class="luma-surface set-card">
        <h2>Persistencia remota (Supabase)</h2>
        <p class="luma-hint">
          {{store.persistenceBanner()}} Las claves se configuran únicamente en las funciones del servidor. Consulta DEPLOYMENT-NETLIFY.md.
        </p>
        @if (store.embeddedPhotos(); as n) {
          <p class="luma-hint">
            {{ n }} fotografía(s) siguen dentro del documento. Se descargará un respaldo y pasarán al almacenamiento privado.
          </p>
          <button type="button" class="luma-btn luma-btn--soft luma-btn--sm" (click)="movePhotos()">Mover fotografías</button>
        }
      </section>

      @if (store.cloud) {
        <section class="luma-surface set-card">
          <h2>Acceso</h2>
          <p class="luma-hint">
            La sesión dura 30 días en cada dispositivo. Para cambiar la contraseña ejecuta npm run password en tu computadora. Al cambiarla se cierran todas las sesiones.
          </p>
          <div class="set-btns">
            <button type="button" class="luma-btn luma-btn--soft luma-btn--sm" (click)="store.logout()">Cerrar sesión aquí</button>
            <button type="button" class="luma-btn luma-btn--danger luma-btn--sm" (click)="store.logout(true)">Cerrar en todos los dispositivos</button>
          </div>
        </section>
      }

      <div class="set-save-row">
        <button type="button" class="luma-btn luma-btn--primary" (click)="save()">Guardar configuración</button>
      </div>

      <section class="luma-surface set-card">
        <h2>Respaldo local (JSON)</h2>
        <div class="set-btns">
          <button type="button" class="luma-btn luma-btn--soft luma-btn--sm" (click)="exportJson()">Exportar respaldo</button>
          <label class="luma-btn luma-btn--ghost luma-btn--sm" style="cursor:pointer">
            Importar respaldo
            <input type="file" accept="application/json" (change)="importJson($event)" hidden />
          </label>
          <button type="button" class="luma-btn luma-btn--danger luma-btn--sm" [hidden]="store.cloud" (click)="store.resetDemoData()">
            Restaurar datos demo
          </button>
        </div>
      </section>
    </div>
  `,
  styles: `
    .set-page { display: flex; flex-direction: column; gap: 1.15rem; h1 { font-size: clamp(1.9rem, 5vw, 2.5rem); color: var(--luma-forest); } }
    .set-kicker { font-size: 0.75rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.14em; color: var(--luma-leaf); }
    .set-card { padding: 1.3rem; display: flex; flex-direction: column; gap: 0.9rem; h2 { font-size: 1.2rem; color: var(--luma-forest); } }
    .set-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 0.85rem; }
    .set-btns { display: flex; flex-wrap: wrap; gap: 0.55rem; }
  `,
})
export class SettingsPageComponent implements OnInit {
  readonly store = inject(LumaStoreService);

  appName = '';
  defaultOrganizer = '';
  defaultTimezone = '';
  aboutHeadline = '';
  aboutBody = '';

  ngOnInit(): void {
    const s = this.store.settings();
    this.appName = s.appName;
    this.defaultOrganizer = s.defaultOrganizer;
    this.defaultTimezone = s.defaultTimezone;
    this.aboutHeadline = s.aboutHeadline;
    this.aboutBody = s.aboutBody;
  }

  save(): void {
    this.store.updateSettings({
      appName: this.appName.trim() || 'LUMA',
      defaultOrganizer: this.defaultOrganizer.trim(),
      defaultTimezone: this.defaultTimezone.trim() || 'America/Guayaquil',
      aboutHeadline: this.aboutHeadline.trim(),
      aboutBody: this.aboutBody.trim(),
    });
  }

  async movePhotos(): Promise<void> {
    if (!(await this.exportJson())) return;
    await this.store.movePhotos();
  }

  async exportJson(): Promise<boolean> {
    const { json, missing } = await this.store.exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'luma-respaldo.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (missing) this.store.showToast(`Respaldo sin ${missing} foto(s). Recarga y vuelve a exportar.`, 'error');
    else this.store.showToast('Respaldo descargado.');
    return !missing;
  }

  async importJson(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = this.store.importBackupJson(text);
    if (!res.ok) this.store.showToast(res.error ?? 'Error al importar.', 'error');
    input.value = '';
  }
}