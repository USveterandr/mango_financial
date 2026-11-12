import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mangofinance.app',
  appName: 'Mango',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
