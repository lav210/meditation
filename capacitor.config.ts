import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.meditation.app',
  appName: 'Медитации',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
