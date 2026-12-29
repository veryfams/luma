import {ApiError,api,cloud} from './cloud';
import {decodeInvitation,encodeInvitation} from './portable';
import { buildWhatsAppUrl } from '../utils/date-tz';
import { RESPONSE_LABELS } from '../utils/status-meta';
import {applyMoved,embedPhotos,isEmbedded,mediaOf,moveEmbedded} from './photos';
import { Injectable, computed, signal } from '@angular/core';
import {
  Invitation,
  InvitationResponse,
  InvitationStatus,
  InvitationTheme,
  LumaSettings,
  LumaStoreSnapshot,
  MemoryItem,
  PersistenceMode,
  ResponseChoice,
  ThemePreset,
} from '../models/luma.models';
import { createInitialSnapshot, DEFAULT_SETTINGS } from '../data/seed';
import { generateId, generatePrivateToken } from '../utils/token';
import { getTodayIsoInZone, diffDaysIso } from '../utils/date-tz';
import {
  LocalDemoPersistenceAdapter,
  PersistenceAdapter,

} from './persistence.adapter';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'error';
}

export interface TokenLookupResult {
  state: 'VALID' | 'NOT_FOUND' | 'REVOKED' | 'EXPIRED' | 'DISABLED';
  invitation?: Invitation;
}

@Injectable({ providedIn: 'root' })
export class LumaStoreService {
  private readonly adapter: PersistenceAdapter = new LocalDemoPersistenceAdapter();
  private readonly _snapshot = signal<LumaStoreSnapshot>(createInitialSnapshot());
  private readonly _toast = signal<ToastMessage | null>(null);
  private readonly _lastSaveError = signal<string | null>(null);
  private readonly _submittedKeys = new Set<string>();
  private toastTimer?: ReturnType<typeof setTimeout>;

  readonly snapshot = this._snapshot.asReadonly();
  readonly toast = this._toast.asReadonly();
  readonly lastSaveError = this._lastSaveError.asReadonly();

  readonly settings = computed(() => this._snapshot().settings);
  readonly invitations = computed(() => this._snapshot().invitations);
  readonly themePresets = computed(() => this._snapshot().themePresets);
  readonly memories = computed(() => this._snapshot().memories);

  readonly persistenceMode = computed<PersistenceMode>(() => {
    return cloud?'SUPABASE_CONFIGURED':this.adapter.mode;
  });
  readonly crossDeviceReady = computed(() => cloud && this.authorized() && !this.pending() && !this.lastSaveError());
  readonly persistenceBanner = computed(() =>cloud ? 'Supabase · Recarga para consultar nuevas respuestas.' : 'Tus planes se guardan en este navegador.');

  readonly sortedInvitations = computed(() =>
    [...this.invitations()].sort((a, b) => a.eventDate.localeCompare(b.eventDate))
  );

  readonly upcomingPlan = computed(() => {
    const tz = this.settings().defaultTimezone || 'America/Guayaquil';
    const today = getTodayIsoInZone(tz);
    const active = this.sortedInvitations().filter(
      (i) => !['CANCELLED', 'DECLINED', 'COMPLETED'].includes(i.status) && diffDaysIso(i.eventDate, today) >= 0
    );
    return active[0] ?? this.sortedInvitations()[0] ?? null;
  });

  readonly stats = computed(() => {
    const list = this.invitations();
    return {
      total: list.length,
      pending: list.filter((i) => ['CREATED', 'SHARED', 'PENDING', 'CHANGE_REQUESTED'].includes(i.status)).length,
      confirmed: list.filter((i) => i.status === 'CONFIRMED').length,
      completed: list.filter((i) => i.status === 'COMPLETED').length,
      drafts: list.filter((i) => i.status === 'DRAFT').length,
    };
  });

  readonly recentResponses = computed(() => {
    const items: Array<{ invitation: Invitation; response: InvitationResponse }> = [];
    for (const inv of this.invitations()) {
      for (const res of inv.responses) {
        items.push({ invitation: inv, response: res });
      }
    }
    return items.sort((a, b) => b.response.respondedAt.localeCompare(a.response.respondedAt)).slice(0, 8);
  });

  constructor() {
    if(!cloud){this.hydrate();void this.prepareLinks()}
    else this._snapshot.set({...createInitialSnapshot(),invitations:[]})
  }
  readonly cloud=cloud
  readonly authorized=signal(false)
  readonly pending=signal(0)
  private revision=0
  private queue=Promise.resolve()
  /** CHECKING mientras se comprueba la cookie. LOCKED: dispositivo sin autorizar. */
  readonly access=signal<'CHECKING'|'LOCKED'|'OFFLINE'|'OPEN'>(cloud?'CHECKING':'OPEN')
  readonly accessError=signal('')
  /** Enlace de un solo uso recibido en la dirección. Solo vive en memoria. */
  readonly activationLink=signal('')
  /** La sesión se revocó con el panel abierto: los cambios siguen en memoria. */
  readonly expired=signal(false)
  /** Retira el enlace de la barra de direcciones para que no quede a la vista. */
  takeActivationLink(){
    const link=/^#activar=([\w-]{43,64})$/.exec(location.hash)?.[1]
    if(!link)return
    this.activationLink.set(link)
    this.accessError.set('')
    history.replaceState(history.state,'',location.pathname)
  }
  async resume(){
    this.access.set('CHECKING')
    this.accessError.set('')
    try{
      if(this.expired()){
        // Reanuda sin sustituir lo que estaba editando.
        await api({action:'devices'})
        this.expired.set(false)
        this._lastSaveError.set(null)
        this.access.set('OPEN')
        this.persist(this._snapshot())
      }else await this.load()
      this.activationLink.set('')
    }catch(e){
      const locked=e instanceof ApiError&&e.status===401
      // Un dispositivo ya autorizado entra sin gastar el enlace.
      if(locked&&this.activationLink())return this.activate()
      if(!locked)this.accessError.set((e as Error).message||'No se pudo abrir el panel.')
      this.access.set(locked?'LOCKED':'OFFLINE')
    }
  }
  async activate(){
    const link=this.activationLink()
    this.access.set('CHECKING')
    this.accessError.set('')
    try{await api({action:'activate',link})}
    catch(e){
      if(e instanceof ApiError&&e.status===410)this.activationLink.set('')
      this.accessError.set((e as Error).message)
      this.access.set('LOCKED')
      return
    }
    this.activationLink.set('')
    await this.resume()
    if(this.access()==='LOCKED')this.accessError.set('El navegador no guardó la autorización. Permite las cookies de este sitio y usa un enlace nuevo.')
  }
  sessionLost(e:unknown){
    if(!this.authorized()||!(e instanceof ApiError)||e.status!==401)return
    this.expired.set(true)
    this.access.set('LOCKED')
  }
  private async load(){
    const data=await api<{revision:number,snapshot?:LumaStoreSnapshot}>({action:'load'})
    this.revision=data.revision
    this._snapshot.set(data.snapshot??createInitialSnapshot())
    this.authorized.set(true)
    this.access.set('OPEN')
    if(!data.snapshot)this.persist(this._snapshot())
  }
  async openGuest(token:string){
    return api<Invitation>({action:'open',token})
  }
  readonly embeddedPhotos=computed(()=>cloud?mediaOf(this._snapshot()).filter(isEmbedded).length:0)
  async movePhotos(){
    const res=this.persist(this._snapshot())
    if(res.ok&&await this.synced())this.showToast('Fotografías en almacenamiento privado.')
    else this.showToast(this.lastSaveError()||res.error||'No se movieron las fotografías.','error')
  }
  async synced(){await this.queue;return !this.lastSaveError()}
  private push(next:LumaStoreSnapshot){
    if(!this.authorized()||this.lastSaveError())return {ok:false,error:this.lastSaveError()||'Acceso denegado'}
    const snapshot=structuredClone(next)
    this._snapshot.set(next)
    this.pending.update(n=>n+1)
    this.queue=this.queue.then(async()=>{
      if(this.lastSaveError())return
      // Las fotos incrustadas pasan a Storage antes de guardar. El documento solo lleva referencias.
      const moved=await moveEmbedded(snapshot)
      const document=applyMoved(snapshot,moved)
      for(const m of mediaOf(document))if(m.storagePath)m.dataUrl=''
      const data=await api<{revision:number}>({action:'save',snapshot:document,revision:this.revision})
      this.revision=data.revision
      if(moved.size)this._snapshot.set(applyMoved(this._snapshot(),moved))
    }).catch(e=>{this._lastSaveError.set(e.message||'Error de conexión');this.sessionLost(e)}).finally(()=>this.pending.update(n=>n-1))
    return {ok:true}
  }

  private hydrate(): void {
    const result = this.adapter.load();
    if (result.ok && result.data) {
      this._snapshot.set({
        version: result.data.version ?? 1,
        settings: { ...DEFAULT_SETTINGS, ...result.data.settings },
        invitations: result.data.invitations ?? [],
        themePresets: result.data.themePresets?.length ? result.data.themePresets : createInitialSnapshot().themePresets,
        memories: result.data.memories ?? [],
      });
    } else {
      const initial = createInitialSnapshot();
      this._snapshot.set(initial);
      this.persist(initial);
    }

    // El bloqueo local antiguo no protegía los datos. El único acceso es el del servidor.
    delete (this._snapshot().settings as { creatorPasscode?: string }).creatorPasscode;
  }

  private persist(next: LumaStoreSnapshot): { ok: boolean; error?: string } {
    if(cloud)return this.push(next)
    const res = this.adapter.save(next);
    if (!res.ok) {
      this._lastSaveError.set(res.error ?? 'Error al guardar.');
      return { ok: false, error: res.error };
    }
    this._lastSaveError.set(null);
    this._snapshot.set(next);
    void this.prepareLinks();
    return { ok: true };
  }

  showToast(text: string, tone: 'success' | 'info' | 'error' = 'success'): void {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this._toast.set({ id: generateId('toast'), text, tone });
    this.toastTimer = setTimeout(() => this._toast.set(null), 3200);
  }

  dismissToast(): void {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this._toast.set(null);
  }

  // --- Queries ---
  getInvitationById(id: string): Invitation | undefined {
    return this.invitations().find((i) => i.id === id);
  }

  getInvitationByToken(token: string): TokenLookupResult {
    const cleaned = (token || '').trim();
    if (!cleaned) return { state: 'NOT_FOUND' };
    const inv = this.invitations().find((i) => i.link.token === cleaned);
    if (!inv) return { state: 'NOT_FOUND' };
    if (inv.link.revokedAt) return { state: 'REVOKED' };
    if (!inv.link.active) return { state: 'DISABLED' };
    if (inv.link.expiresAt && new Date(inv.link.expiresAt).getTime() < Date.now()) {
      return { state: 'EXPIRED' };
    }
    return { state: 'VALID', invitation: inv };
  }

  /** Sin nube, el enlace lleva la invitación dentro y funciona en cualquier teléfono. */
  buildShareUrl(token: string): string {
    const inv = this.invitations().find((i) => i.link.token === token);
    const code = cloud ? '' : inv && this.links().get(inv);
    return code === undefined ? '' : `${location.origin}/i/${token}${code && '#' + code}`;
  }
  canShare(id: string): boolean {
    const inv = this.getInvitationById(id);
    if (!inv?.link.active || inv.link.revokedAt) return false;
    return cloud ? this.crossDeviceReady() : this.links().has(inv);
  }
  private readonly links = signal(new Map<Invitation, string>());
  private async prepareLinks(): Promise<void> {
    if (typeof CompressionStream === 'undefined') return;
    const known = this.links();
    const list = this.invitations();
    const entries = await Promise.all(
      list.map(async (inv) => [inv, known.get(inv) ?? (await encodeInvitation(inv).catch(() => ''))] as const),
    );
    // Si hubo otro cambio mientras tanto, esa llamada publicará los enlaces vigentes.
    if (list === this.invitations()) this.links.set(new Map(entries.filter(([, code]) => code)));
  }
  /** Invitación recibida dentro de un enlace. */
  readonly received = signal<Invitation | null>(null);
  async openPortable(code: string, token: string): Promise<Invitation> {
    this.received.set(null);
    const inv = await decodeInvitation(code, token);
    this.received.set(inv);
    return inv;
  }
  private replyByWhatsApp(inv: Invitation, r: { choice: ResponseChoice; proposedTime?: string; proposedDate?: string; comment?: string }): void {
    const text = [
      `Mi respuesta a "${inv.title}": ${RESPONSE_LABELS[r.choice]}`,
      r.proposedTime && 'Hora que propongo: ' + r.proposedTime,
      r.proposedDate && 'Día que propongo: ' + r.proposedDate.split('-').reverse().join('/'),
      r.comment?.trim(),
    ];
    const url = buildWhatsAppUrl(text.filter(Boolean).join('\n'));
    const tab = window.open(url, '_blank');
    if (tab) tab.opener = null;
    else location.href = url;
  }

  // --- Invitation CRUD ---
  saveInvitation(inv: Invitation, historyLabel?: string): { ok: boolean; error?: string; invitation: Invitation } {
    const now = new Date().toISOString();
    const existing = this.getInvitationById(inv.id);
    const updated: Invitation = {
      ...inv,
      updatedAt: now,
      history: historyLabel
        ? [
            {
              id: generateId('hist'),
              timestamp: now,
              label: historyLabel,
            },
            ...(inv.history ?? []),
          ]
        : inv.history ?? [],
    };

    const current = this._snapshot();
    const invitations = existing
      ? current.invitations.map((item) => (item.id === updated.id ? updated : item))
      : [updated, ...current.invitations];

    const res = this.persist({ ...current, invitations });
    return { ...res, invitation: updated };
  }

  duplicateInvitation(id: string): Invitation | null {
    const orig = this.getInvitationById(id);
    if (!orig) return null;
    const now = new Date().toISOString();
    const clone: Invitation = {
      ...JSON.parse(JSON.stringify(orig)),
      id: generateId('inv'),
      title: `${orig.title} (copia)`,
      status: 'DRAFT' as InvitationStatus,
      link: {
        token: generatePrivateToken(),
        active: true,
        revokedAt: null,
        expiresAt: null,
        createdAt: now,
      },
      responses: [],
      history: [
        {
          id: generateId('hist'),
          timestamp: now,
          label: `Duplicada desde "${orig.title}"`,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    const res = this.saveInvitation(clone);
    if (res.ok) this.showToast('Invitación duplicada con enlace nuevo.');
    return res.ok ? res.invitation : null;
  }

  deleteInvitation(id: string): boolean {
    const current = this._snapshot();
    const res = this.persist({
      ...current,
      invitations: current.invitations.filter((i) => i.id !== id),
    });
    if (res.ok) this.showToast('Invitación eliminada.', 'info');
    return res.ok;
  }

  updateStatus(id: string, status: InvitationStatus, label?: string): boolean {
    const inv = this.getInvitationById(id);
    if (!inv) return false;
    const res = this.saveInvitation({ ...inv, status }, label ?? `Estado actualizado a ${status}`);
    return res.ok;
  }

  rescheduleInvitation(id: string, eventDate: string, startTime: string, venueName?: string): boolean {
    const inv = this.getInvitationById(id);
    if (!inv) return false;
    const res = this.saveInvitation(
      {
        ...inv,
        eventDate,
        startTime,
        venueName: venueName !== undefined ? venueName : inv.venueName,
        status: 'RESCHEDULED',
      },
      `Plan reprogramado para ${eventDate}${startTime ? ' · ' + startTime : ''}`
    );
    if (res.ok) this.showToast('Fecha actualizada.');
    return res.ok;
  }

  // --- Link controls ---
  revokeLink(id: string): boolean {
    const inv = this.getInvitationById(id);
    if (!inv) return false;
    const res = this.saveInvitation(
      {
        ...inv,
        link: { ...inv.link, active: false, revokedAt: new Date().toISOString() },
      },
      'Enlace privado revocado'
    );
    if (res.ok) this.showToast('Enlace revocado.', 'info');
    return res.ok;
  }

  regenerateLink(id: string): string | null {
    const inv = this.getInvitationById(id);
    if (!inv) return null;
    const token = generatePrivateToken();
    const res = this.saveInvitation(
      {
        ...inv,
        link: {
          token,
          active: true,
          revokedAt: null,
          expiresAt: inv.link.expiresAt ?? null,
          createdAt: new Date().toISOString(),
        },
      },
      'Enlace privado regenerado'
    );
    if (res.ok) {
      this.showToast('Enlace regenerado. El anterior dejó de funcionar.');
      return token;
    }
    return null;
  }

  toggleLinkActive(id: string): boolean {
    const inv = this.getInvitationById(id);
    if (!inv) return false;
    const nextActive = !inv.link.active;
    const res = this.saveInvitation(
      {
        ...inv,
        link: {
          ...inv.link,
          active: nextActive,
          revokedAt: nextActive ? null : inv.link.revokedAt,
        },
      },
      nextActive ? 'Enlace reactivado' : 'Enlace desactivado temporalmente'
    );
    if (res.ok) this.showToast(nextActive ? 'Enlace reactivado.' : 'Enlace pausado.', 'info');
    return res.ok;
  }

  setLinkExpiry(id: string, expiresAt: string | null): boolean {
    const inv = this.getInvitationById(id);
    if (!inv) return false;
    const res = this.saveInvitation(
      {
        ...inv,
        link: { ...inv.link, expiresAt },
      },
      expiresAt ? `Expiración fijada para ${expiresAt.slice(0, 10)}` : 'Expiración eliminada'
    );
    return res.ok;
  }

  // --- Guest response (with idempotency protection) ---
  async submitResponse(payload: {
    invitationId: string;
    token: string;
    idempotencyKey: string;
    choice: ResponseChoice;
    proposedTime?: string;
    proposedDate?: string;
    comment?: string;
    responderName?: string;
  }): Promise<{ ok: boolean; duplicate?: boolean; error?: string; response?: InvitationResponse }> {
    if(cloud){
      try{return await api<{ok:boolean}>({action:'respond',...payload})}
      catch{return {ok:false,error:'No se guardó. Verifica tu conexión y el enlace e inténtalo de nuevo.'}}
    }
    const received = this.received();
    if (received?.id === payload.invitationId) {
      this.replyByWhatsApp(received, payload);
      return { ok: true };
    }
    const lookup = this.getInvitationByToken(payload.token);
    if (lookup.state !== 'VALID' || !lookup.invitation || lookup.invitation.id !== payload.invitationId) {
      return { ok: false, error: 'Este enlace ya no está activo para recibir respuestas.' };
    }
    if (
      this._submittedKeys.has(payload.idempotencyKey) ||
      lookup.invitation.responses.some((r) => r.idempotencyKey === payload.idempotencyKey)
    ) {
      return { ok: true, duplicate: true };
    }

    const now = new Date().toISOString();
    const response: InvitationResponse = {
      id: generateId('resp'),
      invitationId: payload.invitationId,
      idempotencyKey: payload.idempotencyKey,
      choice: payload.choice,
      proposedTime: payload.proposedTime?.trim() || undefined,
      proposedDate: payload.proposedDate?.trim() || undefined,
      comment: payload.comment?.trim() || undefined,
      responderName: payload.responderName?.trim() || undefined,
      respondedAt: now,
    };

    let nextStatus: InvitationStatus = lookup.invitation.status;
    let label = 'Nueva respuesta recibida';
    if (payload.choice === 'ACCEPT') {
      nextStatus = 'CONFIRMED';
      label = 'Invitación confirmada (¡De una!)';
    } else if (payload.choice === 'CHANGE_TIME') {
      nextStatus = 'CHANGE_REQUESTED';
      label = `Solicitud de cambio de hora${response.proposedTime ? ': ' + response.proposedTime : ''}`;
    } else if (payload.choice === 'CHANGE_DAY') {
      nextStatus = 'CHANGE_REQUESTED';
      label = `Solicitud de otro día${response.proposedDate ? ': ' + response.proposedDate : ''}`;
    } else if (payload.choice === 'DECLINE') {
      nextStatus = 'DECLINED';
      label = 'Respuesta recibida: esta vez no puede';
    }

    const updated: Invitation = {
      ...lookup.invitation,
      status: nextStatus,
      responses: [response, ...lookup.invitation.responses],
      history: [
        { id: generateId('hist'), timestamp: now, label, detail: response.comment },
        ...lookup.invitation.history,
      ],
      updatedAt: now,
    };

    const current = this._snapshot();
    const res = this.persist({
      ...current,
      invitations: current.invitations.map((i) => (i.id === updated.id ? updated : i)),
    });

    if (!res.ok) {
      return { ok: false, error: res.error ?? 'No se pudo guardar tu respuesta. Inténtalo de nuevo.' };
    }
    this._submittedKeys.add(payload.idempotencyKey);
    return { ok: true, response };
  }

  // --- Theme presets ---
  saveThemePreset(name: string, description: string, theme: InvitationTheme): boolean {
    const current = this._snapshot();
    const preset: ThemePreset = {
      id: generateId('preset'),
      name: name.trim() || 'Tema personalizado',
      description: description.trim() || 'Paleta guardada desde el editor visual.',
      theme: { ...theme },
      isBuiltin: false,
    };
    const res = this.persist({ ...current, themePresets: [preset, ...current.themePresets] });
    if (res.ok) this.showToast(`Tema "${preset.name}" guardado.`);
    return res.ok;
  }

  duplicateThemePreset(id: string): boolean {
    const found = this.themePresets().find((p) => p.id === id);
    if (!found) return false;
    return this.saveThemePreset(`${found.name} (copia)`, found.description, found.theme);
  }

  deleteThemePreset(id: string): boolean {
    const current = this._snapshot();
    const res = this.persist({
      ...current,
      themePresets: current.themePresets.filter((p) => p.id !== id || p.isBuiltin),
    });
    if (res.ok) this.showToast('Tema eliminado.', 'info');
    return res.ok;
  }

  // --- Memories ---
  addMemory(item: Omit<MemoryItem, 'id' | 'createdAt'>): boolean {
    const current = this._snapshot();
    const memory: MemoryItem = {
      ...item,
      id: generateId('mem'),
      createdAt: new Date().toISOString(),
    };
    const res = this.persist({ ...current, memories: [memory, ...current.memories] });
    if (res.ok) this.showToast('Momento guardado en tu diario.');
    return res.ok;
  }

  deleteMemory(id: string): boolean {
    const current = this._snapshot();
    const res = this.persist({
      ...current,
      memories: current.memories.filter((m) => m.id !== id),
    });
    if (res.ok) this.showToast('Momento eliminado.', 'info');
    return res.ok;
  }

  // --- Settings & Backup ---
  updateSettings(partial: Partial<LumaSettings>): boolean {
    const current = this._snapshot();
    const settings = { ...current.settings, ...partial };
    const res = this.persist({ ...current, settings });
    if (res.ok) {
      this.showToast('Configuración guardada.');
    }
    return res.ok;
  }

  /** Respaldo portátil: descarga las fotos privadas y las incluye en el archivo. */
  async exportBackupJson(): Promise<{ json: string; missing: number }> {
    const copy = structuredClone(this._snapshot());
    const missing = await embedPhotos(copy);
    return { json: JSON.stringify(copy, null, 2), missing };
  }

  importBackupJson(raw: string): { ok: boolean; error?: string } {
    try {
      const parsed = JSON.parse(raw) as LumaStoreSnapshot;
      if (!parsed || !Array.isArray(parsed.invitations) || !parsed.settings) {
        return { ok: false, error: 'El archivo no tiene el formato de respaldo de LUMA.' };
      }
      const res = this.persist(parsed);
      if (res.ok) this.showToast('Respaldo importado correctamente.');
      return res;
    } catch {
      return { ok: false, error: 'JSON inválido.' };
    }
  }

  resetDemoData(): void {
    if(cloud)return;
    this.adapter.clear();
    const fresh = createInitialSnapshot();
    this.persist(fresh);
    this._submittedKeys.clear();
    this.showToast('Datos iniciales restaurados.', 'info');
  }
}
