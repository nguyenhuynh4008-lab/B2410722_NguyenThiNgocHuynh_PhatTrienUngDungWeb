<script setup>
import { reactive, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const auth = useAuthStore()

// Thông tin người dùng nhập.
const form = reactive({
  Email: '',
  Password: '',
})

// Trạng thái gửi và hiển thị mật khẩu.
const submitting = ref(false)
const showPassword = ref(false)
const errorMessage = ref('')

// Gửi yêu cầu đăng nhập.
async function login() {
  errorMessage.value = ''
  submitting.value = true

  try {
    await auth.login(form.Email, form.Password)

    // Xóa mật khẩu khỏi biểu mẫu sau khi đăng nhập.
    form.Password = ''
    showPassword.value = false

    // Trở về trang danh sách sách.
    await router.replace({ name: 'sach' })
  } catch (error) {
    errorMessage.value = error.response?.data?.message || 'Không thể đăng nhập. Vui lòng thử lại.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <section class="mx-auto login-page">
    <div class="card shadow-sm">
      <div class="card-body p-4">
        <h1 class="h3 text-center mb-4">Đăng nhập độc giả</h1>

        <div v-if="errorMessage" class="alert alert-danger" role="alert">
          {{ errorMessage }}
        </div>

        <form @submit.prevent="login">
          <fieldset :disabled="submitting">
            <div class="mb-3">
              <label for="login-email" class="form-label"> Email </label>

              <input
                id="login-email"
                v-model="form.Email"
                type="email"
                class="form-control"
                autocomplete="username"
                maxlength="254"
                required
              />
            </div>

            <div class="mb-4">
              <label for="login-password" class="form-label"> Mật khẩu </label>

              <div class="input-group">
                <input
                  id="login-password"
                  v-model="form.Password"
                  :type="showPassword ? 'text' : 'password'"
                  class="form-control"
                  autocomplete="current-password"
                  required
                />

                <button
                  type="button"
                  class="btn btn-outline-success"
                  :aria-label="showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'"
                  :aria-pressed="showPassword"
                  aria-controls="login-password"
                  @click="showPassword = !showPassword"
                >
                  <i :class="showPassword ? 'bi bi-eye-slash' : 'bi bi-eye'" aria-hidden="true"></i>
                </button>
              </div>
            </div>

            <button type="submit" class="btn btn-success w-100">
              {{ submitting ? 'Đang đăng nhập...' : 'Đăng nhập' }}
            </button>
          </fieldset>
        </form>

        <p class="text-center mt-3 mb-0">
          Bạn chưa có tài khoản?
          <RouterLink :to="{ name: 'dangky' }" class="text-success fw-semibold">
            Đăng ký tại đây
          </RouterLink>
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.login-page {
  max-width: 480px;
}
</style>
