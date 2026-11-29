<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import CarCard from '../components/cars/CarCard.vue'
import CarForm from '../components/cars/CarForm.vue'
import { deleteCar, getMyCars, updateCar } from '../services/carService'
import { useAuthStore } from '../stores/authStore'

const authStore = useAuthStore()
const cars = ref([])
const loading = ref(false)
const error = ref('')
const editingCar = ref(null)
const updateLoading = ref(false)
const updateError = ref('')
const updateSuccess = ref('')
const deletingCarId = ref(null)
const deleteError = ref('')
const deleteSuccess = ref('')
const contactSettingsOpen = ref(false)
const contactPhone = ref('')
const showContactInfo = ref(false)
const contactSettingsLoading = ref(false)
const contactSettingsError = ref('')
const contactPhoneError = ref('')
const contactSettingsSuccess = ref('')
let requestVersion = 0
let updateVersion = 0
let deleteVersion = 0
let contactSettingsVersion = 0
let isViewActive = true

function isCurrentRequest(requestId, ownerId, accessToken) {
  return (
    isViewActive &&
    requestId === requestVersion &&
    authStore.isAuthenticated &&
    authStore.user?._id === ownerId &&
    authStore.accessToken === accessToken
  )
}

async function loadMyCars() {
  const requestId = ++requestVersion
  const ownerId = authStore.user?._id
  const accessToken = authStore.accessToken

  cars.value = []
  error.value = ''

  if (!authStore.isAuthenticated || !ownerId || !accessToken) {
    loading.value = false
    error.value = 'Your session is not valid. Please log in to view your listings.'
    return
  }

  loading.value = true

  try {
    const responseCars = await getMyCars(ownerId, accessToken)

    if (!isCurrentRequest(requestId, ownerId, accessToken)) return

    if (!Array.isArray(responseCars)) {
      throw new Error('The server returned an invalid listings response.')
    }

    cars.value = responseCars.filter(
      (car) => car && car._ownerId === authStore.user._id,
    )
  } catch (requestError) {
    if (!isCurrentRequest(requestId, ownerId, accessToken)) return

    cars.value = []
    error.value =
      requestError.message || 'We could not load your listings. Please try again.'
  } finally {
    if (isViewActive && requestId === requestVersion) {
      loading.value = false
    }
  }
}

function startEditing(car) {
  if (!authStore.isAuthenticated || car._ownerId !== authStore.user?._id) {
    return
  }

  editingCar.value = car
  updateError.value = ''
  updateSuccess.value = ''
}

function cancelEditing() {
  if (updateLoading.value) return

  editingCar.value = null
  updateError.value = ''
}

function openContactSettings() {
  if (!authStore.isAuthenticated || contactSettingsLoading.value) return

  contactPhone.value =
    typeof authStore.user?.phone === 'string' ? authStore.user.phone : ''
  showContactInfo.value = authStore.user?.showContactInfo === true
  contactSettingsError.value = ''
  contactPhoneError.value = ''
  contactSettingsSuccess.value = ''
  contactSettingsOpen.value = true
}

function cancelContactSettings() {
  if (contactSettingsLoading.value) return

  contactSettingsOpen.value = false
  contactSettingsError.value = ''
  contactPhoneError.value = ''
}

function isValidContactPhone(value) {
  const digits = value.replace(/\D/g, '')
  return (
    /^\+?[0-9](?:[0-9(). -]*[0-9])?$/.test(value) &&
    digits.length >= 7 &&
    digits.length <= 15
  )
}

function isCurrentContactSettings(requestId, ownerId, accessToken) {
  return (
    isViewActive &&
    requestId === contactSettingsVersion &&
    authStore.isAuthenticated &&
    authStore.user?._id === ownerId &&
    authStore.accessToken === accessToken
  )
}

async function saveContactSettings() {
  if (contactSettingsLoading.value) return

  const phone = contactPhone.value.trim()
  if (phone && !isValidContactPhone(phone)) {
    contactPhoneError.value =
      'Въведи валиден телефонен номер с 7 до 15 цифри.'
    return
  }

  const ownerId = authStore.user?._id
  const accessToken = authStore.accessToken
  if (!authStore.isAuthenticated || !ownerId || !accessToken) {
    contactSettingsError.value =
      'Сесията ти вече не е валидна. Влез отново, за да запазиш промените.'
    return
  }

  const requestId = ++contactSettingsVersion
  contactSettingsLoading.value = true
  contactSettingsError.value = ''
  contactPhoneError.value = ''
  contactSettingsSuccess.value = ''

  try {
    const updatedSettings = await authStore.updateContactSettings({
      phone,
      showContactInfo: showContactInfo.value,
    })

    if (!isCurrentContactSettings(requestId, ownerId, accessToken)) return

    if (!updatedSettings) {
      contactSettingsError.value =
        authStore.errorMessage ||
        'Не успяхме да обновим контактите. Опитай отново.'
      return
    }

    contactPhone.value =
      typeof authStore.user?.phone === 'string' ? authStore.user.phone : ''
    showContactInfo.value = authStore.user?.showContactInfo === true
    contactSettingsOpen.value = false
    contactSettingsSuccess.value = 'Контактите са обновени успешно'
  } catch (requestError) {
    if (!isCurrentContactSettings(requestId, ownerId, accessToken)) return

    contactSettingsError.value =
      requestError.message || 'Не успяхме да обновим контактите. Опитай отново.'
  } finally {
    if (requestId === contactSettingsVersion) {
      contactSettingsLoading.value = false
    }
  }
}

function isCurrentUpdate(updateId, listRequestId, carId, ownerId, accessToken) {
  return (
    isViewActive &&
    updateId === updateVersion &&
    listRequestId === requestVersion &&
    authStore.isAuthenticated &&
    authStore.user?._id === ownerId &&
    authStore.accessToken === accessToken &&
    editingCar.value?._id === carId
  )
}

async function handleUpdateCar(carData) {
  if (
    updateLoading.value ||
    !editingCar.value ||
    deletingCarId.value === editingCar.value._id
  ) {
    return
  }

  const car = editingCar.value
  const ownerId = authStore.user?._id
  const accessToken = authStore.accessToken

  if (
    !authStore.isAuthenticated ||
    !ownerId ||
    !accessToken ||
    car._ownerId !== ownerId
  ) {
    updateError.value = 'Your session is no longer valid. Please log in again.'
    return
  }

  const updateId = ++updateVersion
  const listRequestId = requestVersion
  updateLoading.value = true
  updateError.value = ''
  updateSuccess.value = ''

  try {
    const updatedCar = await updateCar(car._id, carData, accessToken)

    if (!isCurrentUpdate(updateId, listRequestId, car._id, ownerId, accessToken)) {
      return
    }

    if (
      !updatedCar ||
      updatedCar._id !== car._id ||
      updatedCar._ownerId !== ownerId
    ) {
      throw new Error('The server returned an invalid updated listing.')
    }

    cars.value = cars.value.map((listing) =>
      listing._id === updatedCar._id ? updatedCar : listing,
    )
    editingCar.value = null
    updateSuccess.value = 'Your listing was updated successfully.'
  } catch (requestError) {
    if (!isCurrentUpdate(updateId, listRequestId, car._id, ownerId, accessToken)) {
      return
    }

    updateError.value =
      requestError.message || 'We could not update your listing. Please try again.'
  } finally {
    if (updateId === updateVersion) {
      updateLoading.value = false
    }
  }
}

function isCurrentDelete(deleteId, listRequestId, carId, ownerId, accessToken) {
  return (
    isViewActive &&
    deleteId === deleteVersion &&
    listRequestId === requestVersion &&
    deletingCarId.value === carId &&
    authStore.isAuthenticated &&
    authStore.user?._id === ownerId &&
    authStore.accessToken === accessToken
  )
}

async function handleDeleteCar(car) {
  if (deletingCarId.value !== null || updateLoading.value) return

  const ownerId = authStore.user?._id
  const accessToken = authStore.accessToken

  if (
    !authStore.isAuthenticated ||
    !ownerId ||
    !accessToken ||
    car._ownerId !== ownerId
  ) {
    deleteError.value = 'Your session is no longer valid. Please log in again.'
    return
  }

  if (editingCar.value?._id === car._id) {
    deleteError.value = 'Cancel editing this listing before deleting it.'
    return
  }

  const deleteId = ++deleteVersion
  const listRequestId = requestVersion
  deletingCarId.value = car._id
  deleteError.value = ''
  deleteSuccess.value = ''
  updateSuccess.value = ''

  try {
    await deleteCar(car._id, accessToken)

    if (!isCurrentDelete(deleteId, listRequestId, car._id, ownerId, accessToken)) {
      return
    }

    cars.value = cars.value.filter((listing) => listing._id !== car._id)

    if (editingCar.value?._id === car._id) {
      editingCar.value = null
      updateError.value = ''
    }

    deleteSuccess.value = 'Your listing was deleted successfully.'
  } catch (requestError) {
    if (!isCurrentDelete(deleteId, listRequestId, car._id, ownerId, accessToken)) {
      return
    }

    deleteError.value =
      requestError.message || 'We could not delete your listing. Please try again.'
  } finally {
    if (deleteId === deleteVersion) {
      deletingCarId.value = null
    }
  }
}

watch(
  [
    () => authStore.isAuthenticated,
    () => authStore.user?._id,
    () => authStore.accessToken,
  ],
  () => {
    updateVersion += 1
    editingCar.value = null
    updateLoading.value = false
    updateError.value = ''
    updateSuccess.value = ''
    contactSettingsVersion += 1
    contactSettingsOpen.value = false
    contactSettingsLoading.value = false
    contactSettingsError.value = ''
    contactPhoneError.value = ''
    contactSettingsSuccess.value = ''
    deleteVersion += 1
    deletingCarId.value = null
    deleteError.value = ''
    deleteSuccess.value = ''
    void loadMyCars()
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  isViewActive = false
  requestVersion += 1
  updateVersion += 1
  deleteVersion += 1
  contactSettingsVersion += 1
  cars.value = []
})
</script>

<template>
  <main class="my-listings">
    <section class="listings-section" aria-labelledby="my-listings-title">
      <div class="listings-heading">
        <div>
          <h1 id="my-listings-title">My Listings</h1>
          <p>Your personal car listings.</p>
        </div>
        <div class="heading-actions">
          <button
            class="contact-settings-button"
            type="button"
            :disabled="contactSettingsLoading"
            @click="openContactSettings"
          >
            Редактирай контакти
          </button>
          <p v-if="!loading && !error" class="listing-count" aria-live="polite">
            {{ cars.length }} {{ cars.length === 1 ? 'listing' : 'listings' }}
          </p>
        </div>
      </div>

      <p
        v-if="contactSettingsSuccess"
        class="update-feedback update-success"
        role="status"
      >
        {{ contactSettingsSuccess }}
      </p>
      <form
        v-if="contactSettingsOpen"
        class="contact-settings-form"
        :aria-busy="contactSettingsLoading"
        @submit.prevent="saveContactSettings"
      >
        <div class="contact-settings-heading">
          <h2>Контактна информация</h2>
          <p>Промените важат за всички твои публикувани обяви.</p>
        </div>

        <label class="contact-field" for="seller-phone">
          Телефон <span class="optional-label">(по избор)</span>
          <input
            id="seller-phone"
            v-model.trim="contactPhone"
            type="tel"
            name="phone"
            autocomplete="tel"
            inputmode="tel"
            maxlength="32"
            aria-describedby="seller-phone-error"
            :disabled="contactSettingsLoading"
            @input="contactPhoneError = ''"
          />
          <span
            v-if="contactPhoneError"
            id="seller-phone-error"
            class="contact-field-error"
            role="alert"
          >
            {{ contactPhoneError }}
          </span>
        </label>

        <label class="contact-consent">
          <input
            v-model="showContactInfo"
            type="checkbox"
            name="showContactInfo"
            :disabled="contactSettingsLoading"
          />
          <span>
            Разрешавам показването на контактите ми в публикуваните обяви
          </span>
        </label>

        <p
          v-if="contactSettingsError"
          class="update-feedback update-error"
          role="alert"
        >
          {{ contactSettingsError }}
        </p>

        <div class="contact-settings-actions">
          <button
            class="edit-button"
            type="submit"
            :disabled="contactSettingsLoading"
          >
            {{
              contactSettingsLoading
                ? 'Запазване...'
                : 'Запази промените'
            }}
          </button>
          <button
            class="cancel-contact-button"
            type="button"
            :disabled="contactSettingsLoading"
            @click="cancelContactSettings"
          >
            Отказ
          </button>
        </div>
      </form>

      <div v-if="loading" class="listings-state" role="status">
        <h2>Loading your listings...</h2>
      </div>

      <div v-else-if="error" class="listings-state listings-error" role="alert">
        <p>{{ error }}</p>
        <button class="retry-button" type="button" @click="loadMyCars">
          Retry
        </button>
      </div>

      <div v-else-if="cars.length === 0" class="listings-state">
        <h2>No listings yet</h2>
        <p>You have not published any car listings.</p>
      </div>

      <p v-if="updateSuccess" class="update-feedback update-success" role="status">
        {{ updateSuccess }}
      </p>
      <p v-if="deleteError" class="update-feedback update-error" role="alert">
        {{ deleteError }}
      </p>
      <p v-if="deleteSuccess" class="update-feedback update-success" role="status">
        {{ deleteSuccess }}
      </p>

      <div
        v-if="!loading && !error && cars.length > 0"
        class="cars-grid"
        aria-label="Your car listings"
      >
        <div v-for="car in cars" :key="car._id" class="listing-item">
          <CarCard :car="car" />
          <div class="listing-actions">
            <button
              class="edit-button"
              type="button"
              :disabled="updateLoading || deletingCarId === car._id"
              @click="startEditing(car)"
            >
              Edit
            </button>
            <button
              class="delete-button"
              type="button"
              :disabled="
                updateLoading ||
                deletingCarId !== null ||
                editingCar?._id === car._id
              "
              @click="handleDeleteCar(car)"
            >
              {{ deletingCarId === car._id ? 'Deleting...' : 'Delete' }}
            </button>
          </div>
          <CarForm
            v-if="editingCar?._id === car._id"
            :initial-data="editingCar"
            mode="edit"
            :is-submitting="updateLoading"
            @submit="handleUpdateCar"
            @cancel="cancelEditing"
          />
          <p
            v-if="updateError && editingCar?._id === car._id"
            class="update-feedback update-error"
            role="alert"
          >
            {{ updateError }}
          </p>
        </div>
      </div>
    </section>
  </main>
</template>

<style scoped>
.my-listings {
  width: min(1120px, calc(100% - 2rem));
  min-height: 60vh;
  margin: 0 auto;
  padding: 3rem 0;
  color: #172033;
}

.listings-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
}

.heading-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.my-listings h1 {
  margin: 0;
  font-size: clamp(2rem, 5vw, 2.75rem);
}

.my-listings p {
  color: #5d6678;
  line-height: 1.6;
}

.listings-heading p {
  margin: 0.6rem 0 0;
}

.listing-count {
  flex: 0 0 auto;
  border: 1px solid #cadbf4;
  border-radius: 999px;
  background: #edf4ff;
  color: #245ed8 !important;
  padding: 0.45rem 0.8rem;
  font-weight: 700;
}

.contact-settings-button,
.cancel-contact-button {
  min-height: 42px;
  border: 1px solid #245ed8;
  border-radius: 10px;
  background: #fff;
  color: #245ed8;
  padding: 0.6rem 1rem;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.contact-settings-button:focus-visible,
.cancel-contact-button:focus-visible {
  outline: 3px solid rgba(36, 94, 216, 0.24);
  outline-offset: 2px;
}

.contact-settings-button:disabled,
.cancel-contact-button:disabled {
  cursor: wait;
  opacity: 0.7;
}

.contact-settings-form {
  display: grid;
  gap: 1rem;
  margin-top: 1.5rem;
  border: 1px solid #d6e2f1;
  border-radius: 16px;
  background: #fff;
  padding: clamp(1.25rem, 4vw, 2rem);
  box-shadow: 0 10px 28px rgba(49, 78, 125, 0.06);
}

.contact-settings-heading h2 {
  margin: 0;
  font-size: 1.25rem;
}

.contact-settings-heading p {
  margin: 0.4rem 0 0;
}

.contact-field {
  display: grid;
  gap: 0.45rem;
  color: #34425a;
  font-weight: 700;
}

.contact-field input {
  width: 100%;
  min-height: 46px;
  border: 1px solid #cbd7e8;
  border-radius: 10px;
  background: #fff;
  color: #172033;
  padding: 0.65rem 0.8rem;
  font: inherit;
  box-sizing: border-box;
}

.contact-field input:focus-visible {
  border-color: #3978e6;
  outline: 3px solid rgba(36, 94, 216, 0.16);
}

.optional-label {
  color: #68738a;
  font-size: 0.85rem;
  font-weight: 400;
}

.contact-field-error {
  color: #9c2f2f;
  font-size: 0.85rem;
  font-weight: 400;
}

.contact-consent {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  color: #34425a;
  line-height: 1.5;
}

.contact-consent input {
  width: 18px;
  min-width: 18px;
  height: 18px;
  margin: 0.1rem 0 0;
  accent-color: #245ed8;
}

.contact-consent input:focus-visible {
  outline: 3px solid rgba(36, 94, 216, 0.24);
  outline-offset: 2px;
}

.contact-settings-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.65rem;
  flex-wrap: wrap;
}

.listings-state {
  margin-top: 1.5rem;
  border: 1px dashed #b9c9de;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.72);
  padding: clamp(2rem, 5vw, 3.5rem);
  text-align: center;
}

.listings-state h2 {
  margin: 0;
  font-size: 1.3rem;
}

.listings-state p {
  margin: 0.75rem 0 0;
}

.listings-error {
  border-color: #e8b4b4;
  color: #9c2f2f;
}

.retry-button {
  min-height: 42px;
  margin-top: 1rem;
  border: 1px solid #245ed8;
  border-radius: 10px;
  background: #245ed8;
  color: #fff;
  padding: 0.6rem 1rem;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.retry-button:focus-visible {
  outline: 3px solid rgba(36, 94, 216, 0.24);
  outline-offset: 2px;
}

.cars-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr));
  gap: 1rem;
  margin-top: 1.5rem;
}

.listing-item {
  display: grid;
  align-content: start;
  gap: 0.75rem;
  min-width: 0;
}

.listing-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.edit-button {
  min-height: 42px;
  border: 1px solid #245ed8;
  border-radius: 10px;
  background: #245ed8;
  color: #fff;
  padding: 0.6rem 1rem;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.edit-button:focus-visible {
  outline: 3px solid rgba(36, 94, 216, 0.24);
  outline-offset: 2px;
}

.edit-button:disabled {
  cursor: wait;
  opacity: 0.7;
}

.delete-button {
  min-height: 42px;
  border: 1px solid #b42318;
  border-radius: 10px;
  background: #fff;
  color: #b42318;
  padding: 0.6rem 1rem;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.delete-button:focus-visible {
  outline: 3px solid rgba(180, 35, 24, 0.2);
  outline-offset: 2px;
}

.delete-button:disabled {
  cursor: wait;
  opacity: 0.7;
}

.update-feedback {
  margin: 0;
  border-radius: 10px;
  padding: 0.75rem 1rem;
  line-height: 1.5;
}

.update-error {
  border: 1px solid #e8b4b4;
  background: #fff7f7;
  color: #9c2f2f;
}

.update-success {
  margin-top: 1.5rem;
  border: 1px solid #a9d8bd;
  background: #f1fbf5;
  color: #267044;
}

@media (max-width: 480px) {
  .listings-heading {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
