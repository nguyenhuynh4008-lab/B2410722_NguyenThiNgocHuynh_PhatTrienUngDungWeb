<script setup>
import { useStaffAuthStore } from '@/stores/staff-auth'
import { formatDateOnly } from '@/utils/date-only'

const staff = useStaffAuthStore()

const statusLabels = {
  active: 'Hoạt động',
  blocked: 'Đã khóa',
}
</script>

<template>
  <div class="card shadow-sm">
    <div class="card-body p-4">
      <h1 class="h3 mb-4">Tài khoản nhân viên</h1>

      <dl v-if="staff.nhanVien" class="row mb-0">
        <dt class="col-sm-4">Mã nhân viên</dt>
        <dd class="col-sm-8 mb-3">
          {{ staff.nhanVien.MSNV }}
        </dd>

        <dt class="col-sm-4">Họ tên</dt>
        <dd class="col-sm-8 mb-3">
          {{ staff.nhanVien.HoTenNV }}
        </dd>

        <dt class="col-sm-4">Ngày sinh</dt>
        <dd class="col-sm-8 mb-3">
          {{ formatDateOnly(staff.nhanVien.NgaySinh) }}
        </dd>

        <dt class="col-sm-4">Giới tính</dt>
        <dd class="col-sm-8 mb-3">
          {{ staff.nhanVien.Phai || 'Chưa cập nhật' }}
        </dd>

        <dt class="col-sm-4">Chức vụ</dt>
        <dd class="col-sm-8 mb-3">
          {{ staff.nhanVien.ChucVu }}
        </dd>

        <dt class="col-sm-4">Ngày vào làm</dt>
        <dd class="col-sm-8 mb-3">
          {{ formatDateOnly(staff.nhanVien.NgayVaoLam) }}
        </dd>

        <dt class="col-sm-4">Địa chỉ</dt>
        <dd class="col-sm-8 mb-3">
          {{ staff.nhanVien.DiaChi || 'Chưa cập nhật' }}
        </dd>

        <dt class="col-sm-4">Số điện thoại</dt>
        <dd class="col-sm-8 mb-3">
          {{ staff.nhanVien.SoDienThoai || 'Chưa cập nhật' }}
        </dd>

        <dt class="col-sm-4">Trạng thái</dt>
        <dd class="col-sm-8 mb-0">
          <span
            class="badge"
            :class="staff.nhanVien.TrangThai === 'active' ? 'text-bg-success' : 'text-bg-secondary'"
          >
            {{ statusLabels[staff.nhanVien.TrangThai] || 'Chưa xác định' }}
          </span>
        </dd>
      </dl>
    </div>
  </div>
</template>
