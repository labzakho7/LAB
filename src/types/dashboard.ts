export interface KPIStats {
  title: string;
  value: string | number;
  change: number;
  trend: 'up' | 'down' | 'neutral';
  icon: string;
}

export interface Transaction {
  id: string;
  customer: string;
  amount: number;
  status: 'completed' | 'pending' | 'failed';
  date: string;
  category: string;
}

export interface ChartData {
  name: string;
  revenue: number;
  users: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  role: 'admin' | 'supervisor' | 'editor' | 'viewer' | 'user' | 'manager';
}

export interface Supervisor {
  id: string;
  name: string;
  code: string;
  notes?: string;
  createdAt: any;
}
