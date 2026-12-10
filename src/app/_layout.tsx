import '../global.css'

import { Tabs } from 'expo-router/js-tabs'
import { AppProviders } from '@/features/core/data-access/app-providers'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { SniffIcon } from '../components/SniffIcon'

export default function Layout() {
  return (
    <AppProviders>
      <AppTabs />
    </AppProviders>
  )
}

function AppTabs() {
  const { backgroundColor, mutedColor, tintColor } = useTheme()

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: '#0D1217' },
        tabBarActiveTintColor: '#4BCC00',
        tabBarHideOnKeyboard: true,
        tabBarInactiveTintColor: mutedColor,
        tabBarStyle: {
          backgroundColor,
          borderTopColor: '#1E2E28',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          tabBarIcon: ({ color, size }) => (
            <SniffIcon name="scan" size={size} color={color as string} />
          ),
          title: 'Scan',
        }}
      />
      <Tabs.Screen
        name="deathwatch"
        options={{
          tabBarIcon: ({ color, size }) => (
            <SniffIcon name="deathwatch" size={size} color={color as string} />
          ),
          title: 'Death Watch',
        }}
      />
      <Tabs.Screen
        name="watchlist"
        options={{
          tabBarIcon: ({ color, size }) => (
            <SniffIcon name="watchlist" size={size} color={color as string} />
          ),
          title: 'Watchlist',
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          tabBarIcon: ({ color, size }) => (
            <SniffIcon name="history" size={size} color={color as string} />
          ),
          title: 'History',
        }}
      />
      <Tabs.Screen
        name="wallet"
        options={{
          tabBarIcon: ({ color, size }) => (
            <SniffIcon name="wallet" size={size} color={color as string} />
          ),
          title: 'Wallet',
        }}
      />
      <Tabs.Screen name="verdict" options={{ href: null }} />
      <Tabs.Screen name="alerts" options={{ href: null }} />
      <Tabs.Screen name="trending" options={{ href: null }} />
      {/* Fix 3: cluster settings route (reachable from Wallet screen). */}
      <Tabs.Screen name="settings/cluster" options={{ href: null }} />
      {/* Fix 6: local wallet creation screen (reachable from Wallet screen). */}
      <Tabs.Screen name="wallet-create" options={{ href: null }} />
    </Tabs>
  )
}
