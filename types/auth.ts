export interface AuthUser {
  id: string
  email: string
  name: string | null
  createdAt: string
}

export interface AuthLoginBody {
  email: string
  password: string
}

export interface AuthRegisterBody {
  email: string
  password: string
  name?: string
}
