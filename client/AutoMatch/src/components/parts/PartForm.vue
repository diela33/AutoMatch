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
const maxImageSize = 2 * 1024 * 1024

function emptyForm() {
  return {
    title: '',
    brand: '',
    category: '',
    compatibleVehicle: '',
    price: '',
    condition: '',
    description: '',
    imageUrl: '',
  }
}

const form = reactive(emptyForm())
const manualImageUrl = ref('')
const uploadedImageDataUrl = ref('')
const imageUploadError = ref('')
const imagePreviewError = ref(false)
const isReadingImage = ref(false)
const submissionPending = ref(false)
const imageFileInput = ref(null)
const fieldErrors = reactive({
  title: '',
  brand: '',
  category: '',
  price: '',
  condition: '',
  description: '',
  imageUrl: '',
})
let activeFileReader = null
let hasObservedSubmission = false

const previewImageUrl = computed(
  () => uploadedImageDataUrl.value || manualImageUrl.value.trim(),
)

watch(manualImageUrl, (value) => {
  if (uploadedImageDataUrl.value) {
    uploadedImageDataUrl.value = ''
  }

  form.imageUrl = value.trim()
  imagePreviewError.value = false
  fieldErrors.imageUrl = ''
})

watch(
  () => props.isSubmitting,
  (isSubmitting) => {
    if (isSubmitting) {
      hasObservedSubmission = true
    } else if (hasObservedSubmission) {
      hasObservedSubmission = false
      submissionPending.value = false
    }
  },
)

function stopReadingImage() {
  if (activeFileReader) {
    const reader = activeFileReader
    activeFileReader = null
    reader.abort()
  }

  isReadingImage.value = false
}

onBeforeUnmount(stopReadingImage)

function clearFieldErrors() {
  for (const field of Object.keys(fieldErrors)) {
    fieldErrors[field] = ''
  }
}

function populateForm(initialData) {
  stopReadingImage()
  uploadedImageDataUrl.value = ''
  imageUploadError.value = ''
  imagePreviewError.value = false
  submissionPending.value = false

  Object.assign(form, {
    ...emptyForm(),
    ...(initialData
      ? {
          title: initialData.title ?? '',
          brand: initialData.brand ?? '',
          category: initialData.category ?? '',
          compatibleVehicle: initialData.compatibleVehicle ?? '',
          price: initialData.price ?? '',
          condition: initialData.condition ?? '',
          description: initialData.description ?? '',
          imageUrl: initialData.imageUrl ?? '',
        }
      : {}),
  })
  manualImageUrl.value = initialData?.imageUrl ?? ''
  clearFieldErrors()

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

function isValidImageUrl(value) {
  const imageUrl = value.trim()
  if (!imageUrl) return true

  if (/^data:/i.test(imageUrl)) {
    const match =
      /^data:image\/[a-z0-9.+-]+;base64,([a-z0-9+/]+={0,2})$/i.exec(imageUrl)
    if (!match) return false

    const base64 = match[1]
    if (base64.length % 4 !== 0) return false

    try {
      const decodedImage = atob(base64)
      return (
        decodedImage.length <= maxImageSize &&
        btoa(decodedImage).replace(/=+$/, '') === base64.replace(/=+$/, '')
      )
    } catch {
      return false
    }
  }

  try {
    const url = new URL(imageUrl)
    return ['http:', 'https:'].includes(url.protocol) && Boolean(url.hostname)
  } catch {
    return false
  }
}

function validateForm() {
  clearFieldErrors()

  for (const field of ['title', 'brand', 'category', 'description']) {
    if (!String(form[field]).trim()) {
      fieldErrors[field] = 'Това поле е задължително.'
    }
  }

  const price = Number(form.price)
  if (
    form.price === '' ||
    !Number.isFinite(price) ||
    price < 0
  ) {
    fieldErrors.price = 'Въведи валидна неотрицателна цена.'
  }

  if (!['new', 'used'].includes(form.condition)) {
    fieldErrors.condition = 'Избери състояние на частта.'
  }

  const imageUrl = uploadedImageDataUrl.value || manualImageUrl.value
  if (!isValidImageUrl(imageUrl)) {
    fieldErrors.imageUrl = 'Въведи валиден HTTP(S) адрес или image Data URL.'
  }

  return !Object.values(fieldErrors).some(Boolean)
}

function submitForm() {
  if (props.isSubmitting || submissionPending.value || isReadingImage.value) {
    return
  }

  if (!validateForm()) return

  const partData = {
    title: form.title.trim(),
    brand: form.brand.trim(),
    category: form.category.trim(),
    compatibleVehicle: form.compatibleVehicle.trim(),
    price: Number(form.price),
    condition: form.condition,
    description: form.description.trim(),
    imageUrl: uploadedImageDataUrl.value || manualImageUrl.value.trim(),
  }

  submissionPending.value = true
  emit('submit', partData)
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
  imagePreviewError.value = false

  const file = event.target.files?.[0]
  if (!file) return

  if (!file.type.toLowerCase().startsWith('image/')) {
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
  manualImageUrl.value = ''
  form.imageUrl = ''
  imageUploadError.value = ''
  imagePreviewError.value = false
  resetImageFileInput()
}

function resetForm() {
  populateForm(props.mode === 'edit' ? props.initialData : null)
}

function releaseSubmission() {
  if (!props.isSubmitting) {
    submissionPending.value = false
  }
}

defineExpose({ resetForm, releaseSubmission })
</script>

<template>
  <section class="part-form-panel" aria-labelledby="part-form-title">
    <div class="form-heading">
      <span class="eyebrow">
        {{ props.mode === 'edit' ? 'Редактиране' : 'Нова обява' }}
      </span>
      <h2 id="part-form-title">
        {{ props.mode === 'edit' ? 'Редактирай част' : 'Добави авточаст' }}
      </h2>
      <p>Попълни основните данни за частта, която предлагаш.</p>
    </div>

    <form
      class="part-form"
      :aria-busy="props.isSubmitting || isReadingImage"
      @submit.prevent="submitForm"
    >
      <div class="form-grid">
        <label class="form-field" for="part-title">
          Заглавие
          <input
            id="part-title"
            v-model.trim="form.title"
            name="title"
            type="text"
            autocomplete="off"
            required
            :disabled="props.isSubmitting || submissionPending"
            :aria-invalid="Boolean(fieldErrors.title)"
            aria-describedby="part-title-error"
          />
          <span
            v-if="fieldErrors.title"
            id="part-title-error"
            class="field-error"
            role="alert"
          >
            {{ fieldErrors.title }}
          </span>
        </label>

        <label class="form-field" for="part-brand">
          Марка
          <input
            id="part-brand"
            v-model.trim="form.brand"
            name="brand"
            type="text"
            autocomplete="off"
            required
            :disabled="props.isSubmitting || submissionPending"
            :aria-invalid="Boolean(fieldErrors.brand)"
            aria-describedby="part-brand-error"
          />
          <span
            v-if="fieldErrors.brand"
            id="part-brand-error"
            class="field-error"
            role="alert"
          >
            {{ fieldErrors.brand }}
          </span>
        </label>

        <label class="form-field" for="part-category">
          Категория
          <input
            id="part-category"
            v-model.trim="form.category"
            name="category"
            type="text"
            autocomplete="off"
            required
            :disabled="props.isSubmitting || submissionPending"
            :aria-invalid="Boolean(fieldErrors.category)"
            aria-describedby="part-category-error"
          />
          <span
            v-if="fieldErrors.category"
            id="part-category-error"
            class="field-error"
            role="alert"
          >
            {{ fieldErrors.category }}
          </span>
        </label>

        <label class="form-field" for="part-compatible-vehicle">
          Съвместим автомобил
          <input
            id="part-compatible-vehicle"
            v-model.trim="form.compatibleVehicle"
            name="compatibleVehicle"
            type="text"
            autocomplete="off"
            :disabled="props.isSubmitting || submissionPending"
          />
        </label>

        <label class="form-field" for="part-price">
          Цена
          <input
            id="part-price"
            v-model="form.price"
            name="price"
            type="number"
            min="0"
            step="any"
            required
            :disabled="props.isSubmitting || submissionPending"
            :aria-invalid="Boolean(fieldErrors.price)"
            aria-describedby="part-price-error"
          />
          <span
            v-if="fieldErrors.price"
            id="part-price-error"
            class="field-error"
            role="alert"
          >
            {{ fieldErrors.price }}
          </span>
        </label>

        <label class="form-field" for="part-condition">
          Състояние
          <select
            id="part-condition"
            v-model="form.condition"
            name="condition"
            required
            :disabled="props.isSubmitting || submissionPending"
            :aria-invalid="Boolean(fieldErrors.condition)"
            aria-describedby="part-condition-error"
          >
            <option disabled value="">Избери състояние</option>
            <option value="new">Нова</option>
            <option value="used">Употребявана</option>
          </select>
          <span
            v-if="fieldErrors.condition"
            id="part-condition-error"
            class="field-error"
            role="alert"
          >
            {{ fieldErrors.condition }}
          </span>
        </label>

        <label class="form-field form-field-wide" for="part-description">
          Описание
          <textarea
            id="part-description"
            v-model.trim="form.description"
            name="description"
            rows="4"
            required
            :disabled="props.isSubmitting || submissionPending"
            :aria-invalid="Boolean(fieldErrors.description)"
            aria-describedby="part-description-error"
          ></textarea>
          <span
            v-if="fieldErrors.description"
            id="part-description-error"
            class="field-error"
            role="alert"
          >
            {{ fieldErrors.description }}
          </span>
        </label>

        <label class="form-field form-field-wide" for="part-image-url">
          URL на снимка <span class="optional-label">(по избор)</span>
          <input
            id="part-image-url"
            v-model.trim="manualImageUrl"
            name="imageUrl"
            :type="
              uploadedImageDataUrl || manualImageUrl.startsWith('data:image/')
                ? 'text'
                : 'url'
            "
            placeholder="https://example.com/part.jpg"
            :disabled="props.isSubmitting || submissionPending"
            :aria-invalid="Boolean(fieldErrors.imageUrl)"
            aria-describedby="part-image-url-error"
          />
          <span
            v-if="fieldErrors.imageUrl"
            id="part-image-url-error"
            class="field-error"
            role="alert"
          >
            {{ fieldErrors.imageUrl }}
          </span>
        </label>

        <div class="form-field form-field-wide">
          <label for="part-image-file">
            Избери снимка от устройство
            <span class="optional-label">(по избор, до 2 MiB)</span>
          </label>
          <input
            id="part-image-file"
            ref="imageFileInput"
            name="imageFile"
            type="file"
            accept="image/*"
            :disabled="
              props.isSubmitting || submissionPending || isReadingImage
            "
            @change="handleImageFileChange"
          />
          <p v-if="isReadingImage" class="image-upload-status" role="status">
            Зареждане на снимката...
          </p>
          <p v-if="imageUploadError" class="image-upload-error" role="alert">
            {{ imageUploadError }}
          </p>
          <div v-if="previewImageUrl" class="image-preview">
            <img
              v-if="!imagePreviewError"
              :src="previewImageUrl"
              alt="Преглед на снимката"
              @error="imagePreviewError = true"
            />
            <p v-else class="image-preview-error" role="status">
              Снимката не може да бъде заредена.
            </p>
            <button
              class="remove-image-button"
              type="button"
              :disabled="props.isSubmitting || submissionPending"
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
          :disabled="props.isSubmitting || submissionPending"
          @click="emit('cancel')"
        >
          Отказ
        </button>
        <button
          class="submit-button"
          type="submit"
          :disabled="
            props.isSubmitting || submissionPending || isReadingImage
          "
        >
          {{
            isReadingImage
              ? 'Зареждане на снимката...'
              : props.isSubmitting || submissionPending
                ? 'Запазване...'
                : props.mode === 'edit'
                  ? 'Запази промените'
                  : 'Публикувай обявата'
          }}
        </button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.part-form-panel {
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

.part-form {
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
.form-field select,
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
.form-field select:focus-visible,
.form-field textarea:focus-visible {
  border-color: #3978e6;
  outline: 3px solid rgba(36, 94, 216, 0.16);
}

.field-error,
.image-upload-error,
.image-preview-error {
  color: #b42318;
  font-size: 0.85rem;
  font-weight: 400;
}

.image-upload-status {
  margin: 0;
  color: #68738a;
  font-size: 0.85rem;
  font-weight: 400;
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

.image-preview-error {
  margin: 0;
}

.remove-image-button,
.cancel-button {
  min-height: 40px;
  border: 1px solid #cbd7e8;
  border-radius: 9px;
  background: #fff;
  color: #34425a;
  padding: 0.55rem 0.8rem;
  font: inherit;
  cursor: pointer;
}

.remove-image-button:focus-visible,
.cancel-button:focus-visible {
  outline: 3px solid rgba(36, 94, 216, 0.24);
  outline-offset: 2px;
}

.remove-image-button:disabled,
.cancel-button:disabled {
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
  border-radius: 10px;
  padding: 0.7rem 1.1rem;
  font-weight: 700;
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
