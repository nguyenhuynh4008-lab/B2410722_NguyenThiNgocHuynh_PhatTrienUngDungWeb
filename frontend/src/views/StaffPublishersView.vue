<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useStaffAuthStore } from '@/stores/staff-auth'
import NhaXuatBanService from '@/services/nhaxuatban.service'

const router = useRouter()
const staff = useStaffAuthStore()

// Danh sách nhà xuất bản.
const publishers = ref([])

// Các trạng thái xử lý.
const loading = ref(true)
const saving = ref(false)
const deletingCode = ref('')
const formVisible = ref(false)

// Phân biệt thêm mới và chỉnh sửa.
const editingCode = ref('')
const isEditing = computed(() => editingCode.value !== '')

// Khóa thao tác khi đang tải, lưu hoặc xóa.
const busy = computed(() => {
  return loading.value || saving.value || deletingCode.value !== ''
})

const errorMessage = ref('')
const successMessage = ref('')

// Biểu mẫu dùng chung cho thêm và sửa.
const form = reactive({
  MaNXB: '',
  TenNXB: '',
  DiaChi: '',
})

// Xử lý lỗi API.
function handleError(error, fallbackMessage) {
  const status = error.response?.status

  if (status === 401 || status === 403) {
    staff.logout()
    router.replace({ name: 'nhanvien-dangnhap' })
    return
  }

  errorMessage.value = error.response?.data?.message || fallbackMessage
}

// Tải danh sách nhà xuất bản.
async function loadPublishers() {
  loading.value = true
  errorMessage.value = ''

  try {
    publishers.value = await NhaXuatBanService.getAll()
  } catch (error) {
    handleError(error, 'Không thể tải danh sách nhà xuất bản. Vui lòng thử lại.')
  } finally {
    loading.value = false
  }
}

// Mở biểu mẫu thêm mới.
function openCreate() {
  editingCode.value = ''

  Object.assign(form, {
    MaNXB: '',
    TenNXB: '',
    DiaChi: '',
  })

  errorMessage.value = ''
  successMessage.value = ''
  formVisible.value = true
}

// Điền thông tin nhà xuất bản cần sửa.
function openEdit(publisher) {
  editingCode.value = publisher.MaNXB

  Object.assign(form, {
    MaNXB: publisher.MaNXB,
    TenNXB: publisher.TenNXB,
    DiaChi: publisher.DiaChi,
  })

  errorMessage.value = ''
  successMessage.value = ''
  formVisible.value = true
}

// Gửi yêu cầu thêm hoặc sửa.
async function savePublisher() {
  saving.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const data = {
      TenNXB: form.TenNXB,
      DiaChi: form.DiaChi,
    }

    const wasEditing = isEditing.value

    if (wasEditing) {
      await NhaXuatBanService.update(staff.token, editingCode.value, data)
    } else {
      await NhaXuatBanService.create(staff.token, {
        MaNXB: form.MaNXB.trim().toUpperCase(),
        ...data,
      })
    }

    formVisible.value = false
    await loadPublishers()

    successMessage.value = wasEditing ? 'Đã cập nhật nhà xuất bản.' : 'Đã thêm nhà xuất bản.'
  } catch (error) {
    handleError(error, 'Không thể lưu nhà xuất bản. Vui lòng thử lại.')
  } finally {
    saving.value = false
  }
}

// Xác nhận và gửi yêu cầu xóa.
async function deletePublisher(publisher) {
  const accepted = window.confirm(`Bạn có chắc muốn xóa nhà xuất bản "${publisher.TenNXB}"?`)

  if (!accepted) {
    return
  }

  deletingCode.value = publisher.MaNXB
  errorMessage.value = ''
  successMessage.value = ''

  try {
    await NhaXuatBanService.remove(staff.token, publisher.MaNXB)

    // Đóng biểu mẫu nếu vừa xóa đúng mục đang chỉnh sửa.
    if (editingCode.value === publisher.MaNXB) {
      formVisible.value = false
    }

    await loadPublishers()
    successMessage.value = 'Đã xóa nhà xuất bản.'
  } catch (error) {
    handleError(error, 'Không thể xóa nhà xuất bản. Vui lòng thử lại.')
  } finally {
    deletingCode.value = ''
  }
}

onMounted(loadPublishers)
</script>

<template>
  <section>
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
      <h1 class="h3 mb-0">Quản lý nhà xuất bản</h1>

      <button type="button" class="btn btn-success" :disabled="busy" @click="openCreate">
        <i class="bi bi-plus-lg me-1"></i>
        Thêm nhà xuất bản
      </button>
    </div>

    <div v-if="errorMessage" class="alert alert-danger" role="alert">
      {{ errorMessage }}

      <button
        v-if="!formVisible"
        type="button"
        class="btn btn-outline-danger btn-sm ms-2"
        :disabled="busy"
        @click="loadPublishers"
      >
        Tải lại danh sách
      </button>
    </div>

    <div v-if="successMessage" class="alert alert-success" role="status">
      {{ successMessage }}
    </div>

    <!-- Biểu mẫu thêm và sửa. -->
    <div v-if="formVisible" class="card shadow-sm mb-4">
      <div class="card-body p-4">
        <h2 class="h5 mb-3">
          {{ isEditing ? 'Sửa thông tin nhà xuất bản' : 'Thêm nhà xuất bản' }}
        </h2>

        <form @submit.prevent="savePublisher">
          <fieldset :disabled="busy">
            <div class="row g-3">
              <div class="col-md-4">
                <label for="publisher-code" class="form-label"> Mã nhà xuất bản </label>

                <input
                  id="publisher-code"
                  v-model="form.MaNXB"
                  type="text"
                  class="form-control"
                  maxlength="30"
                  :readonly="isEditing"
                  required
                />
              </div>

              <div class="col-md-8">
                <label for="publisher-name" class="form-label"> Tên nhà xuất bản </label>

                <input
                  id="publisher-name"
                  v-model="form.TenNXB"
                  type="text"
                  class="form-control"
                  required
                />
              </div>

              <div class="col-12">
                <label for="publisher-address" class="form-label"> Địa chỉ </label>

                <input
                  id="publisher-address"
                  v-model="form.DiaChi"
                  type="text"
                  class="form-control"
                  required
                />
              </div>

              <div class="col-12 d-flex gap-2">
                <button type="submit" class="btn btn-success">
                  {{ saving ? 'Đang lưu...' : 'Lưu' }}
                </button>

                <button
                  type="button"
                  class="btn btn-outline-secondary"
                  @click="formVisible = false"
                >
                  Đóng biểu mẫu
                </button>
              </div>
            </div>
          </fieldset>
        </form>
      </div>
    </div>

    <template v-if="!formVisible">
      <p v-if="loading">Đang tải danh sách nhà xuất bản...</p>

      <p v-else-if="!errorMessage && publishers.length === 0">Chưa có nhà xuất bản.</p>

      <div v-else-if="publishers.length > 0" class="table-responsive">
        <table class="table table-bordered table-hover align-middle">
          <thead class="table-brand">
            <tr>
              <th>Mã nhà xuất bản</th>
              <th>Tên nhà xuất bản</th>
              <th>Địa chỉ</th>
              <th>Thao tác</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="publisher in publishers" :key="publisher.MaNXB">
              <td>{{ publisher.MaNXB }}</td>
              <td>{{ publisher.TenNXB }}</td>
              <td>{{ publisher.DiaChi }}</td>

              <td>
                <div class="d-flex gap-2">
                  <button
                    type="button"
                    class="btn btn-outline-success btn-sm"
                    :disabled="busy"
                    @click="openEdit(publisher)"
                  >
                    Sửa
                  </button>

                  <button
                    type="button"
                    class="btn btn-outline-danger btn-sm"
                    :disabled="busy"
                    @click="deletePublisher(publisher)"
                  >
                    {{ deletingCode === publisher.MaNXB ? 'Đang xóa...' : 'Xóa' }}
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </section>
</template>
