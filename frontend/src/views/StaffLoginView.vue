<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useStaffAuthStore } from '@/stores/staff-auth'

const router = useRouter()
const staff = useStaffAuthStore()

const form = reactive({
  MSNV: '',
  Password: '',
})

const submitting = ref(false)
const showPassword = ref(false)
const errorMessage = ref('')

// Gửi yêu cầu đăng nhập nhân viên.
async function login() {
  errorMessage.value = ''
  staff.sessionError = ''
  submitting.value = true

  try {
    await staff.login(form.MSNV, form.Password)

    form.Password = ''
    showPassword.value = false

    await router.replace({ name: 'nhanvien-home' })
  } catch (error) {
    errorMessage.value = error.response?.data?.message || 'Không thể đăng nhập. Vui lòng thử lại.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="container py-5">
    <section class="mx-auto staff-login-page">
      <div class="card shadow-sm">
        <div class="card-body p-4">
          <h1 class="h3 text-center mb-4">Đăng nhập nhân viên</h1>

          <div v-if="errorMessage || staff.sessionError" class="alert alert-danger" role="alert">
            {{ errorMessage || staff.sessionError }}
          </div>

          <form @submit.prevent="login">
            <fieldset :disabled="submitting">
              <div class="mb-3">
                <label for="staff-code" class="form-label"> Mã nhân viên </label>

                <input
                  id="staff-code"
                  v-model="form.MSNV"
                  type="text"
                  class="form-control"
                  autocomplete="username"
                  maxlength="30"
                  required
                />
              </div>

              <div class="mb-4">
                <label for="staff-password" class="form-label"> Mật khẩu </label>

                <div class="input-group">
                  <input
                    id="staff-password"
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
                    aria-controls="staff-password"
                    @click="showPassword = !showPassword"
                  >
                    <i
                      :class="showPassword ? 'bi bi-eye-slash' : 'bi bi-eye'"
                      aria-hidden="true"
                    ></i>
                  </button>
                </div>
              </div>

              <button type="submit" class="btn btn-success w-100">
                {{ submitting ? 'Đang đăng nhập...' : 'Đăng nhập' }}
              </button>
            </fieldset>
          </form>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.staff-login-page {
  max-width: 480px;
}
</style>
