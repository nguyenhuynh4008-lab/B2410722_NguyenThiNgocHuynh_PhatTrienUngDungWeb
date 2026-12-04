import api from './api.service'

class SachService {
  // Lấy danh sách sách, có thể kèm từ khóa tìm kiếm.
  async getAll(keyword = '') {
    const response = await api.get('/sach', {
      params: {
        keyword: keyword.trim(),
      },
    })

    return response.data
  }

  // Lấy thông tin một đầu sách theo mã.
  async getByCode(maSach) {
    // Dấu backtick (`) cho phép chèn giá trị biến vào chuỗi thông qua ${}.
    // encodeURIComponent(maSach):hàm mã hóa một giá trị để có thể sử dụng an toàn trong URL.
    const response = await api.get(`/sach/${encodeURIComponent(maSach)}`)

    return response.data
  }

  // Nhân viên thêm sách.
  async create(token, data) {
    const response = await api.post('/sach', data, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }

  // Nhân viên cập nhật sách theo mã.
  async update(token, maSach, data) {
    const response = await api.put(`/sach/${encodeURIComponent(maSach)}`, data, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }

  // Quản lý xóa sách.
  async remove(token, maSach) {
    const response = await api.delete(`/sach/${encodeURIComponent(maSach)}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }
}

export default new SachService()
