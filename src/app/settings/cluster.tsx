// SNIFF — cluster settings route (Fix 3).
// Renders the template's existing SettingsFeatureCluster component, which
// was previously orphaned (nothing linked to it). Reachable from the Wallet
// screen ("Cluster settings") and from the cluster switcher's own
// "Cluster settings" item, which pushes /settings/cluster.

import { SettingsFeatureCluster } from '../../features/settings/settings-feature-cluster'

export default function ClusterSettingsScreen() {
  return <SettingsFeatureCluster />
}
