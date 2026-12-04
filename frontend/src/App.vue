<script setup>
import { computed, onMounted } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import LibraryFooter from '@/components/LibraryFooter.vue'

const router = useRouter()
const auth = useAuthStore()
const route = useRoute()

// Xác định có đang mở khu vực nhân viên không.
const isStaffArea = computed(() => {
  return route.path === '/nhanvien' || route.path.startsWith('/nhanvien/')
})
// Kiểm tra lại phiên khi ứng dụng được mở hoặc tải lại.
onMounted(() => {
  auth.restoreSession()
})

// Xóa phiên ở frontend và trở về trang chủ.
function logout() {
  auth.logout()
  router.push({ name: 'sach' })
}
</script>

<template>
  <header v-if="!isStaffArea" class="app-header">
    <nav class="container py-3 d-flex flex-wrap align-items-center justify-content-between gap-3">
      <RouterLink :to="{ name: 'sach' }" class="text-white text-decoration-none fs-4">
        <i class="bi bi-book me-2"></i>
        Thư viện
      </RouterLink>

      <span v-if="auth.checking" class="text-white"> Đang kiểm tra phiên... </span>

      <!-- Đã đăng nhập: hiện tên và nút đăng xuất. -->
      <div v-else-if="auth.isLoggedIn" class="d-flex flex-wrap align-items-center gap-3">
        <span class="text-white"> {{ auth.docGia.HoLot }} {{ auth.docGia.Ten }} </span>

        <RouterLink :to="{ name: 'taikhoan' }" class="btn btn-outline-light">
          Thông tin cá nhân
        </RouterLink>

        <RouterLink :to="{ name: 'yeucau-muon' }" class="btn btn-outline-light">
          Yêu cầu mượn
        </RouterLink>

        <RouterLink :to="{ name: 'lichsu-muon' }" class="btn btn-outline-light">
          Lịch sử mượn
        </RouterLink>

        <button type="button" class="btn btn-outline-light" @click="logout">Đăng xuất</button>
      </div>

      <!-- Chưa đăng nhập: hiện các liên kết đăng nhập, đăng ký. -->
      <div v-else class="d-flex gap-2">
        <RouterLink :to="{ name: 'dangnhap' }" class="btn btn-outline-light">
          Đăng nhập
        </RouterLink>

        <RouterLink :to="{ name: 'dangky' }" class="btn btn-light"> Đăng ký </RouterLink>
      </div>
    </nav>
  </header>

  <main class="app-main" :class="isStaffArea ? '' : 'container py-4'">
    <div v-if="auth.sessionError && auth.sessionError" class="alert alert-warning" role="alert">
      <p class="mb-2">{{ auth.sessionError }}</p>

      <button
        type="button"
        class="btn btn-outline-dark btn-sm"
        :disabled="auth.checking"
        @click="auth.restoreSession"
      >
        Thử lại
      </button>
    </div>

    <RouterView />
  </main>
  <LibraryFooter
    v-if="!isStaffArea && !['dangnhap', 'dangky'].includes(route.name)"
    :logged-in="auth.isLoggedIn"
  />
</template>
