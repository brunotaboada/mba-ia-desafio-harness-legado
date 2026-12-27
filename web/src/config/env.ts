const apiUrl: string | undefined = import.meta.env.VITE_API_URL

// Sem endereço padrão: um front que adivinha pode falar com a API de outra cópia.
if (!apiUrl) throw new Error('VITE_API_URL não definida. Suba o Balcão com: node scripts/subir.mjs')

export const API_URL = apiUrl
