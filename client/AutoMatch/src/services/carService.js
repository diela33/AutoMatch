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
