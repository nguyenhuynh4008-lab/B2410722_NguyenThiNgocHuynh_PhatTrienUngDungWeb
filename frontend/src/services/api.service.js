// Thư viện này giúp JavaScript gửi các yêu cầu như GET, POST, PUT, DELETE đến backend.
import axios from 'axios'

// Tạo đối tượng dùng chung để gửi yêu cầu đến backend.
const api = axios.create({
  // Các đường dẫn gọi API sẽ bắt đầu bằng /api.
  baseURL: '/api',

  // Dừng chờ nếu yêu cầu vượt quá 10 giây.
  timeout: 10000,
})

export default api
