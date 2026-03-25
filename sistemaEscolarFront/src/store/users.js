import { defineStore } from 'pinia'
import { api } from '@/api/axios'
import { useAuthStore } from './auth'

export const useUsersStore = defineStore('users', {
  state: () => ({
    users: [],
    loading: false,
    error: null,
    roleFilter: null
  }),
  actions: {
    async fetchUsers(roleFilter = null) {
      this.loading = true
      try {
        const { data } = await api.get('/users')
        // Armazenar filtro para uso posterior
        this.roleFilter = roleFilter
        // Filtrar usuários por role se especificado (redundante com backend, mas garante consistência)
        this.users = roleFilter ? data.filter(user => user.role === roleFilter) : data
      } catch (err) {
        this.error = err.message
      } finally {
        this.loading = false
      }
    },
    async createUser(payload) {
      await api.post('/users/register', payload)
      // Refetch com o filtro atual
      const roleFilter = this.roleFilter
      await this.fetchUsers(roleFilter)
    },
    async updateUser(id, payload) {
      await api.put(`/users/${id}`, payload)
      // Refetch com o filtro atual
      const roleFilter = this.roleFilter
      await this.fetchUsers(roleFilter)
    },
    async deleteUser(id) {
      await api.delete(`/users/${id}`)
      // Refetch com o filtro atual
      const roleFilter = this.roleFilter
      await this.fetchUsers(roleFilter)
    }
  }
})
