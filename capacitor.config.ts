import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.rafaelpalvador.pratocerto',
  appName: 'PratoCerto',
  webDir: 'dist',
  android: {
    backgroundColor: '#F7F5F0',
    allowMixedContent: false,
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'native',
      style: 'LIGHT',
    },
  },
}

export default config
