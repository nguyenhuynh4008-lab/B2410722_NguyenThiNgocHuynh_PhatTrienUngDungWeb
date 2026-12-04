<script setup>
import { RouterLink } from 'vue-router'

defineProps({
  loggedIn: Boolean,
})

const currentYear = new Date().getFullYear()
</script>

<template>
  <footer class="library-footer">
    <div class="container py-4 py-md-5">
      <div class="library-footer-grid">
        <section aria-labelledby="footer-brand">
          <h2 id="footer-brand" class="library-footer-brand">
            <i class="bi bi-book me-2" aria-hidden="true"></i>
            Thư viện
          </h2>

          <p class="library-footer-description">
            Khám phá sách, tìm những câu chuyện mới và theo dõi việc mượn sách của bạn.
          </p>
        </section>

        <nav aria-labelledby="footer-links-title">
          <h2 id="footer-links-title" class="library-footer-title">Liên kết nhanh</h2>

          <ul class="library-footer-links">
            <li>
              <RouterLink :to="{ name: 'sach' }"> Danh sách sách </RouterLink>
            </li>

            <template v-if="loggedIn">
              <li>
                <RouterLink :to="{ name: 'yeucau-muon' }"> Yêu cầu mượn </RouterLink>
              </li>

              <li>
                <RouterLink :to="{ name: 'lichsu-muon' }"> Lịch sử mượn và gia hạn </RouterLink>
              </li>
            </template>

            <template v-else>
              <li>
                <RouterLink :to="{ name: 'dangnhap' }"> Đăng nhập </RouterLink>
              </li>

              <li>
                <RouterLink :to="{ name: 'dangky' }"> Đăng ký độc giả </RouterLink>
              </li>
            </template>
          </ul>
        </nav>

        <section aria-labelledby="footer-guide-title">
          <h2 id="footer-guide-title" class="library-footer-title">Hướng dẫn mượn sách</h2>

          <ol class="library-footer-guide">
            <li>Chọn sách và gửi yêu cầu mượn.</li>
            <li>Đến thư viện nhận sách khi yêu cầu được duyệt.</li>
            <li>Theo dõi hạn trả và gia hạn trong Lịch sử mượn.</li>
          </ol>

          <p class="library-footer-help">
            Cần hỗ trợ về trả sách, hỏng hoặc mất sách? Hãy liên hệ nhân viên tại thư viện.
          </p>
        </section>
      </div>

      <div class="library-footer-bottom">
        <span> © {{ currentYear }} Thư viện · Hệ thống quản lý mượn sách </span>

        <a href="#app">
          Lên đầu trang
          <i class="bi bi-arrow-up ms-1" aria-hidden="true"></i>
        </a>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.library-footer {
  margin-top: auto;
  color: #fff;
  background: var(--library-green, #166534);
}

.library-footer-grid {
  display: grid;
  grid-template-columns: 1fr 0.85fr 1.3fr;
  gap: 2rem;
}

.library-footer-brand {
  color: #fff;
  font-size: 1.4rem;
  font-weight: 700;
  margin-bottom: 0.9rem;
}

.library-footer-title {
  color: #fff;
  font-size: 1rem;
  font-weight: 700;
  margin-bottom: 1rem;
}

.library-footer-description,
.library-footer-guide,
.library-footer-help {
  color: #e0eee5;
  line-height: 1.75;
  font-size: 0.9rem;
}

.library-footer-description {
  max-width: 24rem;
  margin: 0;
}

.library-footer-links {
  list-style: none;
  padding: 0;
  margin: 0;
}

.library-footer-links li + li {
  margin-top: 0.65rem;
}

.library-footer a {
  color: #fff;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.library-footer a:hover,
.library-footer a:focus-visible {
  text-decoration: underline;
  text-underline-offset: 0.2em;
}

.library-footer a:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 4px;
}

.library-footer-guide {
  padding-left: 1.2rem;
  margin-bottom: 0.75rem;
}

.library-footer-help {
  margin: 0;
}

.library-footer-bottom {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem 1.5rem;
  margin-top: 2rem;
  padding-top: 1.25rem;
  border-top: 1px solid rgb(255 255 255 / 25%);
  color: #e0eee5;
  font-size: 0.8rem;
}

@media (max-width: 767.98px) {
  .library-footer-grid {
    grid-template-columns: 1fr;
    gap: 1.75rem;
  }
}
</style>
