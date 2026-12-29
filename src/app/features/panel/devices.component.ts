import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { api } from '../../core/services/cloud';
import { LumaStoreService } from '../../core/services/luma-store.service';

interface Device {
  id: string;
  device: string;
  last_seen: string;
  current: boolean;
}

@Component({
  selector: 'app-devices',
  imports: [DatePipe],
  template: `
    <h2>Dispositivos autorizados</h2>
    <p class="luma-hint">
      Entran al panel sin contraseña. Un dispositivo pierde la autorización tras 180 días sin usarse.
    </p>
    <ul>
      @for (d of devices(); track d.id) {
        <li>
          <span>
            <strong>{{ d.device }}</strong>
            @if (d.current) { · este dispositivo }
            <small>Último uso: {{ d.last_seen | date: 'dd/MM/yyyy' }}</small>
          </span>
          <button type="button" class="luma-btn luma-btn--ghost luma-btn--sm" [disabled]="busy()" (click)="revoke(d)">
            Revocar
          </button>
        </li>
      }
    </ul>
    @if (link()) {
      <div class="luma-field">
        <label class="luma-label" for="activation">Enlace para el otro dispositivo</label>
        <input #field id="activation" class="luma-input" readonly [value]="link()" (focus)="field.select()" />
        <p class="luma-hint">Sirve una sola vez y vence en {{ minutes() }} minutos. Ábrelo solo en tu dispositivo.</p>
      </div>
      <div class="row">
        <button type="button" class="luma-btn luma-btn--primary luma-btn--sm" (click)="copy()">Copiar enlace</button>
        @if (canShare) {
          <button type="button" class="luma-btn luma-btn--soft luma-btn--sm" (click)="share()">Compartir</button>
        }
      </div>
    }
    <div class="row">
      <button type="button" class="luma-btn luma-btn--soft luma-btn--sm" [disabled]="busy()" (click)="authorize()">
        Autorizar otro dispositivo
      </button>
      @if (devices().length > 1) {
        <button type="button" class="luma-btn luma-btn--danger luma-btn--sm" [disabled]="busy()" (click)="revokeOthers()">
          Revocar los demás
        </button>
      }
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 0.9rem; }
    h2 { font-size: 1.2rem; color: var(--luma-forest); }
    ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.6rem; }
    li { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; }
    small { display: block; color: var(--luma-muted); }
    .row { display: flex; flex-wrap: wrap; gap: 0.55rem; }
  `,
})
export class DevicesComponent {
  readonly store = inject(LumaStoreService);
  readonly devices = signal<Device[]>([]);
  readonly link = signal('');
  readonly minutes = signal(0);
  readonly busy = signal(false);
  readonly canShare = 'share' in navigator;

  constructor() {
    void this.run(() => this.refresh());
  }
  private async refresh(): Promise<void> {
    this.devices.set(await api<Device[]>({ action: 'devices' }));
  }
  private async run(task: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await task();
    } catch (e) {
      this.store.sessionLost(e);
      this.store.showToast((e as Error).message, 'error');
    } finally {
      this.busy.set(false);
    }
  }
  authorize(): Promise<void> {
    return this.run(async () => {
      const { link, minutes } = await api<{ link: string; minutes: number }>({ action: 'link' });
      this.minutes.set(minutes);
      this.link.set(location.origin + '/panel#activar=' + link);
    });
  }
  async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.link());
      this.store.showToast('Enlace copiado.');
    } catch {
      this.store.showToast('Mantén pulsado el enlace para copiarlo.', 'info');
    }
  }
  share(): void {
    navigator.share({ url: this.link() }).catch(() => {});
  }
  revoke(d: Device): Promise<void> {
    return this.run(async () => {
      const saved = !d.current || (await this.store.synced());
      const warning = d.current
        ? (saved ? '' : 'Hay cambios sin guardar. ') +
          '¿Revocar este dispositivo? Para volver a entrar necesitarás un enlace de activación.'
        : `¿Revocar ${d.device}? Dejará de poder abrir el panel.`;
      if (!confirm(warning)) return;
      await api({ action: 'revoke', id: d.id });
      if (d.current) location.replace('/');
      else await this.refresh();
    });
  }
  revokeOthers(): Promise<void> {
    return this.run(async () => {
      if (!confirm('¿Revocar todos los demás dispositivos y los enlaces pendientes?')) return;
      await api({ action: 'revoke' });
      this.link.set('');
      await this.refresh();
    });
  }
}
