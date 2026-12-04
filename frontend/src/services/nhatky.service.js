import api from './api.service'

class NhatKyService {
  async getAll(token, params) {
    const response = await api.get('/nhatky', {
      params,
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }
}

export default new NhatKyService()
