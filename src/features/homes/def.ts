import { createElement } from 'react';
import { RoomSelect } from './RoomSelect';
import type { EntityDef } from '@/components/shared/types';
import { db } from '@/database/db';
import { updateRecord } from '@/database/repositories/base';
import { syncLinkedExpense } from '@/services/linkedExpense';
import { todayISO } from '@/utils/dates';

export const HOME_TYPES = [
  { value: 'owned', label: 'En propiedad' }, { value: 'rented', label: 'De alquiler' }, { value: 'second', label: 'Segunda residencia' }, { value: 'family', label: 'Familiar' }, { value: 'other', label: 'Otra' },
];
export const ROOM_KINDS = ['Salón', 'Cocina', 'Dormitorio', 'Baño', 'Terraza', 'Garaje', 'Trastero', 'Despacho', 'Comedor', 'Pasillo', 'Lavadero', 'Jardín', 'Otra'];
export const BILL_KINDS = [
  { value: 'rent', label: 'Alquiler', unit: '' }, { value: 'mortgage', label: 'Hipoteca', unit: '' }, { value: 'electricity', label: 'Luz', unit: 'kWh' }, { value: 'water', label: 'Agua', unit: 'm³' },
  { value: 'gas', label: 'Gas', unit: 'kWh' }, { value: 'internet', label: 'Internet', unit: '' }, { value: 'community', label: 'Comunidad', unit: '' }, { value: 'insurance', label: 'Seguro', unit: '' },
  { value: 'taxes', label: 'Impuestos', unit: '' }, { value: 'repairs', label: 'Reparaciones', unit: '' }, { value: 'cleaning', label: 'Limpieza', unit: '' }, { value: 'other', label: 'Otros', unit: '' },
];
export const BILL_COLORS: Record<string, string> = { rent: '#5F7FB5', mortgage: '#4F6A9E', electricity: '#E5A94D', water: '#4F9BC7', gas: '#D0834F', internet: '#8298C5', community: '#7D8A99', insurance: '#6E9E7A', taxes: '#A07B5A', repairs: '#D65C5C', cleaning: '#36A269', other: '#A39E93' };
export const ITEM_KINDS = [{ value: 'appliance', label: 'Electrodoméstico' }, { value: 'furniture', label: 'Mueble' }, { value: 'other', label: 'Otro' }];

export const homeDef: EntityDef = {
  key: 'home', table: 'homes', singular: 'vivienda', newLabel: 'Nueva vivienda', defaults: () => ({ type: 'owned' }),
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true, placeholder: 'Piso de Madrid' },
    { name: 'type', label: 'Tipo', type: 'select', options: HOME_TYPES, required: true, half: true },
    { name: 'area', label: 'Superficie (m²)', type: 'number', min: 0, half: true },
    { name: 'address', label: 'Dirección', type: 'text' },
    { name: 'since', label: 'Desde', type: 'date', half: true },
    { name: 'value', label: 'Valor estimado', type: 'money', half: true, showIf: (v) => v.type === 'owned' || v.type === 'second', hint: 'Se suma al patrimonio' },
    { name: 'photoIds', label: 'Fotografías', type: 'photos', max: 8 },
    { name: 'holderIds', label: 'Titulares', type: 'contacts', advanced: true },
    { name: 'residentIds', label: 'Residentes', type: 'contacts', advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};

export const roomDef: EntityDef = {
  key: 'homeRoom', table: 'homeRooms', singular: 'estancia', newLabel: 'Nueva estancia', defaults: () => ({ kind: 'Salón' }),
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true, placeholder: 'Dormitorio principal' },
    { name: 'kind', label: 'Tipo', type: 'select', options: ROOM_KINDS.map((v) => ({ value: v, label: v })), half: true },
    { name: 'area', label: 'm²', type: 'number', min: 0, half: true },
    { name: 'photoIds', label: 'Fotografías', type: 'photos', max: 6, advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};

/** Al marcar una factura como pagada se crea (o actualiza) un único gasto vinculado; al volver a pendiente se elimina. */
async function afterBill(id: string) {
  const b = await db.homeBills.get(id);
  if (!b) return;
  const home = await db.homes.get(b.homeId);
  const label = BILL_KINDS.find((k) => k.value === b.kind)?.label ?? 'Factura';
  await syncLinkedExpense({ field: 'homeId', ownerId: b.homeId, sourceId: `bill:${b.id}`, amount: b.status === 'paid' ? b.amount : 0, title: `${label}${home ? ` · ${home.name}` : ''}`, date: b.date, category: 'Hogar', accountId: b.accountId });
  const tx = (await db.transactions.where('homeId').equals(b.homeId).toArray()).find((t) => t.sourceId === `bill:${b.id}`);
  if ((tx?.id ?? undefined) !== b.transactionId) await updateRecord('homeBills', b.id, { transactionId: tx?.id }, { log: false });
}

export const billDef: EntityDef = {
  key: 'homeBill', table: 'homeBills', singular: 'factura', newLabel: 'Nueva factura', defaults: () => ({ kind: 'electricity', date: todayISO(), status: 'pending' }),
  afterSave: afterBill,
  fields: [
    { name: 'kind', label: 'Tipo', type: 'select', options: BILL_KINDS, required: true, half: true },
    { name: 'amount', label: 'Importe', type: 'money', required: true, half: true },
    { name: 'date', label: 'Fecha de cargo', type: 'date', required: true, half: true },
    { name: 'status', label: 'Estado', type: 'select', options: [{ value: 'pending', label: 'Pendiente' }, { value: 'paid', label: 'Pagada' }], required: true, half: true, hint: 'Pagada = se registra el gasto en Economía' },
    { name: 'accountId', label: 'Cuenta', type: 'account', half: true },
    { name: 'provider', label: 'Proveedor', type: 'text', half: true },
    { name: 'periodFrom', label: 'Periodo desde', type: 'date', half: true, advanced: true },
    { name: 'periodTo', label: 'Periodo hasta', type: 'date', half: true, advanced: true },
    { name: 'consumption', label: 'Consumo', type: 'number', min: 0, half: true, advanced: true },
    { name: 'consumptionUnit', label: 'Unidad', type: 'select', options: ['kWh', 'm³', 'L', 'GB'].map((v) => ({ value: v, label: v })), half: true, advanced: true },
    { name: 'fileId', label: 'Factura (archivo)', type: 'file', advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};

export const homeItemDef: EntityDef = {
  key: 'homeItem', table: 'homeItems', singular: 'elemento', newLabel: 'Nuevo electrodoméstico o mueble', defaults: () => ({ kind: 'appliance' }),
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true, placeholder: 'Lavadora' },
    { name: 'kind', label: 'Tipo', type: 'select', options: ITEM_KINDS, half: true },
    { name: 'roomId', label: 'Estancia', type: 'custom', half: true, render: (v, set, values) => createElement(RoomSelect, { homeId: values.homeId as string, value: v as string | undefined, onChange: set }) },
    { name: 'brand', label: 'Marca', type: 'text', half: true },
    { name: 'model', label: 'Modelo', type: 'text', half: true },
    { name: 'purchaseDate', label: 'Fecha de compra', type: 'date', half: true },
    { name: 'price', label: 'Precio', type: 'money', half: true },
    { name: 'warrantyUntil', label: 'Garantía hasta', type: 'date', half: true },
    { name: 'serial', label: 'Nº de serie', type: 'text', half: true, advanced: true },
    { name: 'invoiceFileId', label: 'Factura', type: 'file', advanced: true },
    { name: 'manualFileId', label: 'Manual', type: 'file', advanced: true },
    { name: 'photoIds', label: 'Fotografías', type: 'photos', max: 4, advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};
