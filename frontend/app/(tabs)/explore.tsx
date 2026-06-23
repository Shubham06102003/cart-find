import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TextInput, FlatList,
  TouchableOpacity, ActivityIndicator, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import api from '../../src/utils/api';
import VendorCard from '../../src/components/VendorCard';
import VendorMenuManager from '../../src/components/VendorMenuManager';

export default function ExploreScreen() {
  const { isVendorMode } = useAuth();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [vendors, setVendors] = useState<any[]>([]);
  const [menuResults, setMenuResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [allVendors, setAllVendors] = useState<any[]>([]);
  const [initLoading, setInitLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const res = await api.get('/api/vendors/all');
      setAllVendors(res.data);
    } catch {} finally { setInitLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const search = async (q: string) => {
    setQuery(q);
    if (!q.trim()) { setVendors([]); setMenuResults([]); return; }
    setLoading(true);
    try {
      const res = await api.get(`/api/search?q=${encodeURIComponent(q)}`);
      setVendors(res.data.vendors);
      setMenuResults(res.data.menu_items);
    } catch {} finally { setLoading(false); }
  };

  if (isVendorMode) return <VendorMenuManager />;

  const displayVendors = query.trim() ? vendors : allVendors;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Text style={styles.title}>Explore</Text>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={20} color="#A8A29E" />
        <TextInput
          testID="search-input"
          style={styles.searchInput}
          placeholder="Search food or vendors..."
          placeholderTextColor="#A8A29E"
          value={query}
          onChangeText={search}
        />
        {query ? (
          <TouchableOpacity testID="clear-search-btn" onPress={() => search('')}>
            <Ionicons name="close-circle" size={20} color="#A8A29E" />
          </TouchableOpacity>
        ) : null}
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#E76F51" style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={displayVendors}
          keyExtractor={(item) => item.vendor_id}
          renderItem={({ item, index }) => <VendorCard vendor={item} index={index} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadAll(); }} tintColor="#E76F51" />}
          ListHeaderComponent={
            query.trim() && menuResults.length > 0 ? (
              <View style={styles.menuSection}>
                <Text style={styles.sectionTitle}>Menu Items</Text>
                {menuResults.map((item, idx) => (
                  <TouchableOpacity
                    key={item.item_id || idx}
                    testID={`menu-result-${item.item_id}`}
                    style={styles.menuResultCard}
                    onPress={() => router.push(`/vendor-detail/${item.vendor_id}` as any)}
                  >
                    <View style={[styles.vegDot, { backgroundColor: item.is_veg ? '#10B981' : '#EF4444' }]} />
                    <View style={styles.menuResultInfo}>
                      <Text style={styles.menuResultName}>{item.name}</Text>
                      <Text style={styles.menuResultVendor}>{item.vendor_name}</Text>
                    </View>
                    <Text style={styles.menuResultPrice}>₹{item.price}</Text>
                  </TouchableOpacity>
                ))}
                {displayVendors.length > 0 && <Text style={styles.sectionTitle}>Vendors</Text>}
              </View>
            ) : null
          }
          ListEmptyComponent={
            !initLoading ? (
              <View style={styles.empty}>
                <Ionicons name="search-outline" size={40} color="#A8A29E" />
                <Text style={styles.emptyText}>{query.trim() ? 'No results found' : 'No vendors available'}</Text>
              </View>
            ) : null
          }
          contentContainerStyle={{ paddingBottom: 16 }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF9', padding: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#1C1917', marginBottom: 16 },
  searchWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 14, paddingHorizontal: 14, borderWidth: 1, borderColor: '#E7E5E4', marginBottom: 16, height: 48 },
  searchInput: { flex: 1, fontSize: 16, color: '#1C1917', marginLeft: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1C1917', marginBottom: 10, marginTop: 8 },
  menuSection: { marginBottom: 8 },
  menuResultCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#F5F5F4' },
  vegDot: { width: 10, height: 10, borderRadius: 5, marginRight: 10 },
  menuResultInfo: { flex: 1 },
  menuResultName: { fontSize: 15, fontWeight: '600', color: '#1C1917' },
  menuResultVendor: { fontSize: 12, color: '#A8A29E', marginTop: 2 },
  menuResultPrice: { fontSize: 15, fontWeight: '700', color: '#E76F51' },
  empty: { alignItems: 'center', marginTop: 40 },
  emptyText: { fontSize: 15, color: '#A8A29E', marginTop: 8 },
});
