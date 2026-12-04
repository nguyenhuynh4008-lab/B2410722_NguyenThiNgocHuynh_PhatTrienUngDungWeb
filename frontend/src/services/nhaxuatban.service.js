import api from './api.service'

class NhaXuatBanService {
  // Lấy danh sách nhà xuất bản.
  async getAll() {
    const response = await api.get('/nhaxuatban')

    return response.data
  }

  // Nhân viên thêm nhà xuất bản.
  async create(token, data) {
    const response = await api.post('/nhaxuatban', data, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }

  // Nhân viên sửa thông tin nhà xuất bản.
  async update(token, maNXB, data) {
    const response = await api.put(`/nhaxuatban/${encodeURIComponent(maNXB)}`, data, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }

  // Nhân viên xóa nhà xuất bản.
  async remove(token, maNXB) {
    const response = await api.delete(`/nhaxuatban/${encodeURIComponent(maNXB)}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }
}

export default new NhaXuatBanService()
