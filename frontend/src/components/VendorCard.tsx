import React from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

const PLACEHOLDER_IMAGES = [
  'https://images.unsplash.com/photo-1519861155730-0b5fbf0dd889?w=400&h=400&fit=crop',
  'https://images.unsplash.com/photo-1687892253319-beea8bc81d22?w=400&h=400&fit=crop',
  'https://images.pexels.com/photos/34968009/pexels-photo-34968009.jpeg?w=400&h=400&fit=crop',
];

interface VendorCardProps {
  vendor: any;
  index?: number;
  onFavoriteToggle?: (vendorId: string) => void;
  isFavorited?: boolean;
}

export default function VendorCard({ vendor, index = 0, onFavoriteToggle, isFavorited }: VendorCardProps) {
  const router = useRouter();
  const imageUrl = vendor.images?.[0] || PLACEHOLDER_IMAGES[index % PLACEHOLDER_IMAGES.length];

  return (
    <TouchableOpacity
      testID={`vendor-card-${vendor.vendor_id}`}
      style={styles.card}
      onPress={() => router.push(`/vendor-detail/${vendor.vendor_id}` as any)}
      activeOpacity={0.8}
    >
      <Image source={{ uri: imageUrl }} style={styles.image} />
      <View style={styles.info}>
        <View style={styles.header}>
          <Text style={styles.name} numberOfLines={1}>{vendor.name}</Text>
          {onFavoriteToggle && (
            <TouchableOpacity
              testID={`favorite-btn-${vendor.vendor_id}`}
              onPress={(e) => { e.stopPropagation(); onFavoriteToggle(vendor.vendor_id); }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name={isFavorited ? 'heart' : 'heart-outline'} size={22} color="#E76F51" />
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.ratingRow}>
          <Ionicons name="star" size={14} color="#F59E0B" />
          <Text style={styles.rating}>{(vendor.rating || 0).toFixed(1)}</Text>
          <Text style={styles.reviews}>({vendor.total_reviews || 0})</Text>
          {vendor.distance_km !== undefined && (
            <>
              <Text style={styles.dot}>{'\u2022'}</Text>
              <Ionicons name="location-outline" size={14} color="#57534E" />
              <Text style={styles.distance}>{vendor.distance_km} km</Text>
            </>
          )}
        </View>
        <Text style={styles.description} numberOfLines={2}>{vendor.description}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#F5F5F4',
    flexDirection: 'row',
  },
  image: {
    width: 100,
    height: 100,
  },
  info: {
    flex: 1,
    padding: 12,
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1C1917',
    flex: 1,
    marginRight: 8,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  rating: {
    fontSize: 13,
    fontWeight: '600',
    color: '#92400E',
  },
  reviews: {
    fontSize: 12,
    color: '#A8A29E',
  },
  dot: {
    color: '#A8A29E',
    marginHorizontal: 2,
  },
  distance: {
    fontSize: 12,
    color: '#57534E',
  },
  description: {
    fontSize: 13,
    color: '#57534E',
    marginTop: 4,
    lineHeight: 18,
  },
});
