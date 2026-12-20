import { get, post } from './client.js';

export const login = (body) => post('/auth/login', body, { anonymous: true });
export const register = (body) =>
  post('/auth/register', body, { anonymous: true });
export const logout = () => post('/auth/logout');
export const getMe = () => get('/users/me');
export const getDashboard = () => get('/dashboard');
