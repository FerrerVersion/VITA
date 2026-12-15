import type { EntityDef } from '@/components/shared/types';
import { INVENTORY_CATEGORIES, UNITS, toOptions } from '@/constants/options';

export const inventoryDef: EntityDef = {
  key: 'inventory',
  table: 'inventory',
  singular: 'artículo',
  newLabel: 'Nuevo artículo',
  defaults: () => ({ quantity: 1, unit: 'ud', category: 'Despensa' }),
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true, placeholder: 'Aceite de oliva' },
    { name: 'category', label: 'Categoría', type: 'category', scope: 'inventory', baseOptions: INVENTORY_CATEGORIES, required: true, half: true },
    { name: 'location', label: 'Ubicación', type: 'text', placeholder: 'Armario cocina', half: true },
    { name: 'quantity', label: 'Cantidad', type: 'number', min: 0, required: true, half: true },
    { name: 'unit', label: 'Unidad', type: 'select', options: toOptions(UNITS), half: true },
    { name: 'minQuantity', label: 'Cantidad mínima', type: 'number', min: 0, half: true, hint: 'Aviso de stock bajo' },
    { name: 'expiryDate', label: 'Caducidad', type: 'date', half: true },
    { name: 'purchaseDate', label: 'Fecha de compra', type: 'date', half: true, advanced: true },
    { name: 'price', label: 'Precio', type: 'money', half: true, advanced: true },
    { name: 'photoIds', label: 'Fotografía', type: 'photos', max: 1, advanced: true },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};
