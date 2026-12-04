// createRouter: tạo router và nhận danh sách đường dẫn.
// createWebHistory: hỗ trợ điều hướng bằng địa chỉ thông thường, đồng thời làm việc với nút Quay lại, Tiến tới của trình duyệt.
import { createRouter, createWebHistory } from 'vue-router'

import SachListView from '@/views/SachListView.vue'
import SachDetailView from '@/views/SachDetailView.vue'
import RegisterView from '@/views/RegisterView.vue'
import LoginView from '@/views/LoginView.vue'
import ProfileView from '@/views/ProfileView.vue'
import { useAuthStore } from '@/stores/auth'
import ChangePasswordView from '@/views/ChangePasswordView.vue'
import YeuCauMuonView from '@/views/YeuCauMuonView.vue'
import LichSuMuonView from '@/views/LichSuMuonView.vue'
import StaffLoginView from '@/views/StaffLoginView.vue'
import StaffHomeView from '@/views/StaffHomeView.vue'
import StaffLayout from '@/layouts/StaffLayout.vue'
import { useStaffAuthStore } from '@/stores/staff-auth'
import StaffBooksView from '@/views/StaffBooksView.vue'
import StaffPublishersView from '@/views/StaffPublishersView.vue'
import StaffReadersView from '@/views/StaffReadersView.vue'
import StaffRequestsView from '@/views/StaffRequestsView.vue'
import StaffLoansView from '@/views/StaffLoansView.vue'
import StaffEmployeesView from '@/views/StaffEmployeesView.vue'
import StaffAuditLogsView from '@/views/StaffAuditLogsView.vue'

const router = createRouter({
  // history quy định cách router sử dụng địa chỉ và lịch sử điều hướng của trình duyệt, bao gồm nút Quay lại / Tiến tới.
  history: createWebHistory(import.meta.env.BASE_URL),

  //   danh sách các đường dẫn và trang tương ứng.
  routes: [
    {
      // Trang chủ hiển thị danh sách sách.
      path: '/',
      name: 'sach',
      component: SachListView,
    },

    {
      // Ví dụ: /sach/S001 hiển thị sách có mã S001.
      path: '/sach/:maSach',
      name: 'sach-chitiet',
      component: SachDetailView,
    },

    {
      // Trang đăng ký tài khoản độc giả.
      path: '/dangky',
      name: 'dangky',
      component: RegisterView,
    },

    {
      // Trang đăng nhập độc giả.
      path: '/dangnhap',
      name: 'dangnhap',
      component: LoginView,
    },

    {
      path: '/taikhoan',
      name: 'taikhoan',
      component: ProfileView,

      // Chưa có token thì chuyển sang trang đăng nhập.
      beforeEnter: () => {
        const auth = useAuthStore()

        if (!auth.token) {
          return { name: 'dangnhap' }
        }

        return true
      },
    },

    {
      path: '/doimatkhau',
      name: 'doimatkhau',
      component: ChangePasswordView,

      // Chưa có token thì mở trang đăng nhập.
      beforeEnter: () => {
        const auth = useAuthStore()

        if (!auth.token) {
          return { name: 'dangnhap' }
        }

        return true
      },
    },

    {
      path: '/yeucaumuon',
      name: 'yeucau-muon',
      component: YeuCauMuonView,

      beforeEnter: () => {
        const auth = useAuthStore()

        if (!auth.token) {
          return { name: 'dangnhap' }
        }

        return true
      },
    },

    {
      path: '/lichsumuon',
      name: 'lichsu-muon',
      component: LichSuMuonView,

      beforeEnter: () => {
        const auth = useAuthStore()

        if (!auth.token) {
          return { name: 'dangnhap' }
        }

        return true
      },
    },

    {
      path: '/nhanvien/dangnhap',
      name: 'nhanvien-dangnhap',
      component: StaffLoginView,
    },

    {
      path: '/nhanvien',
      component: StaffLayout,

      // Kiểm tra phiên nhân viên trước khi vào khu vực quản lý.
      beforeEnter: async () => {
        const staff = useStaffAuthStore()

        if (!staff.token) {
          return { name: 'nhanvien-dangnhap' }
        }

        // Chưa đăng nhập thì thử khôi phục phiên. Khôi phục xong mà vẫn chưa đăng nhập thì chuyển đến trang đăng nhập.
        if (!staff.isLoggedIn) {
          await staff.restoreSession()
        }

        if (!staff.isLoggedIn) {
          return { name: 'nhanvien-dangnhap' }
        }

        return true
      },

      children: [
        {
          path: '',
          name: 'nhanvien-home',
          component: StaffHomeView,
        },
        {
          path: 'sach',
          name: 'nhanvien-sach',
          component: StaffBooksView,
        },
        {
          path: 'nhaxuatban',
          name: 'nhanvien-nhaxuatban',
          component: StaffPublishersView,
        },
        {
          path: 'docgia',
          name: 'nhanvien-docgia',
          component: StaffReadersView,
        },
        {
          path: 'yeucaumuon',
          name: 'nhanvien-yeucaumuon',
          component: StaffRequestsView,
        },
        {
          path: 'theodoimuon',
          name: 'nhanvien-theodoimuon',
          component: StaffLoansView,
        },
        {
          path: 'quanly-nhanvien',
          name: 'nhanvien-quanly',
          component: StaffEmployeesView,

          beforeEnter: async () => {
            const staff = useStaffAuthStore()

            if (!staff.token) {
              return { name: 'nhanvien-dangnhap' }
            }

            // Lấy chức vụ hiện tại từ backend trước khi mở trang.
            await staff.restoreSession()

            if (!staff.token) {
              return { name: 'nhanvien-dangnhap' }
            }

            // Nếu lỗi kết nối, trang sẽ hiển thị lỗi API và nút Thử lại.
            if (staff.sessionError) {
              return true
            }

            if (!staff.isManager) {
              return { name: 'nhanvien-home' }
            }

            return true
          },
        },
        {
          path: 'nhatky',
          name: 'nhanvien-nhatky',
          component: StaffAuditLogsView,

          beforeEnter: async () => {
            const staff = useStaffAuthStore()

            if (!staff.token) {
              return { name: 'nhanvien-dangnhap' }
            }

            // Kiểm tra lại chức vụ hiện tại từ backend.
            await staff.restoreSession()

            if (!staff.token) {
              return { name: 'nhanvien-dangnhap' }
            }

            // Khi lỗi kết nối, trang có thông báo và nút thử lại.
            if (staff.sessionError) {
              return true
            }

            if (!staff.isManager) {
              return { name: 'nhanvien-home' }
            }

            return true
          },
        },
      ],
    },
  ],
})

export default router
