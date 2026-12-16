import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/database/db';
import { Select } from '@/components/ui/Field';

export function RoomSelect({ homeId, value, onChange }: { homeId?: string; value?: string; onChange: (v: string | undefined) => void }) {
  const rooms = useLiveQuery(() => (homeId ? db.homeRooms.where('homeId').equals(homeId).toArray() : []), [homeId]) ?? [];
  return <Select value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} placeholder="Sin estancia" options={rooms.map((r) => ({ value: r.id, label: r.name }))} />;
}
