import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { db } from '@/database/db';
import { EntityForm } from '@/components/shared/EntityForm';
import { tripDef } from '@/features/travel/def';
import { expenseDef } from '@/features/finances/def';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('EntityForm', () => {
  it('guarda un viaje con campos de lista vacíos (participantes) y presupuesto en céntimos', async () => {
    let saved = '';
    render(<EntityForm def={tripDef} onSaved={(id) => (saved = id)} />);
    await userEvent.type(screen.getByLabelText(/Nombre del viaje/), 'Lisboa');
    await userEvent.type(screen.getByLabelText(/Presupuesto/), '600,50');
    await userEvent.click(screen.getByRole('button', { name: 'Crear' }));
    await waitFor(() => expect(saved).not.toBe(''));
    const trip = await db.trips.get(saved);
    expect(trip?.name).toBe('Lisboa');
    expect(trip?.budget).toBe(60050);
    expect(trip?.status).toBe('planning');
  });

  it('no guarda si falta un campo obligatorio', async () => {
    render(<EntityForm def={expenseDef} />);
    await userEvent.type(screen.getByLabelText(/Concepto/), 'Sin importe');
    await userEvent.click(screen.getByRole('button', { name: 'Crear' }));
    await waitFor(() => expect(screen.getAllByText(/importe/i).length).toBeGreaterThan(0));
    expect(await db.transactions.count()).toBe(0);
  });
});
