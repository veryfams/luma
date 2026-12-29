import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LumaStoreService } from '../../core/services/luma-store.service';
import { Invitation } from '../../core/models/luma.models';
import {
  buildGoogleCalendarUrl,
  downloadIcsFile,
  formatSpanishDate,
  formatSpanishShortDate,
  formatTimeDisplay,
  getTodayIsoInZone,
} from '../../core/utils/date-tz';
import { RESPONSE_LABELS, STATUS_META } from '../../core/utils/status-meta';

interface CalendarDay {
  iso: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  events: Invitation[];
}

@Component({
  selector: 'app-calendar-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="cal-page">
      <header class="cal-head">
        <div>
          <p class="cal-kicker">Agenda visual</p>
          <h1>Calendario</h1>
        </div>
        <div class="view-switch" role="tablist" aria-label="Vista del calendario">
          <button type="button" [class.is-active]="view() === 'MONTH'" (click)="view.set('MONTH')">Mes</button>
          <button type="button" [class.is-active]="view() === 'AGENDA'" (click)="view.set('AGENDA')">Agenda</button>
          <button type="button" [class.is-active]="view() === 'HISTORY'" (click)="view.set('HISTORY')">Historial</button>
        </div>
      </header>

      @if (view() === 'MONTH') {
        <section class="luma-surface cal-board">
          <div class="cal-nav">
            <button type="button" class="luma-btn luma-btn--ghost luma-btn--sm" (click)="shiftMonth(-1)">←</button>
            <h2>{{ monthTitle() }}</h2>
            <button type="button" class="luma-btn luma-btn--ghost luma-btn--sm" (click)="shiftMonth(1)">→</button>
          </div>

          <div class="cal-weekdays">
            @for (wd of weekdays; track wd) { <span>{{ wd }}</span> }
          </div>

          <div class="cal-grid">
            @for (cell of monthCells(); track cell.iso) {
              <button
                type="button"
                class="cal-cell"
                [class.is-out]="!cell.inMonth"
                [class.is-today]="cell.isToday"
                [class.has-events]="cell.events.length > 0"
                (click)="onDayClick(cell)"
              >
                <span class="cal-num">{{ cell.day }}</span>
                <div class="cal-events">
                  @for (ev of cell.events; track ev.id) {
                    <span class="cal-ev-pill" [style.background]="ev.theme.primaryColor">
                      {{ ev.title }}
                    </span>
                  }
                </div>
              </button>
            }
          </div>
        </section>
      } @else {
        <section class="agenda-list">
          @for (inv of filteredList(); track inv.id) {
            <button type="button" class="luma-surface agenda-item" (click)="selected.set(inv)">
              <div class="agenda-date" [style.background]="inv.theme.primaryColor">
                <strong>{{ inv.eventDate.slice(8, 10) }}</strong>
                <span>{{ shortMonth(inv.eventDate) }}</span>
              </div>
              <div class="agenda-body">
                <h3>{{ inv.title }}</h3>
                <p>{{ timeLabel(inv.startTime) }} · {{ inv.venueName || 'Lugar por definir' }} · {{ inv.templateId }}</p>
              </div>
              <span class="luma-chip" [class]="statusChip(inv.status)">{{ statusLabel(inv.status) }}</span>
            </button>
          } @empty {
            <div class="luma-surface empty-cal">No hay planes en esta vista todavía.</div>
          }
        </section>
      }

      <!-- Detalle / Reprogramación rápida -->
      @if (selected(); as sel) {
        <div class="drawer-backdrop" (click)="selected.set(null)">
          <aside class="drawer" (click)="$event.stopPropagation()" aria-label="Detalle del evento">
            <div class="drawer-head">
              <div>
                <span class="luma-chip" [class]="statusChip(sel.status)">{{ statusLabel(sel.status) }}</span>
                <h2>{{ sel.title }}</h2>
              </div>
              <button type="button" class="luma-btn luma-btn--ghost luma-btn--sm" (click)="selected.set(null)">✕</button>
            </div>

            <p class="drawer-meta">
              {{ fullDate(sel.eventDate) }} · {{ timeLabel(sel.startTime) }}<br />
              {{ sel.venueName || 'Lugar por definir' }}
            </p>

            <div class="drawer-reschedule">
              <h3>Reprogramación rápida</h3>
              <div class="res-row">
                <input type="date" class="luma-input" [(ngModel)]="resDate" />
                <input type="time" class="luma-input" [(ngModel)]="resTime" />
              </div>
              <button type="button" class="luma-btn luma-btn--soft luma-btn--sm" (click)="applyReschedule(sel)">
                Guardar nueva fecha
              </button>
            </div>

            @if (sel.responses.length > 0) {
              <div class="drawer-resps">
                <h3>Respuestas</h3>
                @for (r of sel.responses; track r.id) {
                  <p>
                    <strong>{{ responseLabel(r.choice) }}</strong>
                    @if (r.proposedTime) { · {{ timeLabel(r.proposedTime) }} }
                    @if (r.proposedDate) { · {{ shortDate(r.proposedDate) }} }
                    @if (r.comment) { — “{{ r.comment }}” }
                  </p>
                }
              </div>
            }

            <div class="drawer-actions">
              <a [routerLink]="['/i', sel.link.token]" class="luma-btn luma-btn--sun luma-btn--sm">Abrir invitación ↗</a>
              <a [routerLink]="['/panel/editar', sel.id]" class="luma-btn luma-btn--primary luma-btn--sm">Editar</a>
              <button type="button" class="luma-btn luma-btn--ghost luma-btn--sm" (click)="downloadIcs(sel)">Descargar .ics</button>
              <a [href]="googleUrl(sel)" target="_blank" rel="noopener noreferrer" class="luma-btn luma-btn--ghost luma-btn--sm">Google Cal ↗</a>
              <button type="button" class="luma-btn luma-btn--soft luma-btn--sm" (click)="markCompleted(sel)">Marcar completado</button>
              <button type="button" class="luma-btn luma-btn--danger luma-btn--sm" (click)="cancelEvent(sel)">Cancelar</button>
            </div>
          </aside>
        </div>
      }
    </div>
  `,
  styles: `
    .cal-page { display: flex; flex-direction: column; gap: 1.2rem; }
    .cal-head {
      display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 0.8rem;
      h1 { font-size: clamp(1.9rem, 5vw, 2.5rem); color: var(--luma-forest); }
    }
    .cal-kicker { font-size: 0.75rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.14em; color: var(--luma-leaf); }

    .view-switch {
      display: inline-flex; padding: 0.25rem; border-radius: 999px; background: var(--luma-ivory-warm); border: 1px solid var(--luma-line);
      button {
        padding: 0.42rem 0.9rem; border-radius: 999px; font-size: 0.82rem; font-weight: 700; color: var(--luma-muted);
        &.is-active { background: var(--luma-forest); color: var(--luma-ivory); }
      }
    }

    .cal-board { padding: 1.1rem; }
    .cal-nav {
      display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem;
      h2 { font-size: 1.25rem; color: var(--luma-forest); }
    }

    .cal-weekdays {
      display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); text-align: center;
      font-size: 0.72rem; font-weight: 800; text-transform: uppercase; color: var(--luma-muted); margin-bottom: 0.4rem;
    }

    .cal-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 0.28rem; }

    .cal-cell {
      min-width: 0; overflow: hidden;
      min-height: 68px; padding: 0.3rem; border-radius: 12px; border: 1px solid var(--luma-line);
      background: #fff; display: flex; flex-direction: column; align-items: flex-start; gap: 0.2rem; text-align: left;
      &.is-out { opacity: 0.38; }
      &.is-today { border-color: var(--luma-turquoise); box-shadow: inset 0 0 0 1px var(--luma-turquoise); }
      &.has-events { background: #FFFDF0; }
    }

    .cal-num { font-size: 0.75rem; font-weight: 800; color: var(--luma-forest); }
    .cal-events { width: 100%; min-width: 0; display: flex; flex-direction: column; gap: 0.18rem; overflow: hidden; }
    .cal-ev-pill {
      display: block; width: 100%; max-width: 100%; min-width: 0; padding: 0.12rem 0.28rem; border-radius: 6px;
      font-size: 0.62rem; font-weight: 800; color: #0B211B;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }

    .agenda-list { display: flex; flex-direction: column; gap: 0.7rem; }
    .agenda-item {
      width: 100%; padding: 0.9rem; display: flex; align-items: center; gap: 0.9rem; text-align: left;
    }
    .agenda-date {
      width: 56px; height: 56px; border-radius: 16px; flex-shrink: 0; color: #0B211B;
      display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1;
      strong { font-family: var(--font-display); font-size: 1.4rem; }
      span { font-size: 0.68rem; font-weight: 800; text-transform: uppercase; }
    }
    .agenda-body {
      flex: 1; min-width: 0;
      h3 { font-size: 1.1rem; color: var(--luma-forest); }
      p { font-size: 0.82rem; color: var(--luma-muted); }
    }
    .empty-cal { padding: 1.6rem; text-align: center; color: var(--luma-muted); }

    .drawer-backdrop {
      position: fixed; inset: 0; z-index: 50; background: rgba(11, 33, 27, 0.42);
      display: flex; justify-content: flex-end; backdrop-filter: blur(4px);
    }
    .drawer {
      width: min(440px, 100%); height: 100%; background: var(--luma-ivory);
      padding: 1.5rem 1.3rem calc(var(--safe-bottom) + 1.5rem); overflow-y: auto;
      display: flex; flex-direction: column; gap: 1.1rem;
    }
    .drawer-head {
      display: flex; justify-content: space-between; align-items: flex-start; gap: 0.7rem;
      h2 { font-size: 1.7rem; color: var(--luma-forest); margin-top: 0.3rem; }
    }
    .drawer-meta { color: var(--luma-muted); font-size: 0.92rem; }
    .drawer-reschedule, .drawer-resps {
      padding: 1rem; border-radius: 18px; background: #fff; border: 1px solid var(--luma-line);
      display: flex; flex-direction: column; gap: 0.65rem;
      h3 { font-size: 0.98rem; color: var(--luma-forest); }
      p { font-size: 0.85rem; }
    }
    .res-row { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; }
    .drawer-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
  `,
})
export class CalendarPageComponent {
  readonly store = inject(LumaStoreService);
  readonly view = signal<'MONTH' | 'AGENDA' | 'HISTORY'>('MONTH');
  readonly cursor = signal(new Date(2026, 11, 1));
  readonly selected = signal<Invitation | null>(null);
  resDate = '';
  resTime = '';

  readonly weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

  readonly monthTitle = computed(() => {
    const raw = new Intl.DateTimeFormat('es-EC', { month: 'long', year: 'numeric' }).format(this.cursor());
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  });

  readonly monthCells = computed<CalendarDay[]>(() => {
    const c = this.cursor();
    const year = c.getFullYear();
    const month = c.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7;
    const startDate = new Date(year, month, 1 - startOffset);
    const today = getTodayIsoInZone(this.store.settings().defaultTimezone || 'America/Guayaquil');
    const all = this.store.invitations();

    return Array.from({ length: 42 }, (_, i) => {
      const dt = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      return {
        iso,
        day: dt.getDate(),
        inMonth: dt.getMonth() === month,
        isToday: iso === today,
        events: all.filter((inv) => inv.eventDate === iso),
      };
    });
  });

  readonly filteredList = computed(() => {
    const today = getTodayIsoInZone(this.store.settings().defaultTimezone || 'America/Guayaquil');
    const list = this.store.sortedInvitations();
    if (this.view() === 'HISTORY') {
      return list.filter((i) => i.eventDate < today || i.status === 'COMPLETED');
    }
    return list;
  });

  shiftMonth(delta: number): void {
    const c = this.cursor();
    this.cursor.set(new Date(c.getFullYear(), c.getMonth() + delta, 1));
  }

  onDayClick(cell: CalendarDay): void {
    if (cell.events.length > 0) {
      const ev = cell.events[0];
      this.selected.set(ev);
      this.resDate = ev.eventDate;
      this.resTime = ev.startTime;
    }
  }

  applyReschedule(sel: Invitation): void {
    if (!this.resDate) return;
    this.store.rescheduleInvitation(sel.id, this.resDate, this.resTime);
    const updated = this.store.getInvitationById(sel.id);
    if (updated) this.selected.set(updated);
  }

  markCompleted(sel: Invitation): void {
    this.store.updateStatus(sel.id, 'COMPLETED', 'Plan marcado como completado');
    this.selected.set(this.store.getInvitationById(sel.id) ?? null);
    this.store.showToast('Plan marcado como completado.');
  }

  cancelEvent(sel: Invitation): void {
    this.store.updateStatus(sel.id, 'CANCELLED', 'Plan cancelado desde el calendario');
    this.selected.set(this.store.getInvitationById(sel.id) ?? null);
    this.store.showToast('Plan cancelado.', 'info');
  }

  downloadIcs(inv: Invitation) {
    downloadIcsFile(inv);
    this.store.showToast('Archivo .ics descargado.');
  }

  googleUrl(inv: Invitation) {
    return buildGoogleCalendarUrl(inv);
  }

  statusLabel(s: Invitation['status']) { return STATUS_META[s]?.label ?? s; }
  statusChip(s: Invitation['status']) { return STATUS_META[s]?.chipClass ?? ''; }
  responseLabel(c: keyof typeof RESPONSE_LABELS) { return RESPONSE_LABELS[c]; }
  fullDate(d: string) { return formatSpanishDate(d, true); }
  shortDate(d: string) { return formatSpanishShortDate(d); }
  timeLabel(t: string) { return formatTimeDisplay(t); }
  shortMonth(iso: string) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Intl.DateTimeFormat('es-EC', { timeZone: 'UTC', month: 'short' })
      .format(new Date(Date.UTC(y, m - 1, d, 12)))
      .replace('.', '');
  }
}
