<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/authStore'

const authStore = useAuthStore()
const route = useRoute()
const router = useRouter()
const email = ref('')
const password = ref('')

async function submitLogin() {
  if (authStore.isLoading) {
    return
  }

  authStore.clearError()
  const user = await authStore.login({
    email: email.value,
    password: password.value,
  })

  if (user) {
    const redirect = route.query.redirect
    const destination =
      typeof redirect === 'string' &&
      redirect.startsWith('/') &&
      !redirect.startsWith('//')
        ? redirect
        : { name: 'cars' }

    await router.push(destination)
  }
}
</script>

<template>
  <main class="auth-page">
    <section class="auth-card" aria-labelledby="login-title">
      <span class="eyebrow">AutoMatch</span>
      <h1 id="login-title">Вход</h1>
      <p class="auth-intro">Влез в профила си, за да продължиш.</p>

      <form class="auth-form" :aria-busy="authStore.isLoading" @submit.prevent="submitLogin">
        <label class="form-field" for="login-email">
          Имейл
          <input
            id="login-email"
            v-model.trim="email"
            type="email"
            name="email"
            autocomplete="email"
            required
          />
        </label>

        <label class="form-field" for="login-password">
          Парола
          <input
            id="login-password"
            v-model="password"
            type="password"
            name="password"
            autocomplete="current-password"
            required
          />
        </label>

        <p v-if="authStore.errorMessage" class="form-error" role="alert">
          {{ authStore.errorMessage }}
        </p>

        <button class="submit-button" type="submit" :disabled="authStore.isLoading">
          {{ authStore.isLoading ? 'Влизане...' : 'Вход' }}
        </button>
      </form>

      <p class="auth-switch">
        Нямаш профил?
        <RouterLink :to="{ name: 'register' }">Регистрирай се</RouterLink>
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
