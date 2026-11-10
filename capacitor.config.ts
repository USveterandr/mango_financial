import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.budgetwise.ai',
  appName: 'BudgetWise AI',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
