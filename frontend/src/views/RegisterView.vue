<script setup>
import { reactive, ref } from 'vue'
import AuthService from '@/services/auth.service'
import { RouterLink } from 'vue-router'

// Lưu thông tin người dùng nhập
// form là đối tượng chứa dữ liệu của biểu mẫu. Ban đầu các trường đều là chuỗi rỗng.
// reactive giúp Vue theo dõi các thuộc tính bên trong đối tượng này.
const form = reactive({
  HoLot: '',
  Ten: '',
  NgaySinh: '',
  Phai: '',
  DiaChi: '',
  DienThoai: '',
  Email: '',
  Password: '',
  ConfirmPassword: '',
})

// Cho biết có đang gửi yêu cầu đăng ký hay không: false: chưa gửi hoặc đã gửi xong.true: đang gửi và chờ backend trả lời.
const submitting = ref(false)
// thông báo thất bại.
const errorMessage = ref('')
// thông báo thành công
const successMessage = ref('')
// Ban đầu che nội dung của cả hai ô mật khẩu.
const showPassword = ref(false)
const showConfirmPassword = ref(false)

// Kiểm tra và gửi thông tin đăng ký.
async function register() {
  errorMessage.value = ''
  successMessage.value = ''

  // Kiểm tra mật khẩu xác nhận ngay trên giao diện.
  if (form.Password !== form.ConfirmPassword) {
    errorMessage.value = 'Mật khẩu xác nhận không khớp.'
    return
  }

  // Đồng bộ giới hạn mật khẩu với backend dùng bcrypt.
  if (new TextEncoder().encode(form.Password).length > 72) {
    errorMessage.value = 'Mật khẩu quá dài. Vui lòng dùng mật khẩu ngắn hơn.'
    return
  }

  submitting.value = true

  try {
    // Chỉ gửi các trường backend cần.
    const data = await AuthService.register({
      HoLot: form.HoLot,
      Ten: form.Ten,
      NgaySinh: form.NgaySinh,
      Phai: form.Phai,
      DiaChi: form.DiaChi,
      DienThoai: form.DienThoai,
      Email: form.Email,
      Password: form.Password,
    })

    successMessage.value = data.message || 'Đăng ký tài khoản thành công.'

    // Xóa mật khẩu khỏi biểu mẫu sau khi đăng ký.
    form.Password = ''
    form.ConfirmPassword = ''
    showPassword.value = false
    showConfirmPassword.value = false
  } catch (error) {
    errorMessage.value = error.response?.data?.message || 'Không thể đăng ký. Vui lòng thử lại.'
  } finally {
    // Dù thành công hay thất bại, kết thúc việc gửi và mở lại biểu mẫu.
    submitting.value = false
  }
}
</script>

<template>
  <section class="mx-auto register-page">
    <div class="card shadow-sm">
      <div class="card-body p-4">
        <h1 class="h3 text-center mb-4">Đăng ký tài khoản độc giả</h1>

        <!-- Thông báo từ quá trình đăng ký. -->
        <!-- Nếu errorMessage có nội dung, hiện hộp lỗi màu đỏ. -->
        <div v-if="errorMessage" class="alert alert-danger" role="alert">
          <!-- đưa nội dung biến ra giao diện. -->
          {{ errorMessage }}
        </div>

        <!-- thông báo thành công có màu xanh. -->
        <div v-if="successMessage" class="alert alert-success" role="status">
          {{ successMessage }}
        </div>

        <!-- .prevent: ngăn trình duyệt tải lại toàn bộ trang theo cách gửi form mặc định. -->
        <form @submit.prevent="register">
          <!-- Khóa các ô trong lúc đang gửi yêu cầu. -->
          <!-- Dấu : liên kết thuộc tính disabled với giá trị JavaScript: -->
          <!-- submitting là true → khóa các ô và nút. -->
          <!-- submitting là false → cho phép thao tác. -->
          <fieldset :disabled="submitting">
            <div class="row g-3">
              <div class="col-md-6">
                <label for="register-holot" class="form-label"> Họ lót </label>
                <input
                  id="register-holot"
                  v-model="form.HoLot"
                  type="text"
                  class="form-control"
                  autocomplete="family-name"
                  required
                />
              </div>

              <div class="col-md-6">
                <label for="register-ten" class="form-label"> Tên </label>
                <input
                  id="register-ten"
                  v-model="form.Ten"
                  type="text"
                  class="form-control"
                  autocomplete="given-name"
                  required
                />
              </div>

              <div class="col-md-6">
                <label for="register-ngaysinh" class="form-label"> Ngày sinh </label>
                <input
                  id="register-ngaysinh"
                  v-model="form.NgaySinh"
                  type="date"
                  class="form-control"
                  autocomplete="bday"
                  required
                />
              </div>

              <div class="col-md-6">
                <label for="register-phai" class="form-label"> Phái </label>
                <select id="register-phai" v-model="form.Phai" class="form-select" required>
                  <option value="" disabled>Chọn phái</option>
                  <option value="Nam">Nam</option>
                  <option value="Nữ">Nữ</option>
                </select>
              </div>

              <div class="col-12">
                <label for="register-diachi" class="form-label"> Địa chỉ </label>
                <input
                  id="register-diachi"
                  v-model="form.DiaChi"
                  type="text"
                  class="form-control"
                  autocomplete="street-address"
                  required
                />
              </div>

              <div class="col-md-6">
                <label for="register-phone" class="form-label"> Điện thoại </label>
                <input
                  id="register-phone"
                  v-model="form.DienThoai"
                  type="tel"
                  class="form-control"
                  autocomplete="tel"
                  pattern="0[0-9]{9}"
                  maxlength="10"
                  title="Nhập 10 chữ số, bắt đầu bằng số 0"
                  required
                />
              </div>

              <div class="col-md-6">
                <label for="register-email" class="form-label"> Email </label>
                <input
                  id="register-email"
                  v-model="form.Email"
                  type="email"
                  class="form-control"
                  autocomplete="email"
                  maxlength="254"
                  required
                />
              </div>

              <div class="col-md-6">
                <label for="register-password" class="form-label"> Mật khẩu </label>

                <div class="input-group">
                  <input
                    id="register-password"
                    v-model="form.Password"
                    :type="showPassword ? 'text' : 'password'"
                    class="form-control"
                    autocomplete="new-password"
                    minlength="8"
                    required
                  />

                  <button
                    type="button"
                    class="btn btn-outline-success"
                    :aria-label="showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'"
                    :aria-pressed="showPassword"
                    aria-controls="register-password"
                    @click="showPassword = !showPassword"
                  >
                    <i
                      :class="showPassword ? 'bi bi-eye-slash' : 'bi bi-eye'"
                      aria-hidden="true"
                    ></i>
                  </button>
                </div>

                <div class="form-text">Mật khẩu có ít nhất 8 ký tự.</div>
              </div>

              <div class="col-md-6">
                <label for="register-confirm" class="form-label"> Xác nhận mật khẩu </label>

                <div class="input-group">
                  <input
                    id="register-confirm"
                    v-model="form.ConfirmPassword"
                    :type="showConfirmPassword ? 'text' : 'password'"
                    class="form-control"
                    autocomplete="new-password"
                    minlength="8"
                    required
                  />

                  <button
                    type="button"
                    class="btn btn-outline-success"
                    :aria-label="
                      showConfirmPassword ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'
                    "
                    :aria-pressed="showConfirmPassword"
                    aria-controls="register-confirm"
                    @click="showConfirmPassword = !showConfirmPassword"
                  >
                    <i
                      :class="showConfirmPassword ? 'bi bi-eye-slash' : 'bi bi-eye'"
                      aria-hidden="true"
                    ></i>
                  </button>
                </div>
              </div>
              <div class="col-12">
                <button type="submit" class="btn btn-success w-100">
                  {{ submitting ? 'Đang đăng ký...' : 'Đăng ký' }}
                </button>
              </div>
            </div>
          </fieldset>
        </form>
        <p class="text-center mt-3 mb-0">
          Bạn đã có tài khoản?
          <RouterLink to="/dangnhap" class="text-success fw-semibold">
            Đăng nhập tại đây
          </RouterLink>
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* Giới hạn chiều rộng để biểu mẫu dễ đọc. */
.register-page {
  max-width: 760px;
}
</style>
