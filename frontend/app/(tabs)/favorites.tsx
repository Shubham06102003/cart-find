import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import api from '../../src/utils/api';
import VendorCard from '../../src/components/VendorCard';

export default function FavoritesScreen() {
  const { user } = useAuth();
  const [vendors, setVendors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [favSet, setFavSet] = useState<Set<string>>(new Set());

  const loadFavorites = useCallback(async () => {
    try {
      const res = await api.get('/api/favorites');
      setVendors(res.data);
      setFavSet(new Set(res.data.map((v: any) => v.vendor_id)));
    } catch {} finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { loadFavorites(); }, [loadFavorites]);

  const toggleFavorite = async (vendorId: string) => {
    try {
      await api.post(`/api/favorites/${vendorId}`);
      setVendors(prev => prev.filter(v => v.vendor_id !== vendorId));
      setFavSet(prev => { const n = new Set(prev); n.delete(vendorId); return n; });
    } catch {}
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Text style={styles.title}>Favorites</Text>

      {loading ? (
        <ActivityIndicator size="large" color="#E76F51" style={{ marginTop: 40 }} />
      ) : vendors.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="heart-outline" size={48} color="#A8A29E" />
          <Text style={styles.emptyTitle}>No favorites yet</Text>
          <Text style={styles.emptyText}>Save your favorite street food vendors</Text>
        </View>
      ) : (
        <FlatList
          data={vendors}
          keyExtractor={(item) => item.vendor_id}
          renderItem={({ item, index }) => (
            <VendorCard
              vendor={item}
              index={index}
              onFavoriteToggle={toggleFavorite}
              isFavorited={favSet.has(item.vendor_id)}
            />
          )}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 16 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadFavorites(); }} tintColor="#E76F51" />}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF9', padding: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#1C1917', marginBottom: 16 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#1C1917', marginTop: 12 },
  emptyText: { fontSize: 14, color: '#A8A29E', marginTop: 4 },
});
