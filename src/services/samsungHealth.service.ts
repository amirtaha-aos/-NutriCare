import apiClient from './api.config';

export interface SamsungHealthData {
  date: string;
  steps?: number;
  distance?: number;
  caloriesBurned?: number;
  activeMinutes?: number;
  heartRate?: {
    min?: number;
    max?: number;
    average?: number;
  };
  sleep?: {
    duration?: number;
    startTime?: string;
    endTime?: string;
    deepSleep?: number;
    lightSleep?: number;
    remSleep?: number;
  };
  exercises?: Array<{
    type: string;
    name: string;
    startTime: string;
    endTime: string;
    duration: number;
    caloriesBurned: number;
    distance?: number;
  }>;
}

export interface SamsungHealthStats {
  dailyStats: Array<{
    _id: string;
    date: string;
    steps: number;
    distance: number;
    caloriesBurned: number;
    activeMinutes: number;
    heartRate?: {
      min?: number;
      max?: number;
      average?: number;
    };
    sleep?: {
      duration?: number;
    };
  }>;
  aggregated: {
    totalSteps: number;
    totalDistance: number;
    totalCalories: number;
    totalActiveMinutes: number;
    avgHeartRate: number;
    totalSleepMinutes: number;
    days: number;
  };
}

class SamsungHealthService {
  async syncHealthData(data: SamsungHealthData): Promise<any> {
    const response = await apiClient.post('/samsung-health/sync', data);
    return response.data.data;
  }

  async getHealthStats(startDate?: string, endDate?: string): Promise<SamsungHealthStats> {
    const response = await apiClient.get('/samsung-health/stats', {
      params: { startDate, endDate },
    });
    return response.data.data;
  }

  async getLastSyncTime(): Promise<{ lastSyncedAt: string | null }> {
    const response = await apiClient.get('/samsung-health/last-sync');
    return response.data.data;
  }

  async checkAvailability(): Promise<boolean> { return false; }
  async requestPermissions(): Promise<boolean> { return false; }
  async fetchDailyData(_date: Date): Promise<SamsungHealthData> { throw new Error('Samsung Health is not connected.'); }
}
export default new SamsungHealthService();
