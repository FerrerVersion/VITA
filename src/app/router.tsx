import { lazy } from 'react';
import { createBrowserRouter } from 'react-router';
import { AppShell } from '@/components/layout/AppShell';
import { RouteError } from './RouteError';

const p = <T extends { default: React.ComponentType }>(f: () => Promise<T>) => {
  const C = lazy(f);
  return <C />;
};

export const router = createBrowserRouter([
  { path: '/bienvenida', element: p(() => import('@/features/onboarding/OnboardingPage')), errorElement: <RouteError /> },
  {
    path: '/',
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: p(() => import('@/features/dashboard/DashboardPage')) },
      { path: 'tareas', element: p(() => import('@/features/tasks/TasksPage')) },
      { path: 'compra', element: p(() => import('@/features/shopping/ShoppingListsPage')) },
      { path: 'compra/:id', element: p(() => import('@/features/shopping/ShoppingListPage')) },
      { path: 'calendario', element: p(() => import('@/features/calendar/CalendarPage')) },
      { path: 'notas', element: p(() => import('@/features/notes/NotesPage')) },
      { path: 'fechas', element: p(() => import('@/features/important-dates/ImportantDatesPage')) },
      { path: 'planes', element: p(() => import('@/features/plans/PlansPage')) },
      { path: 'recuerdos', element: p(() => import('@/features/memories/MemoriesPage')) },
      { path: 'deseos', element: p(() => import('@/features/wishlist/WishlistPage')) },
      { path: 'personas', element: p(() => import('@/features/contacts/ContactsPage')) },
      { path: 'economia', element: p(() => import('@/features/finances/FinancesPage')) },
      { path: 'economia/cuentas/:id', element: p(() => import('@/features/finances/AccountDetailPage')) },
      { path: 'presupuestos', element: p(() => import('@/features/budgets/BudgetsPage')) },
      { path: 'objetivos', element: p(() => import('@/features/goals/GoalsPage')) },
      { path: 'objetivos/:id', element: p(() => import('@/features/goals/GoalDetailPage')) },
      { path: 'huchas', element: p(() => import('@/features/savings/SavingsPage')) },
      { path: 'huchas/:id', element: p(() => import('@/features/savings/SavingsDetailPage')) },
      { path: 'viajes', element: p(() => import('@/features/travel/TripsPage')) },
      { path: 'viajes/:id', element: p(() => import('@/features/travel/TripDetailPage')) },
      { path: 'destinos', element: p(() => import('@/features/destinations/DestinationsPage')) },
      { path: 'alimentacion', element: p(() => import('@/features/meals/MealsPage')) },
      { path: 'recetas', element: p(() => import('@/features/recipes/RecipesPage')) },
      { path: 'recetas/:id', element: p(() => import('@/features/recipes/RecipeDetailPage')) },
      { path: 'inventario', element: p(() => import('@/features/inventory/InventoryPage')) },
      { path: 'mantenimiento', element: p(() => import('@/features/maintenance/MaintenancePage')) },
      { path: 'mascotas', element: p(() => import('@/features/pets/PetsPage')) },
      { path: 'mascotas/:id', element: p(() => import('@/features/pets/PetDetailPage')) },
      { path: 'vehiculos', element: p(() => import('@/features/vehicles/VehiclesPage')) },
      { path: 'vehiculos/:id', element: p(() => import('@/features/vehicles/VehicleDetailPage')) },
      { path: 'documentos', element: p(() => import('@/features/documents/DocumentsPage')) },
      { path: 'estadisticas', element: p(() => import('@/features/statistics/StatisticsPage')) },
      { path: 'notificaciones', element: p(() => import('@/features/notifications/NotificationsPage')) },
      { path: 'perfil', element: p(() => import('@/features/profile/ProfilePage')) },
      { path: 'ajustes', element: p(() => import('@/features/settings/SettingsPage')) },
      { path: 'buscar', element: p(() => import('@/features/search/SearchPage')) },
      { path: 'mas', element: p(() => import('@/features/more/MorePage')) },
      { path: '*', element: p(() => import('./NotFound')) },
    ],
  },
], {
  // En GitHub Pages la app vive en /VITA/; en local, en la raíz.
  basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/',
});
