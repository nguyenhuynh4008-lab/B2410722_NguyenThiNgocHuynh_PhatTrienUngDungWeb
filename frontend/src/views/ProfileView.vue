<script setup>
import { onMounted, reactive, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import AuthService from '@/services/auth.service'
import { useAuthStore } from '@/stores/auth'

// lấy router để chuyển trang
const router = useRouter()
// cho phép truy cập kho đăng nhập dùng chung
const auth = useAuthStore()

// Thông tin độc giả đã lấy từ backend.
const profile = ref(null)

// Các trường được phép chỉnh sửa.
const form = reactive({
  HoLot: '',
  Ten: '',
  NgaySinh: '',
  Phai: '',
  DiaChi: '',
  DienThoai: '',
})

// Trạng thái và thông báo.
const loading = ref(true)
const saving = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

// Đưa dữ liệu nhận từ backend vào biểu mẫu.
function fillForm(docGia) {
  form.HoLot = docGia.HoLot || ''
  form.Ten = docGia.Ten || ''
  form.NgaySinh = (docGia.NgaySinh || '').slice(0, 10)
  form.Phai = docGia.Phai || ''
  form.DiaChi = docGia.DiaChi || ''
  form.DienThoai = docGia.DienThoai || ''
}

// Xử lý lỗi khi gọi API cần đăng nhập.
// fallbackMessage: câu thông báo dự phòng khi backend không trả thông báo.
function handleError(error, fallbackMessage) {
  const status = error.response?.status

  // 401: chưa được xác thực, chẳng hạn token sai hoặc hết hạn.
  // 403: bị từ chối truy cập, chẳng hạn tài khoản bị khóa.
  if (status === 401 || status === 403) {
    // Xóa phiên không còn sử dụng được và mở trang đăng nhập.
    auth.logout()
    router.replace({ name: 'dangnhap' })
    return
  }

  errorMessage.value = error.response?.data?.message || fallbackMessage
}

// Lấy thông tin mới nhất của độc giả.
async function loadProfile() {
  loading.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const docGia = await AuthService.getMe(auth.token)

    profile.value = docGia
    fillForm(docGia)

    // Đồng bộ thông tin cho thanh đầu trang.
    auth.docGia = docGia
    auth.sessionError = ''
  } catch (error) {
    handleError(error, 'Không thể tải thông tin cá nhân. Vui lòng thử lại.')
  } finally {
    loading.value = false
  }
}

// Gửi các thông tin được phép thay đổi.
async function saveProfile() {
  saving.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const data = await AuthService.updateMe(auth.token, {
      HoLot: form.HoLot,
      Ten: form.Ten,
      NgaySinh: form.NgaySinh,
      Phai: form.Phai,
      DiaChi: form.DiaChi,
      DienThoai: form.DienThoai,
    })

    // Nhận thông tin sau khi backend cập nhật.
    // Dấu ?? nghĩa là: nếu bên trái là null hoặc undefined thì dùng bên phải.
    const docGia = data.docgia ?? data

    profile.value = docGia
    fillForm(docGia)

    // Tên trên thanh đầu trang thay đổi theo thông tin mới.
    auth.docGia = docGia

    successMessage.value = data.message || 'Đã cập nhật thông tin cá nhân.'
  } catch (error) {
    handleError(error, 'Không thể cập nhật thông tin. Vui lòng thử lại.')
  } finally {
    saving.value = false
  }
}

onMounted(loadProfile)
</script>

<template>
  <section class="mx-auto profile-page">
    <h1 class="h3 mb-4">Thông tin cá nhân</h1>

    <p v-if="loading">Đang tải thông tin cá nhân...</p>

    <div v-if="errorMessage" class="alert alert-danger" role="alert">
      <p class="mb-0">{{ errorMessage }}</p>

      <!-- Chỉ hiện nút khi chưa có thông tin độc giả -->
      <button
        v-if="!profile"
        type="button"
        class="btn btn-outline-danger mt-2"
        :disabled="loading"
        @click="loadProfile"
      >
        Thử lại
      </button>
    </div>

    <div v-if="successMessage" class="alert alert-success" role="status">
      {{ successMessage }}
    </div>

    <!-- Chỉ hiện biểu mẫu khi có dữ liệu -->
    <div v-if="!loading && profile" class="card shadow-sm">
      <div class="card-body p-4">
        <form @submit.prevent="saveProfile">
          <!-- :disabled="saving" khiến cả nhóm bị khóa khi saving là true, tránh sửa hoặc bấm lưu liên tục trong lúc đang gửi. -->
          <fieldset :disabled="saving">
            <div class="row g-3">
              <!-- Hai trường chỉ được xem. -->
              <div class="col-md-6">
                <label for="profile-code" class="form-label"> Mã độc giả </label>
                <input
                  id="profile-code"
                  :value="profile.MaDocGia"
                  type="text"
                  class="form-control bg-light"
                  readonly
                />
              </div>

              <div class="col-md-6">
                <label for="profile-email" class="form-label"> Email </label>
                <input
                  id="profile-email"
                  :value="profile.Email"
                  type="email"
                  class="form-control bg-light"
                  readonly
                />
              </div>

              <div class="col-md-6">
                <label for="profile-holot" class="form-label"> Họ lót </label>
                <input
                  id="profile-holot"
                  v-model="form.HoLot"
                  type="text"
                  class="form-control"
                  autocomplete="family-name"
                  required
                />
              </div>

              <div class="col-md-6">
                <label for="profile-ten" class="form-label"> Tên </label>
                <input
                  id="profile-ten"
                  v-model="form.Ten"
                  type="text"
                  class="form-control"
                  autocomplete="given-name"
                  required
                />
              </div>

              <div class="col-md-6">
                <label for="profile-birth" class="form-label"> Ngày sinh </label>
                <input
                  id="profile-birth"
                  v-model="form.NgaySinh"
                  type="date"
                  class="form-control"
                  autocomplete="bday"
                  required
                />
              </div>

              <div class="col-md-6">
                <label for="profile-phai" class="form-label"> Phái </label>
                <select id="profile-phai" v-model="form.Phai" class="form-select" required>
                  <option value="" disabled>Chọn phái</option>
                  <option value="Nam">Nam</option>
                  <option value="Nữ">Nữ</option>
                </select>
              </div>

              <div class="col-12">
                <label for="profile-address" class="form-label"> Địa chỉ </label>
                <input
                  id="profile-address"
                  v-model="form.DiaChi"
                  type="text"
                  class="form-control"
                  autocomplete="street-address"
                  required
                />
              </div>

              <div class="col-12">
                <label for="profile-phone" class="form-label"> Điện thoại </label>
                <input
                  id="profile-phone"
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

              <div class="col-12">
                <div class="col-12 d-flex flex-wrap gap-2">
                  <button type="submit" class="btn btn-success">
                    {{ saving ? 'Đang lưu...' : 'Lưu thay đổi' }}
                  </button>

                  <RouterLink
                    v-if="!saving"
                    :to="{ name: 'doimatkhau' }"
                    class="btn btn-outline-success"
                  >
                    <i class="bi bi-key me-1"></i>
                    Đổi mật khẩu
                  </RouterLink>
                </div>
              </div>
            </div>
          </fieldset>
        </form>
      </div>
    </div>
  </section>
</template>

<style scoped>
.profile-page {
  max-width: 760px;
}
</style>
