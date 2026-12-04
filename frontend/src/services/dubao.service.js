import api from './api.service'

export default {
  async predict(token, signal) {
    const response = await api.post(
      '/dubao/nhucau',
      {},
      {
        headers: { Authorization: `Bearer ${token}` },
        signal,
        timeout: 120000,
      },
    )
    return response.data
  },
}
