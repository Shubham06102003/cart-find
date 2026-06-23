import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ActivityIndicator, Modal, ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../utils/api';

interface Props {
  visible: boolean;
  onClose: () => void;
  vendorId: string;
}

export default function AIFeedbackModal({ visible, onClose, vendorId }: Props) {
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    setLoading(true);
    setFeedback('');
    try {
      const res = await api.post(`/api/vendors/${vendorId}/ai-feedback`);
      setFeedback(res.data.feedback);
    } catch (err: any) {
      const detail = err?.response?.data?.detail || 'Failed to generate feedback. Please try again.';
      setFeedback(typeof detail === 'string' ? detail : 'Something went wrong. Please try again.');
    }
    finally { setLoading(false); }
  };

  useEffect(() => { if (visible && vendorId) generate(); }, [visible, vendorId]);

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.content}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Ionicons name="analytics" size={24} color="#E76F51" />
              <Text style={styles.title}>AI Growth Report</Text>
            </View>
            <TouchableOpacity testID="close-ai-feedback" onPress={onClose}>
              <Ionicons name="close" size={24} color="#57534E" />
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
            {loading ? (
              <View style={styles.loadWrap}>
                <ActivityIndicator size="large" color="#E76F51" />
                <Text style={styles.loadText}>Analyzing your business...</Text>
              </View>
            ) : (
              <Text style={styles.feedbackText}>{feedback}</Text>
            )}
          </ScrollView>
          {!loading && (
            <TouchableOpacity testID="regenerate-ai-feedback" style={styles.regenBtn} onPress={generate}>
              <Ionicons name="refresh" size={18} color="#FFF" />
              <Text style={styles.regenText}>Regenerate Report</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  content: { backgroundColor: '#FFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 20, fontWeight: '700', color: '#1C1917' },
  loadWrap: { alignItems: 'center', paddingVertical: 40 },
  loadText: { fontSize: 14, color: '#57534E', marginTop: 12 },
  feedbackText: { fontSize: 14, color: '#1C1917', lineHeight: 22 },
  regenBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#2A9D8F', borderRadius: 14, paddingVertical: 14, marginTop: 12 },
  regenText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
});
