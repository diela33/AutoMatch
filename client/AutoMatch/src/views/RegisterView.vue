<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/authStore'

const authStore = useAuthStore()
const router = useRouter()
const email = ref('')
const password = ref('')
const phone = ref('')
const showContactInfo = ref(false)
const phoneError = ref('')

function isValidPhone(value) {
  const digits = value.replace(/\D/g, '')
  return /^\+?[0-9](?:[0-9(). -]*[0-9])?$/.test(value) &&
    digits.length >= 7 &&
    digits.length <= 15
}

async function submitRegistration() {
  if (authStore.isLoading) {
    return
  }

  const normalizedPhone = phone.value.trim()
  if (normalizedPhone && !isValidPhone(normalizedPhone)) {
    phoneError.value = 'Въведи валиден телефонен номер с 7 до 15 цифри.'
    return
  }

  phoneError.value = ''
  authStore.clearError()
  const user = await authStore.register({
    email: email.value,
    password: password.value,
    phone: normalizedPhone,
    showContactInfo: showContactInfo.value,
  })

  if (user) {
    await router.push({ name: 'cars' })
  }
}
</script>

<template>
  <main class="auth-page">
    <section class="auth-card" aria-labelledby="register-title">
      <span class="eyebrow">AutoMatch</span>
      <h1 id="register-title">Регистрация</h1>
      <p class="auth-intro">Създай профил, за да продължиш.</p>

      <form
        class="auth-form"
        :aria-busy="authStore.isLoading"
        @submit.prevent="submitRegistration"
      >
        <label class="form-field" for="register-email">
          Имейл
          <input
            id="register-email"
            v-model.trim="email"
            type="email"
            name="email"
            autocomplete="email"
            required
          />
        </label>

        <label class="form-field" for="register-phone">
          Телефон <span class="optional-label">(по избор)</span>
          <input
            id="register-phone"
            v-model.trim="phone"
            type="tel"
            name="phone"
            autocomplete="tel"
            inputmode="tel"
            maxlength="32"
            aria-describedby="register-phone-error"
            @input="phoneError = ''"
          />
          <span
            v-if="phoneError"
            id="register-phone-error"
            class="field-error"
            role="alert"
          >
            {{ phoneError }}
          </span>
        </label>

        <label class="form-field" for="register-password">
          Парола
          <input
            id="register-password"
            v-model="password"
            type="password"
            name="password"
            autocomplete="new-password"
            required
          />
        </label>

        <label class="consent-field">
          <input
            v-model="showContactInfo"
            type="checkbox"
            name="showContactInfo"
            required
          />
          <span>
            Съгласявам се имейлът ми и телефонът (ако е въведен) да бъдат
            публично показвани в обявите ми. Имейлът не е потвърден.
          </span>
        </label>

        <p v-if="authStore.errorMessage" class="form-error" role="alert">
          {{ authStore.errorMessage }}
        </p>

        <button class="submit-button" type="submit" :disabled="authStore.isLoading">
          {{ authStore.isLoading ? 'Регистрация...' : 'Регистрация' }}
        </button>
      </form>

      <p class="auth-switch">
        Вече имаш профил?
        <RouterLink :to="{ name: 'login' }">Влез</RouterLink>
      </p>
    </section>
  </main>
</template>

<style scoped>
.auth-page {
  min-height: calc(100vh - 76px);
  display: grid;
  place-items: center;
  padding: 2rem 1.25rem;
  background:
    radial-gradient(circle at 80% 18%, rgba(47, 123, 255, 0.14), transparent 22rem),
    linear-gradient(135deg, #f7f9fc 0%, #edf3fb 100%);
  color: #172033;
  box-sizing: border-box;
  font-family:
    Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

.auth-card {
  width: min(460px, 100%);
  border: 1px solid #dde7f4;
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.94);
  padding: clamp(1.75rem, 6vw, 3rem);
  box-shadow: 0 24px 60px rgba(49, 78, 125, 0.1);
  box-sizing: border-box;
}

.eyebrow {
  color: #245ed8;
  font-size: 0.82rem;
  font-weight: 800;
  letter-spacing: 0.11em;
  text-transform: uppercase;
}

h1 {
  margin: 0.45rem 0 0;
  font-size: clamp(2rem, 7vw, 2.7rem);
  line-height: 1.1;
  letter-spacing: -0.04em;
}

.auth-intro {
  margin: 0.75rem 0 0;
  color: #5d6678;
  line-height: 1.6;
}

.auth-form {
  display: grid;
  gap: 1.1rem;
  margin-top: 1.75rem;
}

.form-field {
  display: grid;
  gap: 0.45rem;
  color: #34425a;
  font-size: 0.95rem;
  font-weight: 700;
}

.form-field input {
  width: 100%;
  min-height: 48px;
  border: 1px solid #cbd7e8;
  border-radius: 10px;
  background: #fff;
  color: #172033;
  padding: 0.7rem 0.85rem;
  font: inherit;
  box-sizing: border-box;
}

.form-field input:focus-visible {
  border-color: #3978e6;
  outline: 3px solid rgba(36, 94, 216, 0.16);
}

.optional-label {
  color: #68738a;
  font-size: 0.85rem;
  font-weight: 400;
}

.field-error {
  color: #9c2f2f;
  font-size: 0.85rem;
  font-weight: 400;
}

.consent-field {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  color: #34425a;
  font-size: 0.9rem;
  line-height: 1.5;
}

.consent-field input {
  width: 18px;
  min-width: 18px;
  height: 18px;
  margin: 0.1rem 0 0;
  accent-color: #245ed8;
}

.consent-field input:focus-visible {
  outline: 3px solid rgba(36, 94, 216, 0.24);
  outline-offset: 2px;
}

.form-error {
  margin: 0;
  border: 1px solid #e8b4b4;
  border-radius: 10px;
  background: #fff7f7;
  color: #9c2f2f;
  padding: 0.75rem 0.85rem;
  line-height: 1.5;
}

.submit-button {
  min-height: 48px;
  border: 1px solid #245ed8;
  border-radius: 10px;
  background: #245ed8;
  color: #fff;
  padding: 0.75rem 1rem;
  font: inherit;
  font-weight: 750;
  cursor: pointer;
  transition:
    background 180ms ease,
    transform 180ms ease;
}

.submit-button:hover:not(:disabled) {
  transform: translateY(-1px);
  background: #1d4fb7;
}

.submit-button:focus-visible {
  outline: 3px solid rgba(36, 94, 216, 0.24);
  outline-offset: 2px;
}

.submit-button:disabled {
  cursor: wait;
  opacity: 0.7;
}

.auth-switch {
  margin: 1.4rem 0 0;
  color: #5d6678;
  text-align: center;
}

.auth-switch a {
  color: #245ed8;
  font-weight: 750;
  text-underline-offset: 3px;
}
</style>
