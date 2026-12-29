import {CatalogComponent,MediaPickerComponent} from './catalog.component'
import {generateTheme,profiles} from '../../core/services/theme'
import {Movie,Place} from '../../core/models/luma.models'
import {getTodayIsoInZone} from '../../core/utils/date-tz'
import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  Invitation,
  InvitationMedia,
  PlanCategory,
  TemplateId,
} from '../../core/models/luma.models';
import { compressPhoto, toDataUrl, uploadPhoto } from '../../core/services/photos';
import { LumaStoreService } from '../../core/services/luma-store.service';
import { BUILTIN_THEME_PRESETS } from '../../core/data/seed';
import { generateId, generatePrivateToken } from '../../core/utils/token';
import { PLAN_CATEGORIES, TEMPLATE_CATALOG } from '../../core/utils/status-meta';
import { buildWhatsAppShareUrl } from '../../core/utils/date-tz';
import { CinemaExperienceComponent } from '../invite/cinema-experience.component';
import { SunflowerExperienceComponent } from '../invite/sunflower-experience.component';

@Component({
  selector: 'app-invitation-editor',
  standalone: true,
  imports: [CatalogComponent, MediaPickerComponent,
    CommonModule,
    FormsModule,
    RouterLink,
    CinemaExperienceComponent,
    SunflowerExperienceComponent,
  ],
  template: `
    <div class="ed-shell">
      <header class="ed-head">
        <div>
          <p class="ed-kicker">{{ isEdit() ? 'Editar experiencia' : 'Nuevo plan' }}</p>
          <h1>{{ draft().title || 'Nueva invitación' }}</h1>
        </div>
        <div class="ed-head-actions">
          <button type="button" class="luma-btn luma-btn--ghost luma-btn--sm" (click)="togglePreview()">
            {{ showPreview() ? 'Volver al editor' : 'Vista previa' }}
          </button>
          <button type="button" class="luma-btn luma-btn--primary luma-btn--sm" (click)="save()">
            Guardar
          </button>
        </div>
      </header>

      <!-- Pasos del asistente -->
      <div class="ed-steps" role="tablist" aria-label="Pasos del creador">
        @for (s of steps; track s.id) {
          <button
            type="button"
            class="ed-step"
            [class.is-active]="step() === s.id"
            (click)="step.set(s.id); showPreview.set(false)"
          >
            <span class="ed-step-num">{{ s.id }}</span>
            <span class="ed-step-lbl">{{ s.label }}</span>
          </button>
        }
      </div>

      @if (showPreview()) {
        <section class="ed-preview-box">
          <div class="ed-preview-frame">
            @if (draft().templateId === 'SUNFLOWER' || draft().templateId === 'OUTDOOR') {
              <app-sunflower-experience [invitation]="draft()" [previewMode]="true" />
            } @else {
              <app-cinema-experience [invitation]="draft()" [previewMode]="true" />
            }
          </div>
        </section>
      } @else {
        <!-- PASO 1: TIPO Y PLANTILLA -->
        @if (step() === 1) {
          <section class="luma-surface ed-card">
            <h2>1. Tipo de plan y plantilla</h2>
            <div class="ed-row">
              <div class="luma-field">
                <label class="luma-label" for="ed-cat">Categoría</label>
                <select id="ed-cat" class="luma-select" [(ngModel)]="draft().category" (ngModelChange)="categoryChanged($event)">
                  @for (cat of categories; track cat) {
                    <option [value]="cat">{{ cat }}</option>
                  }
                </select>
              </div>
              <div class="luma-field">
                <label class="luma-label" for="ed-people">Número de personas</label>
                <input id="ed-people" type="number" min="1" max="50" class="luma-input" [(ngModel)]="draft().peopleCount" (ngModelChange)="touch()" />
              </div>
            </div>

          @if(draft().category==='Cine'){
           <app-catalog (movie)="chooseMovie($event)"/>
          }@else{
           <app-catalog [cinema]="false" (place)="choosePlace($event)"/>
           @if(draft().place;as p){<p>{{p.title}} · {{p.address}} · {{p.lat}}, {{p.lon}} · {{p.hours}} {{p.website}}</p>}
          }
          <details><summary>Cambiar plantilla · {{draft().templateId}}</summary>
            <div class="tpl-grid">
              @for (tpl of templates; track tpl.id) {
                <button
                  type="button"
                  class="tpl-card"
                  [class.is-selected]="draft().templateId === tpl.id"
                  (click)="pickTemplate(tpl.id)"
                >
                  <div class="tpl-swatch" [style.background]="tpl.bg">
                    <span class="tpl-dot" [style.background]="tpl.accent"></span>
                    <span class="tpl-status">{{ tpl.status === 'READY' ? 'Lista' : 'Beta' }}</span>
                  </div>
                  <strong>{{ tpl.name }}</strong>
                  <span>{{ tpl.tagline }}</span>
                </button>
              }
            </div>
          </details>
          </section>
        }

        <!-- PASO 2: DATOS Y TEXTOS -->
        @if(step()===1||step()===3||step()===4){
        <section class="luma-surface ed-card studio">
        <h2>Dirección visual</h2>
        @if(draft().movie;as movie){
        <p>{{movie.original}} · {{movie.release}} · {{movie.genres.join(' / ')}}</p>
        @if(step()!==4){<app-media-picker [assets]="movie.assets" [media]="draft().media" (toggle)="toggleAsset($event)"/>}
        <details><summary>Editar ficha y tráiler</summary>
        <textarea aria-label="Sinopsis" class="luma-textarea" [(ngModel)]="movie.overview" (ngModelChange)="touch()"></textarea>
        <label>Minutos<input class="luma-input" type="number" [(ngModel)]="movie.runtime" (ngModelChange)="touch()"></label>
        <label>Géneros<input class="luma-input" [ngModel]="movie.genres.join(', ')" (ngModelChange)="movie.genres=$event.split(',');touch()"></label>
        <label>Clasificación<input class="luma-input" [(ngModel)]="movie.rating" (ngModelChange)="touch()"></label>
        <label>Tráiler<input class="luma-input" [(ngModel)]="movie.trailer" (ngModelChange)="touch()"></label>
        </details>}
        <div class="swatches">@for(color of [draft().theme.backgroundColor,draft().theme.primaryColor,draft().theme.secondaryColor,draft().theme.accentColor];track $index){<i [style.background]="color"></i>}</div>
        <select class="luma-select" aria-label="Perfil visual" [(ngModel)]="draft().theme.profile" (ngModelChange)="generate()">
        <option [ngValue]="undefined">Según el género</option>
        @for(profile of profiles;track profile){<option>{{profile}}</option>}</select>
        <div class="tools">
        <button type="button" class="luma-btn luma-btn--sun" (click)="generate()">{{working()?'Analizando…':'Generar experiencia'}}</button>
        <button type="button" class="luma-btn luma-btn--soft" (click)="generate(true)">Mezclar con LUMA</button>
        <button type="button" class="luma-btn luma-btn--ghost" (click)="generate(false,true)">Otra combinación</button>
        <button type="button" class="luma-btn luma-btn--ghost" (click)="original()">Original LUMA</button>
        @if(previous){<button type="button" class="luma-btn luma-btn--ghost" (click)="undo()">Restaurar anterior</button>}
        </div></section>}
        @if (step() === 2) {
          <section class="luma-surface ed-card">
            <h2>2. Datos y textos de la invitación</h2>
            <div class="ed-grid-2">
              <div class="luma-field">
                <label class="luma-label" for="ed-title">Título del plan</label>
                <input id="ed-title" class="luma-input" [(ngModel)]="draft().title" placeholder="Ej: DOOM" (ngModelChange)="touch()" />
              </div>
              <div class="luma-field">
                <label class="luma-label" for="ed-rec">Para (opcional)</label>
                <input id="ed-rec" class="luma-input" [(ngModel)]="draft().recipientName" placeholder="Nombre de la persona" (ngModelChange)="touch()" />
              </div>
              <div class="luma-field">
                <label class="luma-label" for="ed-org">Organizador</label>
                <input id="ed-org" class="luma-input" [(ngModel)]="draft().organizerName" (ngModelChange)="touch()" />
              </div>
              <div class="luma-field">
                <label class="luma-label" for="ed-date">Fecha</label>
                <input id="ed-date" type="date" class="luma-input" [(ngModel)]="draft().eventDate" (ngModelChange)="touch()" />
              </div>
              <div class="luma-field">
                <label class="luma-label" for="ed-start">Hora de inicio (editable)</label>
                <input id="ed-start" type="time" class="luma-input" [(ngModel)]="draft().startTime" (ngModelChange)="touch()" />
                <span class="luma-hint">Déjalo vacío si aún está por confirmar.</span>
              </div>
              <div class="luma-field">
                <label class="luma-label" for="ed-end">Hora de fin (opcional)</label>
                <input id="ed-end" type="time" class="luma-input" [(ngModel)]="draft().endTime" (ngModelChange)="touch()" />
              </div>
              <div class="luma-field">
                <label class="luma-label" for="ed-venue">Lugar / Cine</label>
                <input id="ed-venue" class="luma-input" [(ngModel)]="draft().venueName" placeholder="Por definir" (ngModelChange)="touch()" />
              </div>
              <div class="luma-field">
                <label class="luma-label" for="ed-tz">Zona horaria</label>
                <input id="ed-tz" class="luma-input" [(ngModel)]="draft().timezone" (ngModelChange)="touch()" />
              </div>
            </div>

            <div class="ed-grid-2">
              <div class="luma-field">
                <label class="luma-label" for="ed-addr">Dirección (opcional)</label>
                <input id="ed-addr" class="luma-input" [(ngModel)]="draft().address" (ngModelChange)="touch()" />
              </div>
              <div class="luma-field">
                <label class="luma-label" for="ed-map">Enlace de mapa (Google Maps)</label>
                <input id="ed-map" type="url" class="luma-input" [(ngModel)]="draft().mapUrl" placeholder="https://maps.google.com/..." (ngModelChange)="touch()" />
              </div>
            </div>

            <h3 class="ed-subhead">Textos narrativos</h3>
            <div class="ed-grid-2">
              <div class="luma-field">
                <label class="luma-label" for="ed-op1">Texto de apertura</label>
                <input id="ed-op1" class="luma-input" [(ngModel)]="draft().copy.openingLine1" (ngModelChange)="touch()" />
              </div>
              <div class="luma-field">
                <label class="luma-label" for="ed-cta">Botón de apertura</label>
                <input id="ed-cta" class="luma-input" [(ngModel)]="draft().copy.openingCta" (ngModelChange)="touch()" />
              </div>
              <div class="luma-field">
                <label class="luma-label" for="ed-rev">Frase de revelación</label>
                <input id="ed-rev" class="luma-input" [(ngModel)]="draft().copy.revealHeadline" (ngModelChange)="touch()" />
              </div>
              <div class="luma-field">
                <label class="luma-label" for="ed-sub">Subtítulo del plan</label>
                <input id="ed-sub" class="luma-input" [(ngModel)]="draft().copy.subtitle" (ngModelChange)="touch()" />
              </div>
              <div class="luma-field">
                <label class="luma-label" for="ed-q">Pregunta final</label>
                <input id="ed-q" class="luma-input" [(ngModel)]="draft().copy.questionHeadline" (ngModelChange)="touch()" />
              </div>
              <div class="luma-field">
                <label class="luma-label" for="ed-conf">Texto de confirmación</label>
                <input id="ed-conf" class="luma-input" [(ngModel)]="draft().copy.confirmHeadline" (ngModelChange)="touch()" />
              </div>
            </div>

            <div class="luma-field">
              <label class="luma-label" for="ed-notes">Notas en la entrada</label>
              <textarea id="ed-notes" class="luma-textarea" [(ngModel)]="draft().copy.ticketNotes" (ngModelChange)="touch()"></textarea>
            </div>
          </section>
        }

        <!-- PASO 3: FOTOGRAFÍAS -->
        @if (step() === 3) {
          <section class="luma-surface ed-card">
            <h2>3. Fotografías y póster</h2>
            <p class="luma-hint">
              Si no subes una imagen, LUMA muestra una composición abstracta original. Las fotos se redimensionan suavemente para cuidar el rendimiento móvil.
            </p>

            <label class="upload-drop">
              <input type="file" accept="image/*" multiple (change)="onFilesSelected($event)" hidden />
              <span class="upload-ico">＋</span>
              <strong>Subir fotografías o póster</strong>
              <span>JPG, PNG o WebP desde tu galería</span>
            </label>

            @if (draft().media.length > 0) {
              <div class="media-grid">
                @for (m of draft().media; track m.id; let i = $index) {
                  <div class="media-card">
                    <div class="media-thumb">
                      <img (error)="$any($event.target).alt='Imagen no disponible · Sustitúyela'" [src]="m.dataUrl"  [alt]="m.alt" [style.object-position]="m.focalX + '% ' + m.focalY + '%'" />
                      @if (m.isPrimary) {
                        <span class="media-primary-tag">Principal</span>
                      }
                    </div>
                    <div class="media-sliders">
                      <label>Encuadre X ({{ m.focalX }}%)
                        <input type="range" min="0" max="100" [(ngModel)]="m.focalX" (ngModelChange)="touch()" />
                      </label>
                      <label>Encuadre Y ({{ m.focalY }}%)
                        <input type="range" min="0" max="100" [(ngModel)]="m.focalY" (ngModelChange)="touch()" />
                      </label>
                    </div>
                    <small>{{m.provider || 'Propia'}} · {{m.kind || 'Foto'}} {{m.width}} × {{m.height}}</small>
                    <div class="media-actions">
                      <button type="button" class="luma-btn luma-btn--soft luma-btn--sm" (click)="background(m)">{{m.background?'✓ Fondo':'Fondo'}}</button>
                      <label class="luma-btn luma-btn--ghost luma-btn--sm">Sustituir<input type="file" accept="image/*" hidden (change)="onFilesSelected($event,m)"></label>
                      <button type="button" class="luma-btn luma-btn--soft luma-btn--sm" (click)="setPrimary(m.id)">
                        Principal
                      </button>
                      <button type="button" class="luma-btn luma-btn--ghost luma-btn--sm" (click)="moveMedia(i, -1)" [disabled]="i === 0">↑</button>
                      <button type="button" class="luma-btn luma-btn--ghost luma-btn--sm" (click)="moveMedia(i, 1)" [disabled]="i === draft().media.length - 1">↓</button>
                      <button type="button" class="luma-btn luma-btn--danger luma-btn--sm" (click)="removeMedia(m.id)">✕</button>
                    </div>
                  </div>
                }
              </div>
            }
          </section>
        }

        <!-- PASO 4: PERSONALIZACIÓN VISUAL -->
        @if (step() === 4) {
          <section class="luma-surface ed-card">
            <h2>4. Personalización visual</h2>
            <p class="luma-hint">
              Cada invitación guarda su propia paleta. Cambiar un tema aquí no altera tus otras invitaciones.
            </p>

            <div class="preset-row">
              @for (p of store.themePresets(); track p.id) {
                <button type="button" class="preset-pill" (click)="applyPreset(p.theme)">
                  <span class="preset-swatches">
                    <i [style.background]="p.theme.primaryColor"></i>
                    <i [style.background]="p.theme.secondaryColor"></i>
                    <i [style.background]="p.theme.backgroundColor"></i>
                  </span>
                  <span>{{ p.name }}</span>
                </button>
              }
            </div>

            <div class="color-grid">
              <div class="color-field">
                <label class="luma-label">Principal</label>
                <div class="color-row">
                  <input type="color" [(ngModel)]="draft().theme.primaryColor" (ngModelChange)="touch()" />
                  <input class="luma-input" [(ngModel)]="draft().theme.primaryColor" (ngModelChange)="touch()" />
                </div>
              </div>
              <div class="color-field">
                <label class="luma-label">Secundario</label>
                <div class="color-row">
                  <input type="color" [(ngModel)]="draft().theme.secondaryColor" (ngModelChange)="touch()" />
                  <input class="luma-input" [(ngModel)]="draft().theme.secondaryColor" (ngModelChange)="touch()" />
                </div>
              </div>
              <div class="color-field">
                <label class="luma-label">Fondo</label>
                <div class="color-row">
                  <input type="color" [(ngModel)]="draft().theme.backgroundColor" (ngModelChange)="touch()" />
                  <input class="luma-input" [(ngModel)]="draft().theme.backgroundColor" (ngModelChange)="touch()" />
                </div>
              </div>
              <div class="color-field">
                <label class="luma-label">Texto</label>
                <div class="color-row">
                  <input type="color" [(ngModel)]="draft().theme.textColor" (ngModelChange)="touch()" />
                  <input class="luma-input" [(ngModel)]="draft().theme.textColor" (ngModelChange)="touch()" />
                </div>
              </div>
              <div class="color-field">
                <label class="luma-label">Botones</label>
                <div class="color-row">
                  <input type="color" [(ngModel)]="draft().theme.buttonColor" (ngModelChange)="touch()" />
                  <input class="luma-input" [(ngModel)]="draft().theme.buttonColor" (ngModelChange)="touch()" />
                </div>
              </div>
              <div class="color-field">
                <label class="luma-label">Acento</label>
                <div class="color-row">
                  <input type="color" [(ngModel)]="draft().theme.accentColor" (ngModelChange)="touch()" />
                  <input class="luma-input" [(ngModel)]="draft().theme.accentColor" (ngModelChange)="touch()" />
                </div>
              </div>
            </div>

            <div class="ed-grid-2">
              <div class="luma-field">
                <label class="luma-label" for="ed-motion">Intensidad de movimiento</label>
                <select id="ed-motion" class="luma-select" [(ngModel)]="draft().theme.motionIntensity" (ngModelChange)="touch()">
                  <option value="SUBTLE">Suave</option>
                  <option value="BALANCED">Equilibrado</option>
                  <option value="HIGH">Alto (inmersivo)</option>
                </select>
              </div>
              <div class="luma-field">
                <label class="luma-label" for="ed-part">Densidad de partículas ({{ draft().theme.particleDensity }})</label>
                <input id="ed-part" type="range" min="15" max="100" [(ngModel)]="draft().theme.particleDensity" (ngModelChange)="touch()" />
              </div>
            </div>

            <div class="ed-inline-btns">
              <button type="button" class="luma-btn luma-btn--ghost luma-btn--sm" (click)="resetTheme()">
                Restablecer colores
              </button>
              <button type="button" class="luma-btn luma-btn--soft luma-btn--sm" (click)="saveAsPreset()">
                Guardar como tema
              </button>
            </div>
          </section>
        }

        <!-- PASO 5: GUARDAR Y ENLACE PRIVADO -->
        @if (step() === 5) {
          <section class="luma-surface ed-card">
            <h2>5. Guardar y enlace privado</h2>
            <p class="luma-hint">
              Guarda tu invitación y envía el enlace por WhatsApp. Si después cambias algo, vuelve a enviarlo.
            </p>

            @if (isEdit() && !dirty() && store.canShare(draft().id)) {
            <div class="share-box">
              <code>{{ shareUrl() }}</code>
              <div class="share-btns">
                <button type="button" class="luma-btn luma-btn--primary luma-btn--sm" (click)="copyLink()">
                  Copiar enlace
                </button>
                <a [href]="waShare()" target="_blank" rel="noopener noreferrer" class="luma-btn luma-btn--turquoise luma-btn--sm">
                  Compartir por WhatsApp ↗
                </a>
                <a [routerLink]="['/i', draft().link.token]" class="luma-btn luma-btn--sun luma-btn--sm">
                  Abrir invitación ↗
                </a>
              </div>
            </div>

            }@else{<p>Guarda los cambios para activar el enlace.</p>}
            @if (!store.cloud && hasOwnPhoto()) {
              <p class="luma-hint">El enlace lleva solo tu foto principal, en tamaño reducido. Las imágenes de películas se ven completas.</p>
            }
            @if (saveStatus()) {
              <p class="save-msg">{{ saveStatus() }}</p>
            }
          </section>
        }

        <!-- Navegación inferior del asistente -->
        <footer class="ed-nav">
          <button type="button" class="luma-btn luma-btn--ghost" [disabled]="step() === 1" (click)="step.set(step() - 1)">
            ← Anterior
          </button>
          <span class="ed-autosave">{{ dirty() ? 'Cambios sin guardar' : 'Todo guardado' }}</span>
          @if (step() < 5) {
            <button type="button" class="luma-btn luma-btn--primary" (click)="nextStep()">
              Siguiente →
            </button>
          } @else {
            <button type="button" class="luma-btn luma-btn--sun" (click)="save(true)">
              Guardar invitación
            </button>
          }
        </footer>
      }
    </div>
  `,
  styles: `
    .ed-shell {
      display: flex;
      flex-direction: column;
      gap: 1.1rem;
    }

    .ed-head {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 0.8rem;

      h1 {
        font-size: clamp(1.7rem, 5vw, 2.3rem);
        color: var(--luma-forest);
      }
    }

    summary{cursor:pointer;font-weight:700;padding:.6rem 0}
    .ed-head h1{overflow-wrap:anywhere}
    .ed-kicker {
      font-size: 0.75rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.14em;
      color: var(--luma-leaf);
    }

    .ed-head-actions {
      display: flex;
      gap: 0.5rem;
    }

    .studio{min-width:0;max-width:100%;overflow:hidden}
    .swatches,.tools{display:flex;gap:.45rem;flex-wrap:wrap}
    .swatches i{flex:1;height:2.2rem;border-radius:.55rem}
    .ed-steps {
      display: flex;
      gap: 0.45rem;
      overflow-x: auto;
      padding-bottom: 0.2rem;
    }

    .ed-step {
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      padding: 0.5rem 0.9rem;
      border-radius: 999px;
      border: 1.5px solid var(--luma-line);
      background: #fff;
      font-size: 0.84rem;
      font-weight: 700;
      color: var(--luma-muted);

      &.is-active {
        background: var(--luma-forest);
        border-color: var(--luma-forest);
        color: var(--luma-ivory);
      }
    }

    .ed-step-num {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: rgba(255, 212, 59, 0.35);
      color: inherit;
      font-size: 0.74rem;
      display: grid;
      place-items: center;
    }

    .ed-card {
      padding: 1.4rem;
      display: flex;
      flex-direction: column;
      gap: 1.15rem;

      h2 { font-size: 1.35rem; color: var(--luma-forest); }
    }

    .ed-subhead {
      font-size: 1.02rem;
      color: var(--luma-forest);
      margin-top: 0.4rem;
    }

    .ed-row,
    .ed-grid-2 {
      display: grid;
      grid-template-columns: 1fr;
      gap: 0.9rem;
    }

    @media (min-width: 660px) {
      .ed-row,
      .ed-grid-2 {
        grid-template-columns: repeat(2, 1fr);
      }
    }

    .tpl-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
      gap: 0.75rem;
    }

    .tpl-card {
      padding: 0.75rem;
      border-radius: 18px;
      border: 2px solid var(--luma-line);
      background: #fff;
      text-align: left;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      transition: transform 0.2s ease, border-color 0.2s ease;

      strong { font-family: var(--font-display); font-size: 0.98rem; color: var(--luma-forest); }
      span { font-size: 0.75rem; color: var(--luma-muted); }

      &.is-selected {
        border-color: var(--luma-forest);
        background: #FFF9DF;
        transform: translateY(-2px);
      }
    }

    .tpl-swatch {
      height: 62px;
      border-radius: 12px;
      padding: 0.5rem;
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      margin-bottom: 0.2rem;
    }

    .tpl-dot {
      width: 22px;
      height: 22px;
      border-radius: 50%;
    }

    .tpl-status {
      padding: 0.14rem 0.5rem;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.85);
      color: #133D32 !important;
      font-weight: 800;
      font-size: 0.66rem !important;
    }

    .upload-drop {
      border: 2px dashed rgba(19, 61, 50, 0.28);
      border-radius: 20px;
      padding: 2rem 1rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.3rem;
      cursor: pointer;
      background: var(--luma-ivory-warm);
      text-align: center;

      strong { color: var(--luma-forest); }
      span { font-size: 0.82rem; color: var(--luma-muted); }
    }

    .upload-ico {
      font-size: 1.8rem;
      color: var(--luma-forest);
    }

    .media-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 0.9rem;
    }

    .media-card {
      border: 1px solid var(--luma-line);
      border-radius: 18px;
      overflow: hidden;
      background: #fff;
      display: flex;
      flex-direction: column;
    }

    .media-thumb {
      position: relative;
      aspect-ratio: 4 / 3;

      img { width: 100%; height: 100%; object-fit: cover; }
    }

    .media-primary-tag {
      position: absolute;
      top: 8px;
      left: 8px;
      padding: 0.2rem 0.55rem;
      border-radius: 999px;
      background: var(--luma-sunflower);
      color: #0B211B;
      font-size: 0.7rem;
      font-weight: 800;
    }

    .media-sliders {
      padding: 0.7rem 0.8rem 0;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      font-size: 0.75rem;
      font-weight: 700;

      input[type='range'] { width: 100%; }
    }

    .media-actions {
      display: flex;
      gap: 0.35rem;
      padding: 0.7rem 0.8rem;
      flex-wrap: wrap;
    }

    .preset-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.55rem;
    }

    .preset-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.45rem 0.85rem;
      border-radius: 999px;
      border: 1.5px solid var(--luma-line);
      background: #fff;
      font-size: 0.82rem;
      font-weight: 700;
    }

    .preset-swatches {
      display: inline-flex;
      i {
        width: 12px;
        height: 12px;
        border-radius: 50%;
        margin-left: -3px;
        border: 1px solid rgba(0, 0, 0, 0.15);
      }
      i:first-child { margin-left: 0; }
    }

    .color-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: 0.8rem;
    }

    .color-row {
      display: flex;
      gap: 0.45rem;
      align-items: center;

      input[type='color'] {
        width: 44px;
        height: 44px;
        padding: 2px;
        border-radius: 12px;
        border: 1.5px solid var(--luma-line);
        background: #fff;
        cursor: pointer;
        flex-shrink: 0;
      }
    }

    .ed-inline-btns {
      display: flex;
      flex-wrap: wrap;
      gap: 0.6rem;
    }

    .share-box {
      padding: 1rem;
      border-radius: 18px;
      background: var(--luma-ivory-warm);
      display: flex;
      flex-direction: column;
      gap: 0.85rem;

      code {
        word-break: break-all;
        font-size: 0.84rem;
        padding: 0.6rem 0.8rem;
        border-radius: 12px;
        background: #fff;
        border: 1px solid var(--luma-line);
      }
    }

    .share-btns {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .save-msg {
      font-weight: 700;
      color: #13552E;
      font-size: 0.9rem;
    }

    .ed-nav {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.8rem;
      padding-top: 0.4rem;
    }

    .ed-autosave {
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--luma-muted);
    }

    .ed-preview-frame {
      border-radius: 28px;
      overflow: hidden;
      border: 2px solid var(--luma-line);
      box-shadow: var(--shadow-pop);
      max-height: 78dvh;
      overflow-y: auto;
    }
  `,
})
export class InvitationEditorComponent implements OnInit {
  readonly store = inject(LumaStoreService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly steps = [
    { id: 1, label: 'Plantilla' },
    { id: 2, label: 'Datos y textos' },
    { id: 3, label: 'Fotos' },
    { id: 4, label: 'Diseño' },
    { id: 5, label: 'Enlace' },
  ];

  readonly templates = TEMPLATE_CATALOG;
  readonly categories: PlanCategory[] = PLAN_CATEGORIES;

  readonly step = signal(1);
  readonly isEdit = signal(false);
  readonly showPreview = signal(false);
  readonly dirty = signal(false);
  readonly saveStatus = signal('');
  readonly draft = signal<Invitation>(this.createEmpty());

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      const found = this.store.getInvitationById(id);
      if (found) {
        this.draft.set(JSON.parse(JSON.stringify(found)));
        this.isEdit.set(true);
      }
    }
  }

  private createEmpty(): Invitation {
    const now = new Date().toISOString();
    return {
      id: generateId('inv'),
      title: '',
      category: 'Cine',
      templateId: 'CINEMA',
      recipientName: '',
      organizerName: this.store.settings().defaultOrganizer || 'Andrés',
      peopleCount: 2,
      eventDate: getTodayIsoInZone(this.store.settings().defaultTimezone),
      startTime: '',
      endTime: '',
      timezone: this.store.settings().defaultTimezone || 'America/Guayaquil',
      venueName: '',
      address: '',
      mapUrl: '',
      description: '',
      recommendations: '',
      status: 'DRAFT',
      theme: { ...BUILTIN_THEME_PRESETS[0].theme },
      copy: {
        openingLine1: 'Hey, tengo un plan.',
        openingCta: 'A ver, sorpréndeme',
        revealHeadline: 'Nos vamos al cine.',
        subtitle: 'Algo rico, buena compañía y un buen plan.',
        ticketNotes: '',
        questionHeadline: 'Entonces... ¿qué dices?',
        confirmHeadline: 'Plan confirmado.',
      },
      media: [],
      link: {
        token: generatePrivateToken(),
        active: true,
        createdAt: now,
      },
      responses: [],
      history: [{ id: generateId('hist'), timestamp: now, label: 'Borrador creado' }],
      createdAt: now,
      updatedAt: now,
    };
  }

  touch(): void {
    this.dirty.set(true);
  }

  togglePreview(): void {
    this.showPreview.update((v) => !v);
  }

  pickTemplate(id: TemplateId): void {
    this.sequence++;this.working.set(false)
    const d = this.draft();
    const preset = id === 'SUNFLOWER' || id === 'OUTDOOR' ? BUILTIN_THEME_PRESETS[1].theme : BUILTIN_THEME_PRESETS[0].theme;
    this.draft.set({
      ...d,
      templateId: id,
      theme: { ...preset },
      copy:
        id === 'SUNFLOWER'
          ? {
              ...d.copy,
              openingLine1: 'Hoy quiero llevarte a un lugar.',
              openingCta: 'Descubrir el lugar',
              revealHeadline: 'Aire libre y luz dorada.',
            }
          : d.templateId==='SUNFLOWER'?{...d.copy,openingLine1:'Hey, tengo un plan.',openingCta:'A ver, sorpréndeme',revealHeadline:'Nos vamos al cine.'}:d.copy,
    });
    this.touch();
  }

  applyPreset(theme: Invitation['theme']): void {
    this.sequence++;this.working.set(false)
    this.draft.set({ ...this.draft(), theme: { ...theme } });
    this.touch();
  }

  resetTheme(): void {
    const idx = this.draft().templateId === 'SUNFLOWER' ? 1 : 0;
    this.draft.set({ ...this.draft(), theme: { ...BUILTIN_THEME_PRESETS[idx].theme } });
    this.touch();
  }

  saveAsPreset(): void {
    const d = this.draft();
    this.store.saveThemePreset(`Tema ${d.title || 'LUMA'}`, 'Guardado desde el editor', d.theme);
  }

  readonly profiles=profiles
  readonly working=signal(false)
  readonly uploading=signal(false)
  previous?:Invitation
  private sequence=0
  private variant=0
  categoryChanged(category:PlanCategory){
    this.sequence++;this.working.set(false)
    if(category!=='Cine'){
      this.draft.update(d=>({...d,movie:undefined,media:d.media.filter(x=>x.provider!=='TMDB')}))
    }else this.draft().place=undefined
    this.pickTemplate(category==='Cine'?'CINEMA':'SUNFLOWER')
  }
  choosePlace(place:Place){
    this.previous=structuredClone(this.draft())
    this.draft.update(d=>({...d,place,venueName:place.title,address:place.address,title:d.title||place.title,mapUrl:'https://www.openstreetmap.org/?mlat='+place.lat+'&mlon='+place.lon}))
    this.touch()
  }
  chooseMovie(movie:Movie){
    this.previous=structuredClone(this.draft())
    const own=this.draft().media.filter(m=>m.provider!=='TMDB')
    const poster=movie.assets.find(x=>x.kind==='posters')||movie.assets[0]
    const bg=movie.assets.find(x=>x.kind==='backdrops'&&x!==poster)
    const media:InvitationMedia[]=[]
    if(poster)media.push({...poster,isPrimary:true,order:0})
    if(bg)media.push({...bg,background:true,order:1})
    for(const m of own)media.push({...m,order:media.length,isPrimary:!media.length,background:false})
    this.draft.update(d=>({...d,templateId:'CINEMA',movie,title:movie.title,media,theme:{...d.theme,profile:undefined}}))
    this.generate(false,false,true)
  }
  toggleAsset(asset:InvitationMedia){
    if(this.draft().media.some(m=>m.id===asset.id))this.removeMedia(asset.id)
    else this.draft.update(d=>({...d,media:[...d.media,{...asset,isPrimary:!d.media.length,order:d.media.length}]}))
    this.touch()
  }
  background(item:InvitationMedia){
    this.draft.update(d=>({...d,media:d.media.map(m=>({...m,background:m===item&&!m.background}))}))
    this.touch()
  }
  original(){this.previous=structuredClone(this.draft());this.sequence++;this.working.set(false);this.applyPreset(BUILTIN_THEME_PRESETS[this.draft().category==='Cine'?0:1].theme)}
  undo(){if(this.previous){this.sequence++;this.working.set(false);this.draft.set(this.previous);this.previous=undefined;this.touch()}}
  async generate(hybrid=false,another=false,keep=false){
    const seq=++this.sequence
    this.touch()
    if(!keep)this.previous=structuredClone(this.draft())
    this.working.set(true)
    this.variant=another?this.variant+1:0
    const theme=await generateTheme(this.draft(),this.variant,hybrid)
    if(seq!==this.sequence)return
    this.working.set(false)
    this.applyPreset(theme)
  }
  async onFilesSelected(event: Event,replace?:InvitationMedia): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;
    const files = Array.from(input.files);
    const added: InvitationMedia[] = [];

    this.uploading.set(true);
    if (this.store.cloud) this.saveStatus.set('Subiendo fotografías…');
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      let photo: Awaited<ReturnType<typeof compressPhoto>>;
      let stored: { dataUrl: string; storagePath?: string };
      try {
        photo = await compressPhoto(file, this.store.cloud ? 1600 : 1100);
        stored = this.store.cloud ? await uploadPhoto(photo.blob) : { dataUrl: await toDataUrl(photo.blob) };
      } catch (e) {
        this.store.sessionLost(e);
        this.store.showToast(`${file.name}: ${(e as Error).message || 'Imagen no disponible'}`, 'error');
        continue;
      }
      added.push({
        id: generateId('med'),provider:'Propia',kind:'Foto',width:photo.width,height:photo.height,
        ...stored,
        alt: file.name.replace(/\.[^.]+$/, ''),
        isPrimary: this.draft().media.length === 0 && added.length === 0,
        focalX: 50,
        focalY: 42,
        order: this.draft().media.length + added.length,
      });
    }

    this.uploading.set(false);
    if (this.store.cloud) this.saveStatus.set('');
    this.draft.update((d) => ({ ...d, media: replace&&added.length?d.media.map(m=>m===replace?{...added[0],order:m.order,isPrimary:m.isPrimary,background:m.background}:m):[...d.media, ...added] }));
    this.touch();
    if(added.length)this.generate()
    input.value = '';
  }

  setPrimary(id: string): void {
    this.draft.update((d) => ({
      ...d,
      media: d.media.map((m) => ({ ...m, isPrimary: m.id === id })),
    }));
    this.touch();
    this.generate()
  }

  moveMedia(index: number, delta: number): void {
    const list = [...this.draft().media];
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    [list[index], list[target]] = [list[target], list[index]];
    this.draft.update((d) => ({
      ...d,
      media: list.map((m, i) => ({ ...m, order: i })),
    }));
    this.touch();
  }

  removeMedia(id: string): void {
    this.draft.update((d) => {
      const rest = d.media.filter((m) => m.id !== id);
      if (rest.length && !rest.some((m) => m.isPrimary)) rest[0].isPrimary = true;
      return { ...d, media: rest };
    });
    this.touch();
  }

  hasOwnPhoto(): boolean {
    return this.draft().media.some((m) => m.dataUrl.startsWith('data:'));
  }

  shareUrl(): string {
    return this.store.buildShareUrl(this.draft().link.token);
  }

  waShare(): string {
    return buildWhatsAppShareUrl(this.shareUrl());
  }

  async copyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.shareUrl());
      this.store.showToast('Enlace privado copiado.');
    } catch {
      this.store.showToast('Copia manualmente el enlace mostrado.', 'info');
    }
  }

  nextStep(): void {
    if (this.dirty()) this.save(false);
    this.step.update((s) => Math.min(5, s + 1));
  }

  async save(goToList = false): Promise<void> {
    if(this.uploading()){this.store.showToast("Espera a que terminen de subir las fotografías.","info");return}
    if(this.working()){this.store.showToast("Espera a que termine la paleta.","info");return}
    const d = this.draft();
    if(!d.eventDate){this.store.showToast('Elige la fecha del plan.','error');return}
    if (!d.title.trim()) {
      d.title = d.templateId === 'CINEMA' ? 'Noche de cine' : 'Nuevo plan';
    }
    const nextStatus = d.status === 'DRAFT' && goToList ? 'CREATED' : d.status;
    const res = this.store.saveInvitation(
      { ...d, status: nextStatus },
      this.isEdit() ? 'Invitación actualizada' : 'Invitación creada'
    );
    if(res.ok&&!await this.store.synced()){this.saveStatus.set(this.store.lastSaveError()||"Sin guardar");return}
    if (res.ok) {
      this.draft.set(structuredClone(this.store.getInvitationById(res.invitation.id) ?? res.invitation));
      this.isEdit.set(true);
      this.dirty.set(false);
      this.saveStatus.set('Guardado correctamente.');
      this.store.showToast('Invitación guardada.');
      if (goToList) this.router.navigate(['/panel/invitaciones']);
    } else {
      this.saveStatus.set(res.error ?? 'Error al guardar.');
      this.store.showToast(res.error ?? 'No se pudo guardar.', 'error');
    }
  }
}
