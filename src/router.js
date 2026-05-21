import { createRouter, createWebHistory } from 'vue-router';
import Search from './views/Search.vue';
import History from './views/History.vue';

const routes = [
  { path: '/', component: Search },
  { path: '/history', component: History },
];

export default createRouter({
  history: createWebHistory(),
  routes,
});