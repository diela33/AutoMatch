import api from './api'

export async function getAllCars() {
  try {
    const response = await api.get('/data/cars')
    return response.data
  } catch (error) {
    console.error('Грешка при зареждане на автомобилите:', error)
    throw error
  }
}

export async function getCarById(id) {
  try {
    const response = await api.get(`/data/cars/${encodeURIComponent(id)}`)
    return response.data
  } catch (error) {
    console.error('Грешка при зареждане на автомобилната обява:', error)
    throw error
  }
}

export async function getSellerContacts(carId) {
  try {
    const response = await api.get(`/users/contact/${encodeURIComponent(carId)}`)
    return response.data
  } catch (error) {
    console.error('Грешка при зареждане на контактите на продавача:', error)
    throw error
  }
}

export async function updateContactSettings(settings, accessToken) {
  try {
    const response = await api.patch('/users/contact-settings', settings, {
      headers: {
        'X-Authorization': accessToken,
      },
    })
    return response.data
  } catch (error) {
    console.error('Грешка при промяна на настройките за контакти:', error)
    throw error
  }
}

export async function getMyCars(ownerId, accessToken) {
  try {
    const response = await api.get('/data/cars', {
      params: {
        where: `_ownerId="${ownerId}"`,
      },
      headers: {
        'X-Authorization': accessToken,
      },
    })
    return response.data
  } catch (error) {
    console.error('Грешка при зареждане на личните автомобилни обяви:', error)
    throw error
  }
}

export async function createCar(data, accessToken) {
  try {
    const response = await api.post('/data/cars', data, {
      headers: {
        'X-Authorization': accessToken,
      },
    })
    return response.data
  } catch (error) {
    console.error('Грешка при създаване на автомобилната обява:', error)
    throw error
  }
}

export async function updateCar(id, carData, accessToken) {
  try {
    const response = await api.put(`/data/cars/${id}`, carData, {
      headers: {
        'X-Authorization': accessToken,
      },
    })
    return response.data
  } catch (error) {
    console.error('Грешка при редактиране на автомобилната обява:', error)
    throw error
  }
}

export async function deleteCar(id, accessToken) {
  try {
    const response = await api.delete(`/data/cars/${encodeURIComponent(id)}`, {
      headers: {
        'X-Authorization': accessToken,
      },
    })

    if (
      response.status !== 200 ||
      !response.data ||
      typeof response.data !== 'object' ||
      typeof response.data._deletedOn !== 'number'
    ) {
      throw new Error('Сървърът не потвърди изтриването на обявата.')
    }

    return response.data
  } catch (error) {
    console.error('Грешка при изтриване на автомобилната обява:', error)
    throw error
  }
}
