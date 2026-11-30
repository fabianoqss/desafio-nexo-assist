import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { LoginPage } from '../features/auth/pages/login-page.tsx';
import { ChatPage } from '../features/chat/pages/chat-page.tsx';
import { ConsolePage } from '../features/console/pages/console-page.tsx';
import { ProfilePage } from '../features/profile/pages/profile-page.tsx';

export const appRoutes: RouteObject[] = [
  { path: '/', element: <Navigate to="/login" replace /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/chat', element: <ChatPage /> },
  { path: '/console', element: <ConsolePage /> },
  { path: '/perfil', element: <ProfilePage /> },
];

export function createAppRouter() {
  return createBrowserRouter(appRoutes);
}
