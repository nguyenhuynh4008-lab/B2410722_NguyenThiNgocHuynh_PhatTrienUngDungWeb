import api from './api.service'

class DocGiaService {
  // Lấy danh sách độc giả, có thể kèm từ khóa tìm kiếm.
  async getAll(token, keyword = '') {
    const response = await api.get('/docgia', {
      params: {
        keyword: keyword.trim(),
      },
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }

  // Lấy chi tiết một độc giả.
  async getByCode(token, maDocGia) {
    const response = await api.get(`/docgia/${encodeURIComponent(maDocGia)}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data.docgia ?? response.data
  }

  // Khóa hoặc mở khóa tài khoản.
  async updateStatus(token, maDocGia, trangThai) {
    const response = await api.put(
      `/docgia/${encodeURIComponent(maDocGia)}/trangthai`,
      {
        TrangThai: trangThai,
      },
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    )

    return response.data
  }
}

export default new DocGiaService()
