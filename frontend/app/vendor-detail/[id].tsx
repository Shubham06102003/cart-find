import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Image, TouchableOpacity,
  ActivityIndicator, TextInput, KeyboardAvoidingView, Platform, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import api from '../../src/utils/api';
import * as Location from 'expo-location';

const PLACEHOLDER_IMAGES = [
  'https://images.unsplash.com/photo-1519861155730-0b5fbf0dd889?w=600&h=300&fit=crop',
  'https://images.unsplash.com/photo-1687892253319-beea8bc81d22?w=600&h=300&fit=crop',
  'https://images.pexels.com/photos/34968009/pexels-photo-34968009.jpeg?w=600&h=300&fit=crop',
];

const FOOD_PLACEHOLDERS = [
  'https://images.unsplash.com/photo-1561758033-d89a9ad46330?w=200&h=200&fit=crop',
  'https://images.unsplash.com/photo-1614435842039-e842b002c342?w=200&h=200&fit=crop',
  'https://images.pexels.com/photos/2282528/pexels-photo-2282528.jpeg?w=200&h=200&fit=crop',
];

export default function VendorDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [vendor, setVendor] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isFav, setIsFav] = useState(false);
  const [reviewText, setReviewText] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [userLat, setUserLat] = useState(0);
  const [userLng, setUserLng] = useState(0);

  const loadVendor = useCallback(async () => {
    try {
      const res = await api.get(`/api/vendors/${id}`);
      setVendor(res.data);
    } catch {} finally { setLoading(false); }
  }, [id]);

  const checkFav = useCallback(async () => {
    try {
      const res = await api.get(`/api/favorites/check/${id}`);
      setIsFav(res.data.favorited);
    } catch {}
  }, [id]);

  const getUserLoc = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({});
        setUserLat(loc.coords.latitude);
        setUserLng(loc.coords.longitude);
      }
    } catch {}
  }, []);

  useEffect(() => { loadVendor(); checkFav(); getUserLoc(); }, [loadVendor, checkFav, getUserLoc]);

  const toggleFav = async () => {
    try {
      const res = await api.post(`/api/favorites/${id}`);
      setIsFav(res.data.favorited);
    } catch {}
  };

  const submitReview = async () => {
    if (!reviewText.trim()) return;
    setSubmittingReview(true);
    try {
      await api.post(`/api/vendors/${id}/reviews`, { rating: reviewRating, comment: reviewText.trim() });
      setReviewText('');
      loadVendor();
    } catch {} finally { setSubmittingReview(false); }
  };

  const openNavigation = () => {
    if (!vendor) return;
    const dest = `${vendor.latitude},${vendor.longitude}`;
    const origin = userLat ? `${userLat},${userLng}` : '';
    const url = origin
      ? `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}&travelmode=walking`
      : `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=walking`;
    Linking.openURL(url);
  };

  if (loading) {
    return <View style={styles.loadingContainer}><ActivityIndicator size="large" color="#E76F51" /></View>;
  }

  if (!vendor) {
    return (
      <SafeAreaView style={styles.container}>
        <TouchableOpacity testID="back-btn" style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#1C1917" />
        </TouchableOpacity>
        <View style={styles.loadingContainer}>
          <Text style={styles.errorText}>Vendor not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const heroImage = vendor.images?.[0] || PLACEHOLDER_IMAGES[0];
  const menu = vendor.menu || [];
  const reviews = vendor.reviews || [];

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Hero */}
          <View style={styles.heroWrap}>
            <Image source={{ uri: heroImage }} style={styles.heroImage} />
            <View style={styles.heroOverlay} />
            <SafeAreaView style={styles.heroNav} edges={['top']}>
              <TouchableOpacity testID="back-btn" style={styles.navBtn} onPress={() => router.back()}>
                <Ionicons name="arrow-back" size={22} color="#1C1917" />
              </TouchableOpacity>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity testID="navigate-btn" style={styles.navBtn} onPress={openNavigation}>
                  <Ionicons name="navigate" size={22} color="#2A9D8F" />
                </TouchableOpacity>
                <TouchableOpacity testID="favorite-detail-btn" style={styles.navBtn} onPress={toggleFav}>
                  <Ionicons name={isFav ? 'heart' : 'heart-outline'} size={22} color="#E76F51" />
                </TouchableOpacity>
              </View>
            </SafeAreaView>
          </View>

          {/* Info */}
          <View style={styles.infoSection}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={styles.vendorName}>{vendor.name}</Text>
              {vendor.is_promoted && (
                <View style={styles.promoBadge}>
                  <Ionicons name="trophy" size={12} color="#92400E" />
                  <Text style={styles.promoText}>Featured</Text>
                </View>
              )}
            </View>
            <View style={styles.metaRow}>
              <View style={styles.ratingBadge}>
                <Ionicons name="star" size={14} color="#92400E" />
                <Text style={styles.ratingText}>{(vendor.rating || 0).toFixed(1)}</Text>
              </View>
              <Text style={styles.reviewCount}>({vendor.total_reviews || 0} reviews)</Text>
              <View style={[styles.activeBadge, { backgroundColor: vendor.is_active ? '#D1FAE5' : '#FEE2E2' }]}>
                <Text style={[styles.activeText, { color: vendor.is_active ? '#065F46' : '#991B1B' }]}>
                  {vendor.is_active ? 'Open Now' : 'Closed'}
                </Text>
              </View>
            </View>
            <Text style={styles.description}>{vendor.description}</Text>
            {vendor.address ? (
              <View style={styles.vendorAddrRow}>
                <Ionicons name="location-outline" size={16} color="#57534E" />
                <Text style={styles.vendorAddrText}>{vendor.address}</Text>
              </View>
            ) : null}
          </View>

          {/* Navigate CTA */}
          <View style={styles.section}>
            <TouchableOpacity testID="directions-btn" style={styles.directionsBtn} onPress={openNavigation}>
              <Ionicons name="navigate" size={20} color="#FFF" />
              <Text style={styles.directionsBtnText}>Get Directions</Text>
            </TouchableOpacity>
          </View>

          {/* Menu */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Menu ({menu.length})</Text>
            {menu.map((item: any, idx: number) => (
              <View key={item.item_id} style={styles.menuItem} testID={`detail-menu-${item.item_id}`}>
                <Image source={{ uri: item.image || FOOD_PLACEHOLDERS[idx % FOOD_PLACEHOLDERS.length] }} style={styles.menuImage} />
                <View style={styles.menuInfo}>
                  <View style={styles.menuNameRow}>
                    <View style={[styles.vegDot, { backgroundColor: item.is_veg ? '#10B981' : '#EF4444' }]} />
                    <Text style={styles.menuName} numberOfLines={1}>{item.name}</Text>
                  </View>
                  {item.description ? <Text style={styles.menuDesc} numberOfLines={2}>{item.description}</Text> : null}
                  <Text style={styles.menuPrice}>₹{item.price}</Text>
                </View>
              </View>
            ))}
            {menu.length === 0 && <Text style={styles.emptyText}>No menu items available</Text>}
          </View>

          {/* Reviews */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Reviews ({reviews.length})</Text>
            <View style={styles.reviewForm}>
              <View style={styles.starRow}>
                {[1, 2, 3, 4, 5].map(star => (
                  <TouchableOpacity key={star} testID={`star-${star}`} onPress={() => setReviewRating(star)}>
                    <Ionicons name={star <= reviewRating ? 'star' : 'star-outline'} size={28} color="#F59E0B" />
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput testID="review-input" style={styles.reviewInput} placeholder="Write a review..." placeholderTextColor="#A8A29E" value={reviewText} onChangeText={setReviewText} multiline />
              <TouchableOpacity testID="submit-review-btn" style={styles.reviewSubmitBtn} onPress={submitReview} disabled={submittingReview}>
                <Text style={styles.reviewSubmitText}>{submittingReview ? 'Submitting...' : 'Submit Review'}</Text>
              </TouchableOpacity>
            </View>
            {reviews.map((review: any, idx: number) => (
              <View key={review.review_id || idx} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <View style={styles.reviewAvatar}><Ionicons name="person" size={16} color="#A8A29E" /></View>
                  <View>
                    <Text style={styles.reviewerName}>{review.user_name || 'Anonymous'}</Text>
                    <View style={styles.miniStarRow}>
                      {[1, 2, 3, 4, 5].map(s => <Ionicons key={s} name={s <= review.rating ? 'star' : 'star-outline'} size={12} color="#F59E0B" />)}
                    </View>
                  </View>
                </View>
                {review.comment ? <Text style={styles.reviewComment}>{review.comment}</Text> : null}
              </View>
            ))}
            {reviews.length === 0 && <Text style={styles.emptyText}>No reviews yet. Be the first!</Text>}
          </View>
          <View style={{ height: 32 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF9' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FAFAF9' },
  errorText: { fontSize: 16, color: '#A8A29E' },
  heroWrap: { height: 240, position: 'relative' },
  heroImage: { width: '100%', height: '100%' },
  heroOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.15)' },
  heroNav: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  navBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.9)', alignItems: 'center', justifyContent: 'center' },
  backBtn: { position: 'absolute', top: 50, left: 16, zIndex: 10, width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 4, elevation: 3 },
  infoSection: { padding: 16, backgroundColor: '#FFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -20 },
  vendorName: { fontSize: 24, fontWeight: '800', color: '#1C1917' },
  promoBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#FEF3C7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  promoText: { fontSize: 11, fontWeight: '700', color: '#92400E' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  ratingBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#FEF3C7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  ratingText: { fontSize: 13, fontWeight: '700', color: '#92400E' },
  reviewCount: { fontSize: 13, color: '#A8A29E' },
  activeBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  activeText: { fontSize: 11, fontWeight: '700' },
  description: { fontSize: 15, color: '#57534E', marginTop: 12, lineHeight: 22 },
  vendorAddrRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, backgroundColor: '#F5F5F4', padding: 10, borderRadius: 10 },
  vendorAddrText: { fontSize: 13, color: '#57534E', flex: 1 },
  section: { paddingHorizontal: 16, paddingTop: 8 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#1C1917', marginBottom: 12 },
  directionsBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#2A9D8F', borderRadius: 14, paddingVertical: 14, marginBottom: 8 },
  directionsBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  menuItem: { flexDirection: 'row', backgroundColor: '#FFF', borderRadius: 12, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: '#F5F5F4' },
  menuImage: { width: 64, height: 64, borderRadius: 10, marginRight: 12 },
  menuInfo: { flex: 1, justifyContent: 'center' },
  menuNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  vegDot: { width: 10, height: 10, borderRadius: 5 },
  menuName: { fontSize: 15, fontWeight: '600', color: '#1C1917', flex: 1 },
  menuDesc: { fontSize: 12, color: '#A8A29E', marginTop: 2 },
  menuPrice: { fontSize: 15, fontWeight: '700', color: '#E76F51', marginTop: 4 },
  emptyText: { fontSize: 14, color: '#A8A29E', textAlign: 'center', paddingVertical: 16 },
  reviewForm: { backgroundColor: '#FFF', borderRadius: 14, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: '#F5F5F4' },
  starRow: { flexDirection: 'row', gap: 4, marginBottom: 10 },
  reviewInput: { backgroundColor: '#F5F5F4', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: '#1C1917', minHeight: 60, textAlignVertical: 'top', marginBottom: 10 },
  reviewSubmitBtn: { backgroundColor: '#E76F51', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  reviewSubmitText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  reviewCard: { backgroundColor: '#FFF', borderRadius: 12, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#F5F5F4' },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  reviewAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#F5F5F4', alignItems: 'center', justifyContent: 'center' },
  reviewerName: { fontSize: 14, fontWeight: '600', color: '#1C1917' },
  miniStarRow: { flexDirection: 'row', gap: 2, marginTop: 2 },
  reviewComment: { fontSize: 14, color: '#57534E', lineHeight: 20 },
});
