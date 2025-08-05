export interface ShopOwner {
  id?: string;
  name: string;
  email: string;
  phone: string;
  shopName: string;
  address: string;
  password: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: ShopOwner;
} 