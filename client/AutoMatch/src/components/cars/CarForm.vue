<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'

const props = defineProps({
  isSubmitting: {
    type: Boolean,
    default: false,
  },
  initialData: {
    type: Object,
    default: null,
  },
  mode: {
    type: String,
    default: 'create',
    validator: (value) => ['create', 'edit'].includes(value),
  },
})

const emit = defineEmits(['submit', 'cancel'])
const yearMax = new Date().getFullYear() + 1
const maxImageSize = 2 * 1024 * 1024
const supportedImageTypes = ['image/png', 'image/jpeg', 'image/webp']

function emptyForm() {
  return {
    brand: '',
    model: '',
    year: '',
    price: '',
    category: '',
    fuel: '',
    transmission: '',
    mileage: '',
    description: '',
    imageUrl: '',
  }
}

const form = reactive(emptyForm())
const manualImageUrl = ref('')
const uploadedImageDataUrl = ref('')
const imageUploadError = ref('')
const isReadingImage = ref(false)
const imageFileInput = ref(null)
let activeFileReader = null

const previewImageUrl = computed(() => {
  if (uploadedImageDataUrl.value) {
    return uploadedImageDataUrl.value
  }

  return props.mode === 'edit' ? manualImageUrl.value.trim() : ''
})

watch(manualImageUrl, (value) => {
  if (!uploadedImageDataUrl.value) {
    form.imageUrl = value.trim()
  }
})

function stopReadingImage() {
  if (activeFileReader) {
    const reader = activeFileReader
    activeFileReader = null
    reader.abort()
  }

  isReadingImage.value = false
}

onBeforeUnmount(stopReadingImage)

function populateForm(initialData) {
  stopReadingImage()
  uploadedImageDataUrl.value = ''
  imageUploadError.value = ''
  Object.assign(form, {
    ...emptyForm(),
    ...(initialData
      ? {
          brand: initialData.brand ?? '',
          model: initialData.model ?? '',
          year: initialData.year ?? '',
          price: initialData.price ?? '',
          category: initialData.category ?? '',
          fuel: initialData.fuel ?? '',
          transmission: initialData.transmission ?? '',
          mileage: initialData.mileage ?? '',
          description: initialData.description ?? '',
          imageUrl: initialData.imageUrl ?? '',
        }
      : {}),
  })
  manualImageUrl.value = initialData?.imageUrl ?? ''

  if (imageFileInput.value) {
    imageFileInput.value.value = ''
  }
}

watch(
  [() => props.initialData, () => props.mode],
  ([initialData, mode]) => {
    populateForm(mode === 'edit' ? initialData : null)
  },
  { immediate: true },
)

function submitForm() {
  if (isReadingImage.value) return

  form.imageUrl = uploadedImageDataUrl.value || manualImageUrl.value.trim()
  emit('submit', {
    brand: form.brand.trim(),
    model: form.model.trim(),
    year: Number(form.year),
    price: Number(form.price),
    category: form.category.trim(),
    fuel: form.fuel.trim(),
    transmission: form.transmission.trim(),
    mileage: Number(form.mileage),
    description: form.description.trim(),
    imageUrl: form.imageUrl.trim(),
  })
}

function resetImageFileInput() {
  if (imageFileInput.value) {
    imageFileInput.value.value = ''
  }
}

function handleImageFileChange(event) {
  if (activeFileReader) {
    const previousReader = activeFileReader
    activeFileReader = null
    previousReader.abort()
  }

  isReadingImage.value = false
  uploadedImageDataUrl.value = ''
  form.imageUrl = manualImageUrl.value.trim()
  imageUploadError.value = ''

  const file = event.target.files?.[0]
  if (!file) return

  if (!supportedImageTypes.includes(file.type.toLowerCase())) {
    imageUploadError.value = 'Избери файл с валиден формат на изображение.'
    resetImageFileInput()
    return
  }

  if (file.size > maxImageSize) {
    imageUploadError.value = 'Размерът на снимката не може да надвишава 2 MiB.'
    resetImageFileInput()
    return
  }

  const reader = new FileReader()
  activeFileReader = reader
  isReadingImage.value = true

  reader.onload = () => {
    if (activeFileReader !== reader) return

    if (typeof reader.result !== 'string') {
      imageUploadError.value = 'Не успяхме да прочетем снимката. Опитай отново.'
      resetImageFileInput()
    } else {
      uploadedImageDataUrl.value = reader.result
      form.imageUrl = reader.result
    }

    activeFileReader = null
    isReadingImage.value = false
  }

  reader.onerror = () => {
    if (activeFileReader !== reader) return

    imageUploadError.value = 'Не успяхме да прочетем снимката. Опитай отново.'
    resetImageFileInput()
    activeFileReader = null
    isReadingImage.value = false
  }

  reader.readAsDataURL(file)
}

function removeSelectedImage() {
  uploadedImageDataUrl.value = ''
  form.imageUrl = manualImageUrl.value.trim()
  imageUploadError.value = ''
  resetImageFileInput()
}

function resetForm() {
  populateForm(props.mode === 'edit' ? props.initialData : null)
}

defineExpose({ resetForm })
</script>

<template>
  <section class="car-form-panel" aria-labelledby="car-form-title">
    <div class="form-heading">
      <span class="eyebrow">
        {{ props.mode === 'edit' ? 'Редактиране' : 'Нова обява' }}
      </span>
      <h2 id="car-form-title">
        {{
          props.mode === 'edit'
            ? 'Редактирай автомобил'
            : 'Добави автомобил'
        }}
      </h2>
      <p>
        {{
          props.mode === 'edit'
            ? 'Промени данните за автомобила. Описанието и снимката са по избор.'
            : 'Попълни данните за автомобила. Описанието и снимката са по избор.'
        }}
      </p>
    </div>

    <form
      class="car-form"
      :aria-busy="props.isSubmitting || isReadingImage"
      @submit.prevent="submitForm"
    >
      <div class="form-grid">
        <label class="form-field" for="car-brand">
          Марка
          <input
            id="car-brand"
            v-model.trim="form.brand"
            name="brand"
            type="text"
            autocomplete="off"
            required
          />
        </label>

        <label class="form-field" for="car-model">
          Модел
          <input
            id="car-model"
            v-model.trim="form.model"
            name="model"
            type="text"
            autocomplete="off"
            required
          />
        </label>

        <label class="form-field" for="car-year">
          Година
          <input
            id="car-year"
            v-model.number="form.year"
            name="year"
            type="number"
            min="1886"
            :max="yearMax"
            step="1"
            required
          />
        </label>

        <label class="form-field" for="car-price">
          Цена
          <input
            id="car-price"
            v-model.number="form.price"
            name="price"
            type="number"
            min="0.01"
            step="0.01"
            required
          />
        </label>

        <label class="form-field" for="car-category">
          Категория
          <input
            id="car-category"
            v-model.trim="form.category"
            name="category"
            type="text"
            placeholder="SUV, Sedan..."
            required
          />
        </label>

        <label class="form-field" for="car-fuel">
          Гориво
          <input
            id="car-fuel"
            v-model.trim="form.fuel"
            name="fuel"
            type="text"
            placeholder="Petrol, Diesel, Hybrid..."
            required
          />
        </label>

        <label class="form-field" for="car-transmission">
          Трансмисия
          <input
            id="car-transmission"
            v-model.trim="form.transmission"
            name="transmission"
            type="text"
            placeholder="Automatic, Manual..."
            required
          />
        </label>

        <label class="form-field" for="car-mileage">
          Пробег (км)
          <input
            id="car-mileage"
            v-model.number="form.mileage"
            name="mileage"
            type="number"
            min="0"
            step="1"
            required
          />
        </label>

        <label class="form-field form-field-wide" for="car-description">
          Описание <span class="optional-label">(по избор)</span>
          <textarea
            id="car-description"
            v-model.trim="form.description"
            name="description"
            rows="4"
          ></textarea>
        </label>

        <label class="form-field form-field-wide" for="car-image-url">
          URL на снимка <span class="optional-label">(по избор)</span>
          <input
            id="car-image-url"
            v-model.trim="manualImageUrl"
            name="imageUrl"
            :type="
              uploadedImageDataUrl || manualImageUrl.startsWith('data:image/')
                ? 'text'
                : 'url'
            "
            placeholder="https://example.com/car.jpg"
          />
        </label>

        <div class="form-field form-field-wide">
          <label for="car-image-file">
            Избери снимка от устройство
            <span class="optional-label">(по избор, до 2 MiB)</span>
          </label>
          <input
            id="car-image-file"
            ref="imageFileInput"
            name="imageFile"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            :disabled="props.isSubmitting || isReadingImage"
            @change="handleImageFileChange"
          />
          <p v-if="isReadingImage" class="image-upload-status" role="status">
            Зареждане на снимката...
          </p>
          <p v-if="imageUploadError" class="image-upload-error" role="alert">
            {{ imageUploadError }}
          </p>
          <div v-if="previewImageUrl" class="image-preview">
            <img :src="previewImageUrl" alt="Преглед на снимката" />
            <button
              v-if="uploadedImageDataUrl"
              class="remove-image-button"
              type="button"
              :disabled="props.isSubmitting"
              @click="removeSelectedImage"
            >
              Премахни снимката
            </button>
          </div>
        </div>
      </div>

      <div class="form-actions">
        <button
          v-if="props.mode === 'edit'"
          class="cancel-button"
          type="button"
          :disabled="props.isSubmitting"
          @click="emit('cancel')"
        >
          Cancel
        </button>
        <button
          class="submit-button"
          type="submit"
          :disabled="props.isSubmitting || isReadingImage"
        >
          {{
            isReadingImage
              ? 'Зареждане на снимката...'
              : props.isSubmitting
                ? props.mode === 'edit'
                  ? 'Запазване...'
                  : 'Създаване...'
                : props.mode === 'edit'
                  ? 'Save Changes'
                  : 'Публикувай обявата'
          }}
        </button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.car-form-panel {
  margin-top: 1.5rem;
  border: 1px solid #dde7f4;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.9);
  padding: clamp(1.25rem, 3vw, 2rem);
  box-shadow: 0 12px 34px rgba(49, 78, 125, 0.07);
  box-sizing: border-box;
}

.form-heading h2 {
  margin: 0.35rem 0 0;
  color: #172033;
  font-size: 1.45rem;
}

.form-heading p {
  margin: 0.5rem 0 0;
  color: #68738a;
  line-height: 1.55;
}

.eyebrow {
  color: #245ed8;
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.car-form {
  margin-top: 1.25rem;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.form-field {
  display: grid;
  align-content: start;
  gap: 0.45rem;
  color: #34425a;
  font-size: 0.92rem;
  font-weight: 700;
}

.form-field input,
.form-field textarea {
  width: 100%;
  min-height: 46px;
  border: 1px solid #cbd7e8;
  border-radius: 10px;
  background: #fff;
  color: #172033;
  padding: 0.65rem 0.8rem;
  font: inherit;
  font-weight: 400;
  box-sizing: border-box;
}

.form-field textarea {
  min-height: 110px;
  resize: vertical;
}

.form-field input:focus-visible,
.form-field textarea:focus-visible {
  border-color: #3978e6;
  outline: 3px solid rgba(36, 94, 216, 0.16);
}

.image-upload-status,
.image-upload-error {
  margin: 0;
  font-size: 0.85rem;
  font-weight: 400;
}

.image-upload-status {
  color: #68738a;
}

.image-upload-error {
  color: #b42318;
}

.image-preview {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 0.75rem;
}

.image-preview img {
  max-width: 100%;
  max-height: 220px;
  border: 1px solid #cbd7e8;
  border-radius: 10px;
  object-fit: contain;
}

.remove-image-button {
  min-height: 40px;
  border: 1px solid #cbd7e8;
  border-radius: 9px;
  background: #fff;
  color: #34425a;
  padding: 0.55rem 0.8rem;
  font: inherit;
  cursor: pointer;
}

.remove-image-button:focus-visible {
  outline: 3px solid rgba(36, 94, 216, 0.24);
  outline-offset: 2px;
}

.remove-image-button:disabled {
  cursor: wait;
  opacity: 0.7;
}

.optional-label {
  color: #68738a;
  font-size: 0.82rem;
  font-weight: 400;
}

.form-field-wide {
  grid-column: 1 / -1;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  margin-top: 1.25rem;
}

.cancel-button {
  min-height: 46px;
  border: 1px solid #cbd7e8;
  border-radius: 10px;
  background: #fff;
  color: #34425a;
  padding: 0.7rem 1.1rem;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.cancel-button:focus-visible {
  outline: 3px solid rgba(36, 94, 216, 0.24);
  outline-offset: 2px;
}

.cancel-button:disabled {
  cursor: wait;
  opacity: 0.7;
}

.submit-button {
  min-height: 46px;
  border: 1px solid #245ed8;
  border-radius: 10px;
  background: #245ed8;
  color: #fff;
  padding: 0.7rem 1.1rem;
  font: inherit;
  font-weight: 750;
  cursor: pointer;
  transition:
    transform 180ms ease,
    background 180ms ease,
    box-shadow 180ms ease;
}

.submit-button:hover:not(:disabled) {
  transform: translateY(-1px);
  background: #1d4fb7;
  box-shadow: 0 10px 22px rgba(36, 94, 216, 0.2);
}

.submit-button:focus-visible {
  outline: 3px solid rgba(36, 94, 216, 0.24);
  outline-offset: 2px;
}

.submit-button:disabled {
  cursor: wait;
  opacity: 0.7;
}

@media (max-width: 600px) {
  .form-grid {
    grid-template-columns: 1fr;
  }

  .form-actions {
    flex-direction: column-reverse;
  }

  .form-field-wide {
    grid-column: auto;
  }

  .form-actions,
  .cancel-button,
  .submit-button {
    width: 100%;
  }
}
</style>
