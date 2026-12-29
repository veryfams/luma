import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LumaStoreService } from '../../core/services/luma-store.service';
import { PlanCategory } from '../../core/models/luma.models';
import { PLAN_CATEGORIES } from '../../core/utils/status-meta';
import { formatSpanishShortDate } from '../../core/utils/date-tz';
import { SunflowerMarkComponent } from '../../shared/components/sunflower-mark.component';

@Component({
  selector: 'app-moments-page',
  standalone: true,
  imports: [CommonModule, FormsModule, SunflowerMarkComponent],
  template: `
    <div class="mom-page">
      <header class="mom-head">
        <div>
          <p class="mom-kicker">Diario privado</p>
          <h1>Momentos</h1>
        </div>
        <button type="button" class="luma-btn luma-btn--primary" (click)="showForm.set(!showForm())">
          {{ showForm() ? 'Cerrar' : '+ Guardar recuerdo' }}
        </button>
      </header>

      @if (showForm()) {
        <section class="luma-surface mom-form">
          <div class="mom-grid-2">
            <div class="luma-field">
              <label class="luma-label">Título</label>
              <input class="luma-input" [(ngModel)]="title" placeholder="Ej: Nuestra tarde en el parque" />
            </div>
            <div class="luma-field">
              <label class="luma-label">Fecha</label>
              <input type="date" class="luma-input" [(ngModel)]="date" />
            </div>
            <div class="luma-field">
              <label class="luma-label">Categoría</label>
              <select class="luma-select" [(ngModel)]="category">
                @for (cat of categories; track cat) { <option [value]="cat">{{ cat }}</option> }
              </select>
            </div>
          </div>
          <div class="luma-field">
            <label class="luma-label">Recuerdo</label>
            <textarea class="luma-textarea" [(ngModel)]="note" placeholder="Escribe algo breve que quieras recordar..."></textarea>
          </div>
          <button type="button" class="luma-btn luma-btn--sun" (click)="add()">Guardar momento</button>
        </section>
      }

      <div class="mom-filters">
        <button type="button" [class.is-active]="filter() === 'ALL'" (click)="filter.set('ALL')">Todos</button>
        @for (cat of categories; track cat) {
          <button type="button" [class.is-active]="filter() === cat" (click)="filter.set(cat)">{{ cat }}</button>
        }
      </div>

      @if (items().length === 0) {
        <div class="luma-surface mom-empty">
          <app-sunflower-mark [size]="78" [spin]="false" />
          <h2>Tu diario está listo.</h2>
          <p>Después de un plan especial, guarda aquí una nota y tus fotos privadas.</p>
        </div>
      } @else {
        <div class="mom-timeline">
          @for (m of items(); track m.id) {
            <article class="luma-surface mom-card">
              <div class="mom-meta">
                <span class="luma-chip">{{ m.category }}</span>
                <span>{{ shortDate(m.date) }}</span>
              </div>
              <h3>{{ m.title }}</h3>
              <p>{{ m.note }}</p>
              <button type="button" class="sec-del" (click)="store.deleteMemory(m.id)">Eliminar</button>
            </article>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .mom-page { display: flex; flex-direction: column; gap: 1.2rem; }
    .mom-head {
      display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 0.8rem;
      h1 { font-size: clamp(1.9rem, 5vw, 2.5rem); color: var(--luma-forest); }
    }
    .mom-kicker { font-size: 0.75rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.14em; color: var(--luma-leaf); }
    .mom-form { padding: 1.3rem; display: flex; flex-direction: column; gap: 0.9rem; }
    .mom-grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 0.8rem; }
    .mom-filters {
      display: flex; gap: 0.45rem; overflow-x: auto; padding-bottom: 0.2rem;
      button {
        flex-shrink: 0; padding: 0.4rem 0.85rem; border-radius: 999px; border: 1.5px solid var(--luma-line);
        background: #fff; font-size: 0.8rem; font-weight: 700; color: var(--luma-muted);
        &.is-active { background: var(--luma-forest); border-color: var(--luma-forest); color: #fff; }
      }
    }
    .mom-empty {
      padding: 2.5rem 1.5rem; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 0.7rem;
      p { color: var(--luma-muted); max-width: 340px; }
    }
    .mom-timeline { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 0.9rem; }
    .mom-card {
      padding: 1.2rem; display: flex; flex-direction: column; gap: 0.5rem;
      h3 { font-size: 1.25rem; color: var(--luma-forest); }
      p { color: var(--luma-muted); font-size: 0.9rem; }
    }
    .mom-meta { display: flex; justify-content: space-between; align-items: center; font-size: 0.78rem; color: var(--luma-muted); }
    .sec-del { align-self: flex-start; font-size: 0.76rem; color: var(--luma-danger); font-weight: 700; text-decoration: underline; margin-top: 0.4rem; }
  `,
})
export class MomentsPageComponent {
  readonly store = inject(LumaStoreService);
  readonly categories = PLAN_CATEGORIES;
  readonly showForm = signal(false);
  readonly filter = signal<string>('ALL');

  title = '';
  date = '2026-12-29';
  category: PlanCategory = 'Cine';
  note = '';

  readonly items = computed(() => {
    const f = this.filter();
    const list = this.store.memories();
    return f === 'ALL' ? list : list.filter((m) => m.category === f);
  });

  add(): void {
    if (!this.title.trim()) return;
    this.store.addMemory({
      title: this.title.trim(),
      date: this.date,
      category: this.category,
      note: this.note.trim(),
      photos: [],
    });
    this.title = '';
    this.note = '';
    this.showForm.set(false);
  }

  shortDate(d: string) { return formatSpanishShortDate(d); }
}
