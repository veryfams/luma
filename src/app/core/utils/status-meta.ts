import { InvitationStatus, PlanCategory, ResponseChoice, TemplateId } from '../models/luma.models';

export const STATUS_META: Record<InvitationStatus, { label: string; chipClass: string; color: string }> = {
  DRAFT: { label: 'Borrador', chipClass: 'luma-chip--draft', color: '#848e85' },
  CREATED: { label: 'Creada', chipClass: 'luma-chip--pending', color: '#FFB800' },
  SHARED: { label: 'Compartida', chipClass: 'luma-chip--change', color: '#25D5C4' },
  PENDING: { label: 'Pendiente', chipClass: 'luma-chip--pending', color: '#FFB800' },
  CONFIRMED: { label: 'Confirmada', chipClass: 'luma-chip--confirmed', color: '#75B84B' },
  CHANGE_REQUESTED: { label: 'Cambio pedido', chipClass: 'luma-chip--change', color: '#25D5C4' },
  RESCHEDULED: { label: 'Reprogramada', chipClass: 'luma-chip--change', color: '#25D5C4' },
  DECLINED: { label: 'No puede', chipClass: 'luma-chip--declined', color: '#D9483B' },
  COMPLETED: { label: 'Completada', chipClass: 'luma-chip--confirmed', color: '#133D32' },
  CANCELLED: { label: 'Cancelada', chipClass: 'luma-chip--cancelled', color: '#9E2A22' },
};

export const RESPONSE_LABELS: Record<ResponseChoice, string> = {
  ACCEPT: '¡De una!',
  CHANGE_TIME: 'Cambiar la hora',
  CHANGE_DAY: 'Mejor otro día',
  DECLINE: 'Esta vez no puedo',
};

export const TEMPLATE_CATALOG: Array<{
  id: TemplateId;
  name: string;
  tagline: string;
  status: 'READY' | 'NEXT';
  accent: string;
  bg: string;
}> = [
  {
    id: 'CINEMA',
    name: 'CINEMA',
    tagline: 'Apertura de girasol, póster inmersivo y boleto desgarable.',
    status: 'READY',
    accent: '#FFD43B',
    bg: '#0E1F1A',
  },
  {
    id: 'SUNFLOWER',
    name: 'SUNFLOWER',
    tagline: 'Luz cálida, naturaleza, hojas animadas y revelación editorial.',
    status: 'READY',
    accent: '#75B84B',
    bg: '#FFFDF3',
  },
  {
    id: 'COFFEE',
    name: 'COFFEE',
    tagline: 'Tonos tostados cálidos y estética editorial.',
    status: 'NEXT',
    accent: '#C57B3A',
    bg: '#FAF3E7',
  },
  {
    id: 'OUTDOOR',
    name: 'OUTDOOR',
    tagline: 'Parques, senderos y aire libre.',
    status: 'NEXT',
    accent: '#25D5C4',
    bg: '#EFFBF8',
  },
  {
    id: 'ADVENTURE',
    name: 'ADVENTURE',
    tagline: 'Escapadas, viajes y rutas nuevas.',
    status: 'NEXT',
    accent: '#FFB800',
    bg: '#133D32',
  },
  {
    id: 'SURPRISE',
    name: 'SURPRISE',
    tagline: 'Revelación progresiva pista por pista.',
    status: 'NEXT',
    accent: '#25D5C4',
    bg: '#162724',
  },
  {
    id: 'MINIMAL',
    name: 'MINIMAL',
    tagline: 'Sencilla, tipográfica y elegante.',
    status: 'NEXT',
    accent: '#133D32',
    bg: '#FFFDF3',
  },
];

export const PLAN_CATEGORIES: PlanCategory[] = [
  'Cine',
  'Parque',
  'Cafetería',
  'Picnic',
  'Viaje',
  'Concierto',
  'Sorpresa',
  'Otro',
];
