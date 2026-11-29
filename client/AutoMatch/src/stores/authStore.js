import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

import {
  getUserData,
  loginUser,
  logoutUser,
  registerUser,
  updateContactSettings as updateContactSettingsRequest,
} from '../services/authService'

function readSavedUser() {
  const savedUser = localStorage.getItem('user')

  if (!savedUser) {
    return null
  }

  try {
    return JSON.parse(savedUser)
  } catch {
    localStorage.removeItem('user')
    return null
  }
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref(readSavedUser())
  const accessToken = ref(localStorage.getItem('accessToken') || '')
  const isSessionValid = ref(false)
  const isLoading = ref(false)
  const errorMessage = ref('')
  let sessionInitializationPromise = null

  const isAuthenticated = computed(
    () => Boolean(accessToken.value) && isSessionValid.value,
  )

  function saveUserData(userData) {
    user.value = userData
    accessToken.value = userData.accessToken
    isSessionValid.value = true

    localStorage.setItem('user', JSON.stringify(userData))
    localStorage.setItem('accessToken', userData.accessToken)
  }

  function clearUserData() {
    user.value = null
    accessToken.value = ''
    isSessionValid.value = false

    localStorage.removeItem('user')
    localStorage.removeItem('accessToken')
  }

  function getErrorMessage(error) {
    return error.message || 'Неочаквана грешка.'
  }

  async function register(userData) {
    isLoading.value = true
    errorMessage.value = ''

    try {
      const response = await registerUser(userData)
      saveUserData(response.data)
      return response.data
    } catch (error) {
      errorMessage.value = getErrorMessage(error)
      return null
    } finally {
      isLoading.value = false
    }
  }

  async function login(userData) {
    isLoading.value = true
    errorMessage.value = ''

    try {
      const response = await loginUser(userData)
      saveUserData(response.data)
      return response.data
    } catch (error) {
      errorMessage.value = getErrorMessage(error)
      return null
    } finally {
      isLoading.value = false
    }
  }

  async function logout() {
    isLoading.value = true
    errorMessage.value = ''

    try {
      if (accessToken.value) {
        await logoutUser(accessToken.value)
      }

      clearUserData()
      return true
    } catch (error) {
      errorMessage.value = getErrorMessage(error)
      clearUserData()
      return false
    } finally {
      isLoading.value = false
    }
  }

  async function updateContactSettings(settings) {
    if (!isAuthenticated.value || !accessToken.value) {
      errorMessage.value = 'Трябва да влезеш, за да промениш настройките за контакти.'
      return null
    }
    if (isLoading.value) {
      return null
    }

    isLoading.value = true
    errorMessage.value = ''

    try {
      const updatedSettings = await updateContactSettingsRequest(
        settings,
        accessToken.value,
      )
      const phone = updatedSettings?.phone
      if (
        !updatedSettings ||
        typeof updatedSettings.showContactInfo !== 'boolean' ||
        (phone !== undefined && phone !== null && typeof phone !== 'string')
      ) {
        throw new Error('Сървърът върна невалидни настройки за контакти.')
      }

      const updatedUser = {
        ...(user.value || {}),
        showContactInfo: updatedSettings.showContactInfo,
        phone: typeof phone === 'string' ? phone : '',
      }
      user.value = updatedUser
      localStorage.setItem('user', JSON.stringify(updatedUser))
      return {
        showContactInfo: updatedSettings.showContactInfo,
        phone: typeof phone === 'string' ? phone : '',
      }
    } catch (error) {
      errorMessage.value = getErrorMessage(error)
      return null
    } finally {
      isLoading.value = false
    }
  }

  async function getUserDataFromServer() {
    if (!accessToken.value) {
      clearUserData()
      return null
    }

    isSessionValid.value = false
    isLoading.value = true
    errorMessage.value = ''

    try {
      const response = await getUserData(accessToken.value)
      user.value = response.data
      isSessionValid.value = true
      localStorage.setItem('user', JSON.stringify(response.data))
      return response.data
    } catch (error) {
      errorMessage.value = getErrorMessage(error)

      if (error.status === 401 || error.status === 403) {
        clearUserData()
      }

      return null
    } finally {
      isLoading.value = false
    }
  }

  function initializeSession() {
    if (!sessionInitializationPromise) {
      sessionInitializationPromise = getUserDataFromServer()
    }

    return sessionInitializationPromise
  }

  function clearError() {
    errorMessage.value = ''
  }

  return {
    user,
    accessToken,
    isSessionValid,
    isAuthenticated,
    isLoading,
    errorMessage,
    register,
    login,
    logout,
    updateContactSettings,
    getUserData: getUserDataFromServer,
    initializeSession,
    clearError,
  }
})
