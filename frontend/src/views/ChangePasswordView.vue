<script setup>
import { reactive, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import AuthService from '@/services/auth.service'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const auth = useAuthStore()

// Thông tin trong biểu mẫu.
const form = reactive({
  CurrentPassword: '',
  NewPassword: '',
  ConfirmPassword: '',
})

// Mỗi ô có trạng thái hiện/ẩn riêng.
const showCurrent = ref(false)
const showNew = ref(false)
const showConfirm = ref(false)

// Trạng thái gửi và thông báo.
const submitting = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

// Xóa nội dung và che lại cả ba ô mật khẩu.
function clearPasswords() {
  form.CurrentPassword = ''
  form.NewPassword = ''
  form.ConfirmPassword = ''

  showCurrent.value = false
  showNew.value = false
  showConfirm.value = false
}

// Kiểm tra lại phiên khi API trả lỗi xác thực.
async function checkSession() {
  try {
    await AuthService.getMe(auth.token)
  } catch (error) {
    const status = error.response?.status

    // 401: Token hết hạn hoặc không hợp lệ
    // 403:Tài khoản bị khóa
    if (status === 401 || status === 403) {
      auth.logout()
      await router.replace({ name: 'dangnhap' })
    }
  }
}

// Kiểm tra và gửi yêu cầu đổi mật khẩu.
async function changePassword() {
  errorMessage.value = ''
  successMessage.value = ''

  if (form.NewPassword !== form.ConfirmPassword) {
    errorMessage.value = 'Mật khẩu xác nhận không khớp.'
    return
  }

  if (form.NewPassword === form.CurrentPassword) {
    errorMessage.value = 'Mật khẩu mới phải khác mật khẩu hiện tại.'
    return
  }

  if (new TextEncoder().encode(form.NewPassword).length > 72) {
    errorMessage.value = 'Mật khẩu quá dài. Vui lòng dùng mật khẩu ngắn hơn.'
    return
  }

  submitting.value = true

  try {
    const data = await AuthService.changePassword(auth.token, {
      CurrentPassword: form.CurrentPassword,
      NewPassword: form.NewPassword,
      ConfirmPassword: form.ConfirmPassword,
    })

    clearPasswords()

    successMessage.value = data.message || 'Đổi mật khẩu thành công.'
  } catch (error) {
    errorMessage.value =
      error.response?.data?.message || 'Không thể đổi mật khẩu. Vui lòng thử lại.'

    const status = error.response?.status

    if (status === 401 || status === 403) {
      // Kiểm tra phiên để phân biệt token không hợp lệ
      // với trường hợp nhập sai mật khẩu hiện tại.
      await checkSession()
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <section class="mx-auto password-page">
    <RouterLink :to="{ name: 'taikhoan' }" class="btn btn-outline-success mb-4">
      <i class="bi bi-arrow-left me-1"></i>
      Quay lại thông tin cá nhân
    </RouterLink>

    <div class="card shadow-sm">
      <div class="card-body p-4">
        <h1 class="h3 mb-4">Đổi mật khẩu</h1>

        <div v-if="errorMessage" class="alert alert-danger" role="alert">
          {{ errorMessage }}
        </div>

        <div v-if="successMessage" class="alert alert-success" role="status">
          {{ successMessage }}
        </div>

        <form @submit.prevent="changePassword">
          <fieldset :disabled="submitting">
            <!-- Mật khẩu hiện tại. -->
            <div class="mb-3">
              <label for="current-password" class="form-label"> Mật khẩu hiện tại </label>

              <div class="input-group">
                <input
                  id="current-password"
                  v-model="form.CurrentPassword"
                  :type="showCurrent ? 'text' : 'password'"
                  class="form-control"
                  autocomplete="current-password"
                  required
                />

                <button
                  type="button"
                  class="btn btn-outline-success"
                  :aria-label="showCurrent ? 'Ẩn mật khẩu hiện tại' : 'Hiện mật khẩu hiện tại'"
                  :aria-pressed="showCurrent"
                  aria-controls="current-password"
                  @click="showCurrent = !showCurrent"
                >
                  <i :class="showCurrent ? 'bi bi-eye-slash' : 'bi bi-eye'" aria-hidden="true"></i>
                </button>
              </div>
            </div>

            <!-- Mật khẩu mới. -->
            <div class="mb-3">
              <label for="new-password" class="form-label"> Mật khẩu mới </label>

              <div class="input-group">
                <input
                  id="new-password"
                  v-model="form.NewPassword"
                  :type="showNew ? 'text' : 'password'"
                  class="form-control"
                  autocomplete="new-password"
                  minlength="8"
                  required
                />

                <button
                  type="button"
                  class="btn btn-outline-success"
                  :aria-label="showNew ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'"
                  :aria-pressed="showNew"
                  aria-controls="new-password"
                  @click="showNew = !showNew"
                >
                  <i :class="showNew ? 'bi bi-eye-slash' : 'bi bi-eye'" aria-hidden="true"></i>
                </button>
              </div>

              <div class="form-text">Ít nhất 8 ký tự và khác mật khẩu hiện tại.</div>
            </div>

            <!-- Xác nhận mật khẩu mới. -->
            <div class="mb-4">
              <label for="confirm-password" class="form-label"> Xác nhận mật khẩu mới </label>

              <div class="input-group">
                <input
                  id="confirm-password"
                  v-model="form.ConfirmPassword"
                  :type="showConfirm ? 'text' : 'password'"
                  class="form-control"
                  autocomplete="new-password"
                  minlength="8"
                  required
                />

                <button
                  type="button"
                  class="btn btn-outline-success"
                  :aria-label="showConfirm ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'"
                  :aria-pressed="showConfirm"
                  aria-controls="confirm-password"
                  @click="showConfirm = !showConfirm"
                >
                  <i :class="showConfirm ? 'bi bi-eye-slash' : 'bi bi-eye'" aria-hidden="true"></i>
                </button>
              </div>
            </div>

            <button type="submit" class="btn btn-success w-100">
              {{ submitting ? 'Đang đổi mật khẩu...' : 'Đổi mật khẩu' }}
            </button>
          </fieldset>
        </form>
      </div>
    </div>
  </section>
</template>

<style scoped>
.password-page {
  max-width: 560px;
}
</style>
