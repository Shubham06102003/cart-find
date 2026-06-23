import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Platform, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import api from '../../src/utils/api';
import VendorCard from '../../src/components/VendorCard';
import VendorDashboard from '../../src/components/VendorDashboard';
import { generateMapHtml } from '../../src/utils/mapHelper';
import * as Location from 'expo-location';

let WebView: any = null;
if (Platform.OS !== 'web') {
  WebView = require('react-native-webview').default;
}

export default function HomeScreen() {
  const { user, isVendorMode } = useAuth();
  const router = useRouter();
  const [vendors, setVendors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userLat, setUserLat] = useState(28.6139);
  const [userLng, setUserLng] = useState(77.2090);
  const [userAddress, setUserAddress] = useState('');
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [showMap, setShowMap] = useState(true);
  const [fullScreenMap, setFullScreenMap] = useState(false);

  const getUserLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({});
        setUserLat(loc.coords.latitude);
        setUserLng(loc.coords.longitude);
        try {
          const results = await Location.reverseGeocodeAsync({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
          if (results[0]) {
            const r = results[0];
            setUserAddress([r.name, r.street, r.city].filter(Boolean).join(', '));
          }
        } catch {}
      }
    } catch {}
  }, []);

  const loadVendors = useCallback(async () => {
    try {
      const res = await api.get(`/api/vendors/nearby?lat=${userLat}&lng=${userLng}&radius=50`);
      const sorted = res.data.sort((a: any, b: any) => {
        if (a.is_promoted && !b.is_promoted) return -1;
        if (!a.is_promoted && b.is_promoted) return 1;
        return 0;
      });
      setVendors(sorted);
    } catch {} finally { setLoading(false); setRefreshing(false); }
  }, [userLat, userLng]);

  const loadFavorites = useCallback(async () => {
    try {
      const res = await api.get('/api/favorites');
      setFavorites(new Set(res.data.map((v: any) => v.vendor_id)));
    } catch {}
  }, []);

  useEffect(() => { getUserLocation(); }, [getUserLocation]);
  useEffect(() => { loadVendors(); loadFavorites(); }, [loadVendors, loadFavorites]);

  // Listen for iframe messages (map marker clicks on web)
  useEffect(() => {
    if (Platform.OS === 'web') {
      const handler = (event: any) => {
        try {
          const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
          if (data?.type === 'vendor_tap') router.push(`/vendor-detail/${data.vendor_id}` as any);
        } catch {}
      };
      window.addEventListener('message', handler);
      return () => window.removeEventListener('message', handler);
    }
  }, [router]);

  const toggleFavorite = async (vendorId: string) => {
    try {
      const res = await api.post(`/api/favorites/${vendorId}`);
      setFavorites(prev => {
        const next = new Set(prev);
        res.data.favorited ? next.add(vendorId) : next.delete(vendorId);
        return next;
      });
    } catch {}
  };

  const onRefresh = () => { setRefreshing(true); getUserLocation(); loadVendors(); loadFavorites(); };

  if (isVendorMode) return <VendorDashboard />;

  const mapHtml = generateMapHtml(vendors, userLat, userLng);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greeting}>Hey, {user?.name?.split(' ')[0] || 'there'}!</Text>
          {userAddress ? (
            <View style={styles.addressRow}>
              <Ionicons name="location" size={14} color="#E76F51" />
              <Text style={styles.addressText} numberOfLines={1}>{userAddress}</Text>
            </View>
          ) : (
            <Text style={styles.subtext}>Find street food near you</Text>
          )}
        </View>
        <TouchableOpacity testID="toggle-view-btn" style={styles.viewToggle} onPress={() => setShowMap(!showMap)}>
          <Ionicons name={showMap ? 'list' : 'map'} size={22} color="#E76F51" />
        </TouchableOpacity>
      </View>

      {showMap && (
        <View style={styles.mapWrap}>
          {Platform.OS === 'web' ? (
            <iframe
              srcDoc={mapHtml}
              style={{ width: '100%', height: '100%', border: 'none', borderRadius: 16 } as any}
            />
          ) : WebView ? (
            <WebView source={{ html: mapHtml }} style={styles.map} scrollEnabled={false}
              onMessage={(event) => {
                try { const d = JSON.parse(event.nativeEvent.data); if (d.type === 'vendor_tap') router.push(`/vendor-detail/${d.vendor_id}` as any); } catch {}
              }}
            />
          ) : null}
          <TouchableOpacity testID="fullscreen-map-btn" style={styles.fullscreenBtn} onPress={() => setFullScreenMap(true)}>
            <Ionicons name="expand" size={18} color="#1C1917" />
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.listSection}>
        <Text style={styles.sectionTitle}>Nearby ({vendors.length})</Text>
        {loading ? (
          <ActivityIndicator size="large" color="#E76F51" style={{ marginTop: 24 }} />
        ) : vendors.length === 0 ? (
          <View style={styles.emptyState}><Ionicons name="restaurant-outline" size={40} color="#A8A29E" /><Text style={styles.emptyText}>No vendors found nearby</Text></View>
        ) : (
          <FlatList data={vendors} keyExtractor={(item) => item.vendor_id}
            renderItem={({ item, index }) => <VendorCard vendor={item} index={index} onFavoriteToggle={toggleFavorite} isFavorited={favorites.has(item.vendor_id)} />}
            showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E76F51" />}
          />
        )}
      </View>

      {/* Full Screen Map Modal */}
      <Modal visible={fullScreenMap} animationType="slide">
        <View style={{ flex: 1 }}>
          <SafeAreaView style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 }} edges={['top']}>
            <TouchableOpacity testID="close-fullscreen-map" style={styles.closeMapBtn} onPress={() => setFullScreenMap(false)}>
              <Ionicons name="close" size={24} color="#1C1917" />
            </TouchableOpacity>
          </SafeAreaView>
          {Platform.OS === 'web' ? (
            <iframe srcDoc={mapHtml} style={{ width: '100%', height: '100%', border: 'none' } as any} />
          ) : WebView ? (
            <WebView source={{ html: mapHtml }} style={{ flex: 1 }}
              onMessage={(event) => {
                try { const d = JSON.parse(event.nativeEvent.data); if (d.type === 'vendor_tap') { setFullScreenMap(false); router.push(`/vendor-detail/${d.vendor_id}` as any); } } catch {}
              }}
            />
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF9' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  greeting: { fontSize: 24, fontWeight: '800', color: '#1C1917' },
  subtext: { fontSize: 14, color: '#57534E', marginTop: 2 },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  addressText: { fontSize: 13, color: '#57534E', flex: 1 },
  viewToggle: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#FDECE8', alignItems: 'center', justifyContent: 'center' },
  mapWrap: { height: 240, marginHorizontal: 16, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: '#E7E5E4', position: 'relative' },
  map: { flex: 1 },
  fullscreenBtn: { position: 'absolute', top: 10, right: 10, width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.95)', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 4, elevation: 3 },
  closeMapBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.95)', alignItems: 'center', justifyContent: 'center', margin: 12, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 4, elevation: 3 },
  listSection: { flex: 1, paddingHorizontal: 16, marginTop: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#1C1917', marginBottom: 12 },
  emptyState: { alignItems: 'center', marginTop: 40 },
  emptyText: { fontSize: 15, color: '#A8A29E', marginTop: 8 },
});
