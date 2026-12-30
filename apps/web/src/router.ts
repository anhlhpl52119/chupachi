import type { Component } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';

import { session, sessionStartup } from '@/lib/api';

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean;
    title?: string;
    /** Omit for DefaultLayout, use false for no layout, or pass a component with a default slot. */
    layout?: Component | false;
  }
}

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      meta: { requiresAuth: true, title: 'Tổng quan' },
      component: () => import('@/views/HomeView.vue'),
    },
    {
      path: '/transactions',
      name: 'transactions',
      meta: { requiresAuth: true, title: 'Thu chi' },
      component: () => import('@/views/TransactionsView.vue'),
    },
    {
      path: '/ledgers',
      name: 'ledgers',
      meta: { requiresAuth: true, title: 'Sổ tài sản' },
      component: () => import('@/views/LedgersView.vue'),
    },
    {
      path: '/chat',
      name: 'chat',
      meta: { requiresAuth: true, title: 'Trợ lý' },
      component: () => import('@/views/ChatView.vue'),
    },
    {
      path: '/login',
      name: 'login',
      meta: { layout: false },
      component: () => import('@/views/LoginView.vue'),
    },
    { path: '/:pathMatch(.*)*', redirect: { name: 'home' } },
  ],
  scrollBehavior(to, _from, savedPosition) {
    return savedPosition ?? (to.hash ? { el: to.hash } : { top: 0 });
  },
});

router.beforeEach(async (to) => {
  await sessionStartup.restore();
  if (to.meta.requiresAuth && !session.isAuthenticated.value) return { name: 'login' };
  if (to.name === 'login' && session.isAuthenticated.value) return { name: 'home' };
});
