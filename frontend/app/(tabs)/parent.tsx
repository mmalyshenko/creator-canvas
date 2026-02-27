import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  SafeAreaView, 
  TouchableOpacity, 
  Pressable,
  Alert,
  ScrollView,
  Image,
  ActivityIndicator,
  Platform
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useAppStore } from '../../src/store/appStore';
import { authAPI, tutorialAPI } from '../../src/utils/api';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

export default function ParentScreen() {
  const router = useRouter();
  const { user, isAuthenticated, setUser, logout } = useAppStore();
  const [showParentalGate, setShowParentalGate] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  
  // Parental Gate challenge state
  const [gateChallenge, setGateChallenge] = useState<{ word: string; value: number } | null>(null);
  const [gateOptions, setGateOptions] = useState<number[]>([]);
  
  // Tutorial creation state
  const [newTutorialTitle, setNewTutorialTitle] = useState('');
  const [selectedImages, setSelectedImages] = useState<string[]>([]);

  // Check auth status on mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const userData = await authAPI.getMe();
        setUser(userData);
      } catch (error) {
        // Not authenticated
        setUser(null);
      }
    };
    checkAuth();
  }, []);

  const handleParentAccess = () => {
    console.log('Parent Access clicked, isAuthenticated:', isAuthenticated);
    if (isAuthenticated) {
      setShowAdminPanel(true);
    } else {
      generateGateChallenge();
      setShowParentalGate(true);
    }
  };

  const generateGateChallenge = () => {
    const NUMBER_WORDS = [
      { word: 'One', value: 1 },
      { word: 'Two', value: 2 },
      { word: 'Three', value: 3 },
      { word: 'Four', value: 4 },
      { word: 'Five', value: 5 },
      { word: 'Six', value: 6 },
      { word: 'Seven', value: 7 },
      { word: 'Eight', value: 8 },
      { word: 'Nine', value: 9 },
    ];
    const randomIndex = Math.floor(Math.random() * NUMBER_WORDS.length);
    const target = NUMBER_WORDS[randomIndex];
    setGateChallenge(target);
    
    const shuffled = [1, 2, 3, 4, 5, 6, 7, 8, 9]
      .sort(() => Math.random() - 0.5)
      .filter(n => n !== target.value)
      .slice(0, 3);
    
    const allOptions = [...shuffled, target.value].sort(() => Math.random() - 0.5);
    setGateOptions(allOptions);
  };

  const handleGateSelect = (value: number) => {
    if (value === gateChallenge?.value) {
      setShowParentalGate(false);
      handleLogin();
    } else {
      generateGateChallenge();
    }
  };

  const handleParentalGateSuccess = () => {
    setShowParentalGate(false);
    handleLogin();
  };

  const handleLogin = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    if (Platform.OS === 'web') {
      const redirectUrl = window.location.origin + '/auth/callback';
      window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
    } else {
      // For mobile, we'll use a webview approach
      router.push('/auth/login');
    }
  };

  const handleLogout = async () => {
    try {
      await authAPI.logout();
      logout();
      setShowAdminPanel(false);
      Alert.alert('Success', 'Logged out successfully');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const pickImages = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (!permissionResult.granted) {
      Alert.alert('Permission Required', 'Please allow access to your photos to upload tutorials.');
      return;
    }
    
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      base64: true,
      quality: 0.8,
    });
    
    if (!result.canceled && result.assets) {
      const images = result.assets
        .filter(asset => asset.base64)
        .map(asset => asset.base64 as string);
      setSelectedImages(prev => [...prev, ...images]);
    }
  };

  const createTutorial = async () => {
    if (!newTutorialTitle.trim()) {
      Alert.alert('Error', 'Please enter a tutorial title');
      return;
    }
    
    if (selectedImages.length === 0) {
      Alert.alert('Error', 'Please add at least one image');
      return;
    }
    
    setIsLoading(true);
    try {
      // Create tutorial
      const tutorial = await tutorialAPI.create({
        title: newTutorialTitle,
        is_free: false,
        thumbnail_b64: selectedImages[0],
      });
      
      // Add steps
      for (let i = 0; i < selectedImages.length; i++) {
        await tutorialAPI.addStep(tutorial.tutorial_id, {
          step_number: i + 1,
          trace_image_b64: selectedImages[i],
          reference_image_b64: selectedImages[i],
        });
      }
      
      Alert.alert('Success', 'Tutorial created successfully!');
      setNewTutorialTitle('');
      setSelectedImages([]);
    } catch (error) {
      console.error('Create tutorial error:', error);
      Alert.alert('Error', 'Failed to create tutorial');
    } finally {
      setIsLoading(false);
    }
  };

  const removeImage = (index: number) => {
    setSelectedImages(prev => prev.filter((_, i) => i !== index));
  };

  // Parental Gate View (inline instead of modal)
  if (showParentalGate) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Parent Zone</Text>
        </View>
        <View style={styles.gateContainer}>
          <TouchableOpacity 
            style={styles.gateCloseButton} 
            onPress={() => setShowParentalGate(false)}
          >
            <Ionicons name="close" size={28} color="#666" />
          </TouchableOpacity>
          
          <Ionicons name="lock-closed" size={64} color="#4A90D9" />
          <Text style={styles.gateTitle}>Parental Gate</Text>
          <Text style={styles.gateInstruction}>Tap the number</Text>
          <Text style={styles.gateTargetWord}>
            {gateChallenge?.word || 'Eight'}
          </Text>
          
          <View style={styles.gateOptions}>
            {gateOptions.map((num, index) => (
              <TouchableOpacity
                key={index}
                style={styles.gateOptionButton}
                onPress={() => handleGateSelect(num)}
                activeOpacity={0.7}
              >
                <Text style={styles.gateOptionText}>{num}</Text>
              </TouchableOpacity>
            ))}
          </View>
          
          <Text style={styles.gateNote}>
            This gate helps ensure a parent is present
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // Not logged in view
  if (!isAuthenticated) {
    return (
      <View style={styles.fullContainer}>
        <SafeAreaView style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Parent Zone</Text>
          </View>
          
          <View style={styles.content}>
            <View style={styles.lockContainer}>
              <Ionicons name="lock-closed" size={64} color="#4A90D9" />
              <Text style={styles.lockTitle}>Parent Access Required</Text>
              <Text style={styles.lockDescription}>
                Log in to upload custom tutorials and manage the app
              </Text>
            </View>
            
            {Platform.OS === 'web' ? (
              <div 
                onClick={handleParentAccess}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: '#4A90D9',
                  paddingLeft: 32,
                  paddingRight: 32,
                  paddingTop: 16,
                  paddingBottom: 16,
                  borderRadius: 16,
                  gap: 12,
                  cursor: 'pointer',
                }}
              >
                <Ionicons name="finger-print" size={24} color="#FFF" />
                <Text style={styles.accessButtonText}>Parent Access</Text>
              </div>
            ) : (
              <Pressable 
                style={styles.accessButton}
                onPress={handleParentAccess}
              >
                <Ionicons name="finger-print" size={24} color="#FFF" />
                <Text style={styles.accessButtonText}>Parent Access</Text>
              </Pressable>
            )}
          </View>
        </SafeAreaView>
      </View>
    );
  }

  // Admin panel view
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Parent Zone</Text>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
          <Ionicons name="log-out-outline" size={24} color="#FF6B6B" />
        </TouchableOpacity>
      </View>
      
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* User Info */}
        <View style={styles.userCard}>
          {user?.picture ? (
            <Image source={{ uri: user.picture }} style={styles.userAvatar} />
          ) : (
            <View style={[styles.userAvatar, styles.avatarPlaceholder]}>
              <Ionicons name="person" size={32} color="#FFF" />
            </View>
          )}
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{user?.name}</Text>
            <Text style={styles.userEmail}>{user?.email}</Text>
          </View>
        </View>

        {/* Upload Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Create New Tutorial</Text>
          
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Tutorial Title</Text>
            <TouchableOpacity 
              style={styles.textInputWrapper}
              activeOpacity={1}
            >
              <View style={styles.textInput}>
                <Text style={newTutorialTitle ? styles.inputText : styles.placeholderText}>
                  {newTutorialTitle || 'e.g., How to Draw a Cat'}
                </Text>
              </View>
            </TouchableOpacity>
            {/* For simplicity, using a simple text display - in real app would use TextInput */}
          </View>

          <Text style={styles.inputLabel}>Tutorial Steps (Images)</Text>
          <View style={styles.imagesGrid}>
            {selectedImages.map((img, index) => (
              <View key={index} style={styles.imagePreview}>
                <Image 
                  source={{ uri: `data:image/png;base64,${img}` }} 
                  style={styles.previewImage} 
                />
                <TouchableOpacity 
                  style={styles.removeImageButton}
                  onPress={() => removeImage(index)}
                >
                  <Ionicons name="close-circle" size={24} color="#FF6B6B" />
                </TouchableOpacity>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>{index + 1}</Text>
                </View>
              </View>
            ))}
            
            <TouchableOpacity 
              style={styles.addImageButton}
              onPress={pickImages}
            >
              <Ionicons name="add" size={32} color="#4A90D9" />
              <Text style={styles.addImageText}>Add</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity 
            style={[styles.createButton, isLoading && styles.disabledButton]}
            onPress={createTutorial}
            disabled={isLoading}
            activeOpacity={0.8}
          >
            {isLoading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <MaterialCommunityIcons name="plus-circle" size={24} color="#FFF" />
                <Text style={styles.createButtonText}>Create Tutorial</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          
          <TouchableOpacity style={styles.actionButton}>
            <Ionicons name="images" size={24} color="#4A90D9" />
            <Text style={styles.actionButtonText}>View My Tutorials</Text>
            <Ionicons name="chevron-forward" size={20} color="#CCC" />
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.actionButton}>
            <Ionicons name="brush" size={24} color="#9B59B6" />
            <Text style={styles.actionButtonText}>View Saved Drawings</Text>
            <Ionicons name="chevron-forward" size={20} color="#CCC" />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fullContainer: {
    flex: 1,
    position: 'relative',
  },
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#333',
  },
  logoutButton: {
    padding: 8,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  lockContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  lockTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#333',
    marginTop: 16,
  },
  lockDescription: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 32,
    lineHeight: 20,
  },
  accessButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4A90D9',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 16,
    gap: 12,
  },
  accessButtonText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '700',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  userAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  avatarPlaceholder: {
    backgroundColor: '#4A90D9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userInfo: {
    marginLeft: 16,
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
  },
  userEmail: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  section: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
    marginBottom: 16,
  },
  inputContainer: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
  },
  textInputWrapper: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    backgroundColor: '#F8F9FA',
  },
  textInput: {
    padding: 16,
  },
  inputText: {
    fontSize: 16,
    color: '#333',
  },
  placeholderText: {
    fontSize: 16,
    color: '#999',
  },
  imagesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  imagePreview: {
    width: 80,
    height: 80,
    borderRadius: 12,
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },
  removeImageButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#FFF',
    borderRadius: 12,
  },
  stepBadge: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  stepBadgeText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '700',
  },
  addImageButton: {
    width: 80,
    height: 80,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#4A90D9',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addImageText: {
    fontSize: 12,
    color: '#4A90D9',
    marginTop: 2,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4CAF50',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  disabledButton: {
    backgroundColor: '#CCC',
  },
  createButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  actionButtonText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    color: '#333',
  },
  // Parental Gate Inline Styles
  gateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#FFF',
  },
  gateCloseButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    padding: 8,
  },
  gateTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#333',
    marginTop: 16,
    marginBottom: 24,
  },
  gateInstruction: {
    fontSize: 18,
    color: '#666',
    marginBottom: 8,
  },
  gateTargetWord: {
    fontSize: 42,
    fontWeight: '700',
    color: '#4A90D9',
    marginBottom: 32,
  },
  gateOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 32,
  },
  gateOptionButton: {
    width: 72,
    height: 72,
    borderRadius: 16,
    backgroundColor: '#F0F7FF',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  gateOptionText: {
    fontSize: 32,
    fontWeight: '700',
    color: '#333',
  },
  gateNote: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
  },
});
