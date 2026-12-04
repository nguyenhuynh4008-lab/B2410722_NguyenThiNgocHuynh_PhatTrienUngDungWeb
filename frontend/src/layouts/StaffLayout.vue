<script setup>
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { useStaffAuthStore } from '@/stores/staff-auth'

const router = useRouter()
const staff = useStaffAuthStore()
const route = useRoute()

function logout() {
  staff.logout()
  router.replace({ name: 'nhanvien-dangnhap' })
}
</script>

<template>
  <div>
    <header class="app-header">
      <nav
        class="container-fluid px-4 py-3 d-flex flex-wrap align-items-center justify-content-between gap-3"
      >
        <RouterLink :to="{ name: 'nhanvien-home' }" class="text-white text-decoration-none fs-4">
          <i class="bi bi-book me-2"></i>
          Thư viện · {{ staff.isManager ? 'Quản lý' : 'Nhân viên' }}
        </RouterLink>

        <div class="d-flex flex-wrap align-items-center gap-3">
          <span class="text-white">
            {{ staff.nhanVien?.MSNV }}
            ·
            {{ staff.nhanVien?.HoTenNV }}
          </span>

          <button type="button" class="btn btn-outline-light" @click="logout">Đăng xuất</button>
        </div>
      </nav>
    </header>

    <div class="container-fluid p-4">
      <div class="row g-4">
        <aside class="col-md-3 col-xl-2">
          <nav aria-label="Quản lý thư viện" class="list-group">
            <RouterLink
              :to="{ name: 'nhanvien-home' }"
              class="list-group-item list-group-item-action"
              :class="route.name === 'nhanvien-home' ? 'bg-success text-white' : ''"
            >
              Tài khoản nhân viên
            </RouterLink>

            <RouterLink
              v-if="staff.isManager"
              :to="{ name: 'nhanvien-quanly' }"
              class="list-group-item list-group-item-action"
              :class="route.name === 'nhanvien-quanly' ? 'bg-success text-white' : ''"
            >
              Quản lý nhân viên
            </RouterLink>

            <RouterLink
              :to="{ name: 'nhanvien-sach' }"
              class="list-group-item list-group-item-action"
              :class="route.name === 'nhanvien-sach' ? 'bg-success text-white' : ''"
            >
              Quản lý sách
            </RouterLink>

            <RouterLink
              :to="{ name: 'nhanvien-nhaxuatban' }"
              class="list-group-item list-group-item-action"
              :class="route.name === 'nhanvien-nhaxuatban' ? 'bg-success text-white' : ''"
            >
              Nhà xuất bản
            </RouterLink>
            <RouterLink
              :to="{ name: 'nhanvien-docgia' }"
              class="list-group-item list-group-item-action"
              :class="route.name === 'nhanvien-docgia' ? 'bg-success text-white' : ''"
            >
              Độc giả
            </RouterLink>
            <RouterLink
              :to="{ name: 'nhanvien-yeucaumuon' }"
              class="list-group-item list-group-item-action"
              :class="route.name === 'nhanvien-yeucaumuon' ? 'bg-success text-white' : ''"
            >
              Yêu cầu mượn
            </RouterLink>

            <RouterLink
              :to="{ name: 'nhanvien-theodoimuon' }"
              class="list-group-item list-group-item-action"
              :class="route.name === 'nhanvien-theodoimuon' ? 'bg-success text-white' : ''"
            >
              Theo dõi mượn
            </RouterLink>

            <RouterLink
              v-if="staff.isManager"
              :to="{ name: 'nhanvien-nhatky' }"
              class="list-group-item list-group-item-action"
              :class="route.name === 'nhanvien-nhatky' ? 'bg-success text-white' : ''"
            >
              Nhật ký thao tác
            </RouterLink>
          </nav>
        </aside>

        <section class="col-md-9 col-xl-10">
          <RouterView />
        </section>
      </div>
    </div>
  </div>
</template>
