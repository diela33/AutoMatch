import api from './api'

export async function getAllParts() {
  try {
    const response = await api.get('/data/parts')
    return response.data
  } catch (error) {
    console.error('Грешка при зареждане на частите:', error)
    throw error
  }
}

export async function getMyParts(ownerId, accessToken) {
  try {
    const response = await api.get('/data/parts', {
      params: {
        where: `_ownerId="${ownerId}"`,
      },
      headers: {
        'X-Authorization': accessToken,
      },
    })
    return response.data
  } catch (error) {
    console.error('Грешка при зареждане на личните обяви за части:', error)
    throw error
  }
}

export async function getPartById(id) {
  try {
    const response = await api.get(`/data/parts/${encodeURIComponent(id)}`)
    return response.data
  } catch (error) {
    console.error('Грешка при зареждане на обявата за част:', error)
    throw error
  }
}

export async function createPart(partData, accessToken) {
  try {
    const response = await api.post('/data/parts', partData, {
      headers: {
        'X-Authorization': accessToken,
      },
    })
    return response.data
  } catch (error) {
    console.error('Грешка при създаване на обявата за част:', error)
    throw error
  }
}

export async function updatePart(id, partData, accessToken) {
  try {
    const response = await api.put(
      `/data/parts/${encodeURIComponent(id)}`,
      partData,
      {
        headers: {
          'X-Authorization': accessToken,
        },
      },
    )
    return response.data
  } catch (error) {
    console.error('Грешка при редактиране на обявата за част:', error)
    throw error
  }
}

export async function deletePart(id, accessToken) {
  try {
    const response = await api.delete(
      `/data/parts/${encodeURIComponent(id)}`,
      {
        headers: {
          'X-Authorization': accessToken,
        },
      },
    )

    if (
      response.status !== 200 ||
      !response.data ||
      typeof response.data !== 'object' ||
      typeof response.data._deletedOn !== 'number'
    ) {
      throw new Error('Сървърът не потвърди изтриването на обявата за част.')
    }

    return response.data
  } catch (error) {
    console.error('Грешка при изтриване на обявата за част:', error)
    throw error
  }
}

export async function getPartContact(id) {
  try {
    const response = await api.get(
      `/users/contact/parts/${encodeURIComponent(id)}`,
    )
    return response.data
  } catch (error) {
    console.error('Грешка при зареждане на контактите на продавача:', error)
    throw error
  }
}
