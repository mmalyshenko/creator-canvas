import React, { useState, useEffect, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  SafeAreaView, 
  FlatList, 
  TouchableOpacity, 
  Image,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Modal,
  Dimensions
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppStore } from '../../src/store/appStore';
import { tutorialAPI } from '../../src/utils/api';
import { ParentalGate } from '../../src/components/ParentalGate';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface Tutorial {
  tutorial_id: string;
  title: string;
  description?: string;
  is_free: boolean;
  thumbnail_b64?: string;
  step_count?: number;
}

export default function TutorialsScreen() {
  const router = useRouter();
  const { user, isAuthenticated, setCurrentTutorial, setCurrentMode } = useAppStore();
  const [tutorials, setTutorials] = useState<Tutorial[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showParentalGate, setShowParentalGate] = useState(false);
  const [selectedTutorial, setSelectedTutorial] = useState<Tutorial | null>(null);
  const [showModeModal, setShowModeModal] = useState(false);

  const fetchTutorials = useCallback(async () => {
    try {
      const data = await tutorialAPI.getAll();
      setTutorials(data);
    } catch (error) {
      console.error('Failed to fetch tutorials:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Seed the lizard tutorial on mount
  useEffect(() => {
    const seedAndFetch = async () => {
      try {
        await tutorialAPI.seedLizard();
      } catch (error) {
        console.log('Seed error (may already exist):', error);
      }
      fetchTutorials();
    };
    seedAndFetch();
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchTutorials();
  }, [fetchTutorials]);

  const handleTutorialPress = (tutorial: Tutorial) => {
    if (!tutorial.is_free && !isAuthenticated) {
      // Need to login - show parental gate first
      setSelectedTutorial(tutorial);
      setShowParentalGate(true);
      return;
    }
    
    // Show mode selection
    setSelectedTutorial(tutorial);
    setShowModeModal(true);
  };

  const handleParentalGateSuccess = () => {
    setShowParentalGate(false);
    // Redirect to login
    router.push('/auth/login');
  };

  const handleModeSelect = async (mode: 'trace' | 'look') => {
    if (!selectedTutorial) return;
    
    try {
      // Fetch full tutorial with steps
      const fullTutorial = await tutorialAPI.getById(selectedTutorial.tutorial_id);
      setCurrentTutorial(fullTutorial);
      setCurrentMode(mode);
      setShowModeModal(false);
      router.push('/(tabs)');
    } catch (error) {
      console.error('Failed to load tutorial:', error);
      Alert.alert('Error', 'Failed to load tutorial');
    }
  };

  const renderTutorialItem = ({ item }: { item: Tutorial }) => (
    <TouchableOpacity 
      style={styles.tutorialCard} 
      onPress={() => handleTutorialPress(item)}
      activeOpacity={0.8}
    >
      {item.thumbnail_b64 ? (
        <Image
          source={{ uri: `data:image/png;base64,${item.thumbnail_b64}` }}
          style={styles.thumbnail}
          resizeMode="cover"
        />
      ) : (
        <View style={[styles.thumbnail, styles.placeholderThumbnail]}>
          <MaterialCommunityIcons name="draw" size={48} color="#CCC" />
        </View>
      )}
      
      <View style={styles.cardContent}>
        <View style={styles.titleRow}>
          <Text style={styles.tutorialTitle} numberOfLines={2}>{item.title}</Text>
          {!item.is_free && (
            <View style={styles.premiumBadge}>
              <Ionicons name="lock-closed" size={14} color="#FFF" />
            </View>
          )}
          {item.is_free && (
            <View style={styles.freeBadge}>
              <Text style={styles.freeBadgeText}>FREE</Text>
            </View>
          )}
        </View>
        
        {item.description && (
          <Text style={styles.description} numberOfLines={2}>{item.description}</Text>
        )}
        
        <View style={styles.metaRow}>
          <View style={styles.stepCount}>
            <MaterialCommunityIcons name="layers" size={16} color="#666" />
            <Text style={styles.stepCountText}>{item.step_count || 0} steps</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4A90D9" />
          <Text style={styles.loadingText}>Loading tutorials...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Learn to Draw</Text>
        <Text style={styles.headerSubtitle}>
          {isAuthenticated ? `Hi, ${user?.name}!` : 'Free tutorials available'}
        </Text>
      </View>

      {/* Tutorials List */}
      <FlatList
        data={tutorials}
        renderItem={renderTutorialItem}
        keyExtractor={(item) => item.tutorial_id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="book-open-variant" size={64} color="#CCC" />
            <Text style={styles.emptyText}>No tutorials yet</Text>
            <Text style={styles.emptySubtext}>Check back soon!</Text>
          </View>
        }
      />

      {/* Parental Gate Modal */}
      <ParentalGate
        visible={showParentalGate}
        onSuccess={handleParentalGateSuccess}
        onClose={() => setShowParentalGate(false)}
      />

      {/* Mode Selection Modal */}
      <Modal
        visible={showModeModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowModeModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <TouchableOpacity 
              style={styles.modalClose} 
              onPress={() => setShowModeModal(false)}
            >
              <Ionicons name="close" size={28} color="#666" />
            </TouchableOpacity>
            
            <Text style={styles.modalTitle}>Choose Mode</Text>
            <Text style={styles.modalSubtitle}>{selectedTutorial?.title}</Text>
            
            <TouchableOpacity 
              style={styles.modeButton}
              onPress={() => handleModeSelect('trace')}
              activeOpacity={0.8}
            >
              <View style={styles.modeIconContainer}>
                <MaterialCommunityIcons name="drawing" size={32} color="#4A90D9" />
              </View>
              <View style={styles.modeTextContainer}>
                <Text style={styles.modeTitle}>Trace Mode</Text>
                <Text style={styles.modeDescription}>Ages 5-7 • Draw over the guide</Text>
              </View>
              <Ionicons name="chevron-forward" size={24} color="#CCC" />
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.modeButton}
              onPress={() => handleModeSelect('look')}
              activeOpacity={0.8}
            >
              <View style={styles.modeIconContainer}>
                <MaterialCommunityIcons name="eye" size={32} color="#9B59B6" />
              </View>
              <View style={styles.modeTextContainer}>
                <Text style={styles.modeTitle}>Look & Draw</Text>
                <Text style={styles.modeDescription}>Ages 7+ • Reference window</Text>
              </View>
              <Ionicons name="chevron-forward" size={24} color="#CCC" />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#333',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
  },
  tutorialCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    marginBottom: 16,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  thumbnail: {
    width: '100%',
    height: 160,
    backgroundColor: '#F5F5F5',
  },
  placeholderThumbnail: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardContent: {
    padding: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  tutorialTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
  },
  premiumBadge: {
    backgroundColor: '#FF9800',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  freeBadge: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  freeBadgeText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '700',
  },
  description: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: 'row',
    marginTop: 12,
  },
  stepCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stepCountText: {
    fontSize: 12,
    color: '#666',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 64,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#999',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#BBB',
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  modalClose: {
    position: 'absolute',
    top: 16,
    right: 16,
    padding: 4,
    zIndex: 1,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#333',
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 24,
  },
  modeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  modeIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  modeTextContainer: {
    flex: 1,
  },
  modeTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
  },
  modeDescription: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
});
