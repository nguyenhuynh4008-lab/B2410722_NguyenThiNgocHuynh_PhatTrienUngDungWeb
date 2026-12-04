import api from './api.service'

class NhanVienService {
  // Lấy danh sách hoặc tìm kiếm nhân viên.
  async getAll(token, keyword = '') {
    const response = await api.get('/nhanvien', {
      params: {
        keyword: keyword.trim(),
      },
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }

  // Xem thông tin một nhân viên.
  async getByCode(token, msnv) {
    const response = await api.get(`/nhanvien/${encodeURIComponent(msnv)}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }

  // Tạo tài khoản nhân viên.
  async create(token, data) {
    const response = await api.post('/nhanvien', data, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }

  // Sửa hồ sơ nhân viên.
  async update(token, msnv, data) {
    const response = await api.put(`/nhanvien/${encodeURIComponent(msnv)}`, data, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }

  // Khóa hoặc mở khóa nhân viên.
  async updateStatus(token, msnv, status) {
    const response = await api.put(
      `/nhanvien/${encodeURIComponent(msnv)}/trangthai`,
      {
        TrangThai: status,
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

export default new NhanVienService()
